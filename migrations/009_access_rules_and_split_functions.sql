-- ============================================================
-- Migration 009: Access rules, and splits that work end to end
--
-- Run this once in Supabase: SQL Editor > New query > paste > Run.
-- It is safe to run again. If any part fails, nothing is changed.
-- Run it BEFORE deploying the app version that comes with it.
--
-- 1. Banned accounts can't write anything.
-- 2. People can only post as themselves.
-- 3. Accepting, declining, withdrawing and leaving a split happen in one step on the server.
-- 4. Admins can delete any review and cancel any split.
-- 5. Stall ratings follow their reviews, and new members get their welcome message.
-- ============================================================

BEGIN;

-- Signed-out visitors could read every member's name and semester through this
DROP VIEW IF EXISTS public.public_profiles;

-- Used by push notifications. It was on live but in no migration.
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS fcm_token text;


-- ============================================================
-- 1. WHO IS ASKING
-- ============================================================

/* Signed in, has a profile and isn't banned */
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users WHERE id = auth.uid() AND NOT coalesce(is_disabled, false)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin' AND NOT coalesce(is_disabled, false)
  );
$$;

-- RESTRICTIVE policies apply on top of the normal ones, so a ban blocks every write below.
-- users has no INSERT rule here: a new member has no profile yet when they create it.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['reviews', 'meal_splits', 'split_participants', 'split_join_requests',
                           'conversations', 'messages', 'user_addresses', 'users'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Banned accounts cannot insert" ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Banned accounts cannot update" ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Banned accounts cannot delete" ON public.%I', t);
    IF t <> 'users' THEN
      EXECUTE format('CREATE POLICY "Banned accounts cannot insert" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.is_active_user())', t);
    END IF;
    EXECUTE format('CREATE POLICY "Banned accounts cannot update" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.is_active_user())', t);
    EXECUTE format('CREATE POLICY "Banned accounts cannot delete" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (public.is_active_user())', t);
  END LOOP;
END $$;

-- Already on live, but in no migration
DROP POLICY IF EXISTS "Admins can update all users" ON public.users;
CREATE POLICY "Admins can update all users" ON public.users
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());


-- ============================================================
-- 2. REVIEWS
-- ============================================================

DROP POLICY IF EXISTS "Authenticated users can create reviews" ON public.reviews;
DROP POLICY IF EXISTS "Users can create their own reviews" ON public.reviews;
CREATE POLICY "Users can create their own reviews" ON public.reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id AND rating BETWEEN 1 AND 5);

DROP POLICY IF EXISTS "Admins can delete any review" ON public.reviews;
CREATE POLICY "Admins can delete any review" ON public.reviews
  FOR DELETE USING (public.is_admin());

-- Students can't edit stalls, so the rating is worked out here instead of in the app
CREATE OR REPLACE FUNCTION public.update_vendor_rating()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.vendor_id ELSE NEW.vendor_id END;
BEGIN
  UPDATE public.vendors SET
    rating_avg = coalesce((SELECT round(avg(rating), 1) FROM public.reviews WHERE vendor_id = v), 0),
    rating_count = (SELECT count(*) FROM public.reviews WHERE vendor_id = v)
  WHERE id = v;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS trg_update_vendor_rating ON public.reviews;
CREATE TRIGGER trg_update_vendor_rating
  AFTER INSERT OR DELETE OR UPDATE OF rating ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_vendor_rating();


-- ============================================================
-- 3. CHATS
-- ============================================================

-- A chat is between the person creating it and one other, and its ID is made from both user IDs
DROP POLICY IF EXISTS "Users can create conversations" ON public.conversations;
CREATE POLICY "Users can create conversations" ON public.conversations
  FOR INSERT WITH CHECK (
    auth.uid() = ANY (participants)
    AND cardinality(participants) = 2
    AND id IN (participants[1]::text || '_' || participants[2]::text, participants[2]::text || '_' || participants[1]::text)
  );

-- Same rule as "Users can view their conversations"
DROP POLICY IF EXISTS "Users can view their own conversations" ON public.conversations;

-- The names shown in a chat come from the profiles, so nobody can open a chat under another name
CREATE OR REPLACE FUNCTION public.fill_chat_people()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.participant_details := (
    SELECT jsonb_object_agg(id, jsonb_build_object('name', name, 'pfp_url', pfp_url))
    FROM public.users WHERE id = ANY (NEW.participants)
  );
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_fill_chat_people ON public.conversations;
CREATE TRIGGER trg_fill_chat_people
  BEFORE INSERT ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.fill_chat_people();

-- After that only the preview and the unread counts can change, not who is in the chat
REVOKE UPDATE ON public.conversations FROM anon, authenticated;
GRANT UPDATE (last_message, unread_counts, updated_at) ON public.conversations TO authenticated;

DROP POLICY IF EXISTS "Users can send messages" ON public.messages;
CREATE POLICY "Users can send messages" ON public.messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id AND sender_id = ANY (c.participants) AND receiver_id = ANY (c.participants)
    )
    AND (request_id IS NULL OR EXISTS (
      SELECT 1 FROM public.split_join_requests r WHERE r.id = request_id AND r.requester_id = auth.uid()
    ))
  );

-- Whoever receives a message can mark it read, but not rewrite it
REVOKE UPDATE ON public.messages FROM anon, authenticated;
GRANT UPDATE (is_read) ON public.messages TO authenticated;


-- ============================================================
-- 4. SPLITS
-- is_closed means finished or cancelled. A full split stays open, so the people
-- in it can still see it, and leaving frees a spot by itself.
-- ============================================================

DROP POLICY IF EXISTS "Authenticated users can create splits" ON public.meal_splits;
DROP POLICY IF EXISTS "Users can create their own splits" ON public.meal_splits;
CREATE POLICY "Users can create their own splits" ON public.meal_splits
  FOR INSERT WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Admins can update any split" ON public.meal_splits;
CREATE POLICY "Admins can update any split" ON public.meal_splits
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- The host only changes through leave_split()
REVOKE UPDATE ON public.meal_splits FROM anon, authenticated;
GRANT UPDATE (people_needed, split_time, time_note, is_closed) ON public.meal_splits TO authenticated;

-- Hosts sit in their own split. Everyone else is added by answer_split_request().
DROP POLICY IF EXISTS "Users can join splits" ON public.split_participants;
DROP POLICY IF EXISTS "Hosts can join their own split" ON public.split_participants;
CREATE POLICY "Hosts can join their own split" ON public.split_participants
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.meal_splits s WHERE s.id = split_id AND s.creator_id = auth.uid())
  );
-- With this, someone who left could mark themselves as joined again
DROP POLICY IF EXISTS "Users can update their participation" ON public.split_participants;

DROP POLICY IF EXISTS "Users can create requests" ON public.split_join_requests;
CREATE POLICY "Users can create requests" ON public.split_join_requests
  FOR INSERT WITH CHECK (
    auth.uid() = requester_id
    AND status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.meal_splits s
      WHERE s.id = split_id AND NOT coalesce(s.is_closed, false)
        AND s.creator_id <> auth.uid() AND (s.split_time IS NULL OR s.split_time > now())
    )
  );
-- Answers go through answer_split_request(), so "accepted" always means they have a spot
DROP POLICY IF EXISTS "Creators can update requests" ON public.split_join_requests;
DROP POLICY IF EXISTS "Requesters can delete requests" ON public.split_join_requests;
CREATE POLICY "Requesters can delete requests" ON public.split_join_requests
  FOR DELETE USING (auth.uid() = requester_id AND status = 'pending');


/* Works out a chat's preview and unread counts again. Removes the chat if nothing is left in it. */
CREATE OR REPLACE FUNCTION public.refresh_chat(p_chat text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m public.messages;
BEGIN
  SELECT * INTO m FROM public.messages WHERE conversation_id = p_chat ORDER BY created_at DESC LIMIT 1;
  IF NOT FOUND THEN
    DELETE FROM public.conversations WHERE id = p_chat;
    RETURN;
  END IF;
  UPDATE public.conversations c SET
    last_message = jsonb_build_object('content', m.content, 'sender_id', m.sender_id, 'created_at', m.created_at, 'is_read', coalesce(m.is_read, false)),
    unread_counts = (
      SELECT jsonb_object_agg(p, (SELECT count(*) FROM public.messages x WHERE x.conversation_id = p_chat AND x.receiver_id = p AND NOT coalesce(x.is_read, false)))
      FROM unnest(c.participants) p
    ),
    updated_at = m.created_at
  WHERE c.id = p_chat;
END $$;

/* The host accepts or declines someone. Messages raised here are shown to the person as they are. */
CREATE OR REPLACE FUNCTION public.answer_split_request(p_request uuid, p_accept boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r public.split_join_requests;
  s public.meal_splits;
  chat text;
  taken integer;
BEGIN
  IF NOT public.is_active_user() THEN RAISE EXCEPTION 'Sign in again, then try once more.'; END IF;

  -- Lock the split first, so two answers at once can't both take the last spot
  SELECT * INTO s FROM public.meal_splits
    WHERE id = (SELECT split_id FROM public.split_join_requests WHERE id = p_request) FOR UPDATE;
  SELECT * INTO r FROM public.split_join_requests WHERE id = p_request FOR UPDATE;
  IF r.id IS NULL OR s.id IS NULL THEN RAISE EXCEPTION 'That request has gone. They may have withdrawn it.'; END IF;
  IF s.creator_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Only the host can answer this request.'; END IF;
  IF r.status <> 'pending' THEN RAISE EXCEPTION 'You’ve already answered this request.'; END IF;

  SELECT m.conversation_id INTO chat
    FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id
    WHERE m.request_id = r.id AND c.participants @> ARRAY[r.requester_id, s.creator_id]
    LIMIT 1;

  IF NOT p_accept THEN
    UPDATE public.split_join_requests SET status = 'rejected' WHERE id = r.id;
    DELETE FROM public.messages WHERE conversation_id = chat;
    DELETE FROM public.conversations WHERE id = chat;
    RETURN;
  END IF;

  IF s.is_closed THEN RAISE EXCEPTION 'This split is already closed.'; END IF;
  IF s.split_time < now() THEN RAISE EXCEPTION 'This split’s time has passed.'; END IF;
  SELECT count(*) INTO taken FROM public.split_participants WHERE split_id = s.id AND status = 'joined';
  IF taken >= s.people_needed THEN RAISE EXCEPTION 'This split is full. Edit it to add another spot first.'; END IF;

  -- Someone who left earlier still has a row
  INSERT INTO public.split_participants (split_id, user_id, status) VALUES (s.id, r.requester_id, 'joined')
    ON CONFLICT (split_id, user_id) DO UPDATE SET status = 'joined', joined_at = now();
  UPDATE public.split_join_requests SET status = 'accepted' WHERE id = r.id;
  UPDATE public.users SET active_split_id = s.id::text WHERE id = r.requester_id;

  IF chat IS NOT NULL THEN
    INSERT INTO public.messages (conversation_id, sender_id, receiver_id, content, created_at)
      VALUES (chat, s.creator_id, r.requester_id,
        'Hey! Great news 🎉 I''d be delighted to have you join my split for ' || s.dish_name || '! See you there! 🍕', clock_timestamp());
    PERFORM public.refresh_chat(chat);
  END IF;
END $$;

/* Take back a request the host hasn't answered, along with its message */
CREATE OR REPLACE FUNCTION public.withdraw_split_request(p_request uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  chat text;
BEGIN
  IF NOT public.is_active_user() THEN RAISE EXCEPTION 'Sign in again, then try once more.'; END IF;
  PERFORM 1 FROM public.split_join_requests WHERE id = p_request AND requester_id = auth.uid() AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'The host has already answered. Refresh to see the latest.'; END IF;
  DELETE FROM public.messages WHERE request_id = p_request AND sender_id = auth.uid() RETURNING conversation_id INTO chat;
  DELETE FROM public.split_join_requests WHERE id = p_request;
  IF chat IS NOT NULL THEN PERFORM public.refresh_chat(chat); END IF;
END $$;

/* Leave a split. If the host leaves, it passes to whoever joined first. */
CREATE OR REPLACE FUNCTION public.leave_split(p_split uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  me uuid := auth.uid();
  s public.meal_splits;
  next_host public.users;
  chat text;
  chats text[];
BEGIN
  IF NOT public.is_active_user() THEN RAISE EXCEPTION 'Sign in again, then try once more.'; END IF;

  SELECT * INTO s FROM public.meal_splits WHERE id = p_split FOR UPDATE;
  UPDATE public.split_participants SET status = 'left' WHERE split_id = p_split AND user_id = me AND status = 'joined';
  IF NOT FOUND THEN RAISE EXCEPTION 'You’re not in this split any more.'; END IF;

  UPDATE public.users SET active_split_id = NULL WHERE id = me AND active_split_id = p_split::text;
  -- Lets them ask to join again later
  DELETE FROM public.split_join_requests WHERE split_id = p_split AND requester_id = me;

  IF s.creator_id IS DISTINCT FROM me THEN
    -- The chat with the host goes too
    SELECT array_agg(id) INTO chats FROM public.conversations
      WHERE cardinality(participants) = 2 AND participants @> ARRAY[me, s.creator_id];
    DELETE FROM public.messages WHERE conversation_id = ANY (chats);
    DELETE FROM public.conversations WHERE id = ANY (chats);
    RETURN;
  END IF;

  SELECT u.* INTO next_host
    FROM public.split_participants p JOIN public.users u ON u.id = p.user_id
    WHERE p.split_id = p_split AND p.status = 'joined' AND NOT coalesce(u.is_disabled, false)
    ORDER BY p.joined_at LIMIT 1;
  IF NOT FOUND THEN
    UPDATE public.meal_splits SET is_closed = true WHERE id = p_split;
    RETURN;
  END IF;
  UPDATE public.meal_splits SET creator_id = next_host.id, creator_name = next_host.name WHERE id = p_split;

  -- Unanswered requests sit in the old host's chats, where the new host can't see them.
  -- Withdraw them, so those people can ask the new host.
  SELECT array_agg(DISTINCT m.conversation_id) INTO chats
    FROM public.messages m JOIN public.split_join_requests r ON r.id = m.request_id
    WHERE r.split_id = p_split AND r.status = 'pending';
  DELETE FROM public.messages m USING public.split_join_requests r
    WHERE r.id = m.request_id AND r.split_id = p_split AND r.status = 'pending';
  DELETE FROM public.split_join_requests WHERE split_id = p_split AND status = 'pending';
  FOREACH chat IN ARRAY coalesce(chats, '{}') LOOP
    PERFORM public.refresh_chat(chat);
  END LOOP;
END $$;


-- ============================================================
-- 5. WELCOME MESSAGE
-- Comes from the team account, which the new member's app can't write as
-- ============================================================

CREATE OR REPLACE FUNCTION public.send_welcome_message()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  me uuid := auth.uid();
  team uuid := (SELECT id FROM public.users WHERE email = 'foodhunt101lpu@gmail.com');
  chat text;
BEGIN
  IF team IS NULL OR team = me OR NOT public.is_active_user() THEN RETURN; END IF;
  chat := least(me::text, team::text) || '_' || greatest(me::text, team::text);
  INSERT INTO public.conversations (id, participants) VALUES (chat, ARRAY[team, me]) ON CONFLICT (id) DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF; -- only once
  INSERT INTO public.messages (conversation_id, sender_id, receiver_id, content) VALUES (chat, team, me,
    E'Welcome to Food Hunt! 🍕\n\nWe''re thrilled to have you join our campus food community. Start exploring vendors, join meal splits, and save money while making new friends!\n\nHappy eating!');
  PERFORM public.refresh_chat(chat);
END $$;


-- ============================================================
-- WHO MAY CALL THESE
-- ============================================================

REVOKE EXECUTE ON FUNCTION public.refresh_chat(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.answer_split_request(uuid, boolean), public.withdraw_split_request(uuid), public.leave_split(uuid), public.send_welcome_message() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.answer_split_request(uuid, boolean), public.withdraw_split_request(uuid), public.leave_split(uuid), public.send_welcome_message() TO authenticated;

-- Tell the API about the new functions straight away
NOTIFY pgrst, 'reload schema';

COMMIT;
