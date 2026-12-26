-- ============================================================
-- Migration 010: Who can upload and delete pictures
--
-- Run this in Supabase after 009: SQL Editor > New query > paste > Run.
-- It is safe to run again. If any part fails, nothing is changed.
--
-- Before: anyone signed in could delete every picture, including stall and menu photos.
-- After:  members manage their own profile photos. Admins manage everything.
-- ============================================================

BEGIN;

DROP POLICY IF EXISTS "Allow authenticated uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated deletes" ON storage.objects;
DROP POLICY IF EXISTS "Members upload profile photos, admins upload anything" ON storage.objects;
DROP POLICY IF EXISTS "Members delete their own photos, admins delete anything" ON storage.objects;

CREATE POLICY "Members upload profile photos, admins upload anything" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'images'
    AND (public.is_admin() OR (public.is_active_user() AND name LIKE 'profiles/%'))
  );

CREATE POLICY "Members delete their own photos, admins delete anything" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'images'
    AND (public.is_admin() OR (public.is_active_user() AND name LIKE 'profiles/%' AND owner_id = auth.uid()::text))
  );

COMMIT;
