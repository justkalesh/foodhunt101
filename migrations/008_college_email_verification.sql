-- ============================================================
-- Migration 008: Verify students with their @lpu.in email
--
-- Run this once in Supabase: SQL Editor > New query > paste > Run.
-- It is safe to run again: badges earned with an LPU email are kept.
--
-- 1. A private table for codes and LPU addresses. Only the server can read it.
-- 2. Clears badges that came from the old Aadhaar simulation.
-- 3. Stops people giving themselves a badge (or admin, or points) from the browser.
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.college_email_verifications (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  code_hash text,
  expires_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz NOT NULL DEFAULT now(),
  window_start timestamptz NOT NULL DEFAULT now(),
  sends integer NOT NULL DEFAULT 1,
  verified_at timestamptz
);

-- One LPU email can verify only one account
CREATE UNIQUE INDEX IF NOT EXISTS college_email_one_account
  ON public.college_email_verifications (email) WHERE verified_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS college_email_recent
  ON public.college_email_verifications (email, sent_at);

-- RLS on with no policies: the app can't read or write this, only the server key can
ALTER TABLE public.college_email_verifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.college_email_verifications FROM anon, authenticated;
GRANT ALL ON public.college_email_verifications TO service_role;

-- Replaces the function from migration 006. It now covers the badge, and new rows as well as
-- changed ones, and lets the server and this SQL editor through.
CREATE OR REPLACE FUNCTION public.protect_user_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('anon', 'authenticated') OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.role := 'student';
    NEW.is_disabled := false;
    NEW.loyalty_points := 0;
    NEW.is_verified := false;
  ELSE
    NEW.role := OLD.role;
    NEW.is_disabled := OLD.is_disabled;
    NEW.loyalty_points := OLD.loyalty_points;
    NEW.is_verified := OLD.is_verified;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_user_sensitive_columns ON public.users;
CREATE TRIGGER trg_protect_user_sensitive_columns
  BEFORE INSERT OR UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_user_sensitive_columns();

-- The old badges came from a simulation, so they prove nothing
UPDATE public.users u SET is_verified = false
WHERE u.is_verified
  AND NOT EXISTS (
    SELECT 1 FROM public.college_email_verifications c
    WHERE c.user_id = u.id AND c.verified_at IS NOT NULL
  );

COMMIT;
