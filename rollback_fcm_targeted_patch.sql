-- ============================================================================
-- Operational Recovery & Safe Rollback Plan: rollback_fcm_targeted_patch.sql
-- Description: Operational Safe Fallback for Targeted FCM Security Patch
-- Safety Principle: Reverts patch policies while strictly maintaining Zero Table Privileges for anon
-- CRITICAL NOTE: This script does NOT re-open the vulnerable pre-patch state (which leaked tokens).
--       Instead, it represents an Operational Safe Recovery Plan where anon remains blocked
--       from direct table SELECT, UPDATE, DELETE.
--       If the goal is Strict Decommission (dropping RPC), run Section 5's DROP FUNCTION command.
-- ============================================================================

BEGIN;

-- 1. Ensure Table RLS is Active
ALTER TABLE public.user_fcm_tokens ENABLE ROW LEVEL SECURITY;

-- 2. Strict Revocation of ALL Table Privileges from anon & PUBLIC
-- Guarantees anon cannot SELECT, UPDATE, DELETE, or INSERT directly.
REVOKE ALL ON public.user_fcm_tokens FROM anon, public;

-- Grant DML only to authenticated administrators (controlled by RLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_fcm_tokens TO authenticated;

-- Grant full table permissions to service_role (used by Supabase Edge Functions like send-notification)
GRANT ALL ON public.user_fcm_tokens TO service_role;

-- Pin table ownership to postgres
ALTER TABLE public.user_fcm_tokens OWNER TO postgres;

-- 3. Clean up all public and legacy policies (Eliminates any USING (true) update policies)
DROP POLICY IF EXISTS "Allow anyone to see tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Allow anonymous insert fcm_tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Allow service role to select tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Public insert tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Public update tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Anyone can insert tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Anyone can update their own token" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Admins view tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Admins manage tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Admins delete tokens" ON public.user_fcm_tokens;

-- 4. Admin-Only RLS Policies
CREATE POLICY "Admins view tokens"
ON public.user_fcm_tokens FOR SELECT TO authenticated
USING (public.is_admin());

CREATE POLICY "Admins manage tokens"
ON public.user_fcm_tokens FOR ALL TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- 5. Safe Fallback RPC: Maintains client registration safely without granting table privileges
-- If the operational objective is to completely decommission RPC, run: DROP FUNCTION public.register_fcm_token(TEXT, TEXT);
-- In that case, client registration will safely fail with 42501 without leaking or tampering with any data.
CREATE OR REPLACE FUNCTION public.register_fcm_token(
  p_token TEXT,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean_token TEXT;
  v_clean_ua TEXT;
BEGIN
  v_clean_token := trim(p_token);
  IF v_clean_token IS NULL OR length(v_clean_token) < 30 OR length(v_clean_token) > 255 THEN
    RETURN;
  END IF;

  IF v_clean_token !~ '^[A-Za-z0-9_\-:+./=]+$' THEN
    RETURN;
  END IF;

  v_clean_ua := substring(trim(p_user_agent) from 1 for 512);

  INSERT INTO public.user_fcm_tokens (token, user_agent, last_used, created_at)
  VALUES (v_clean_token, v_clean_ua, now(), now())
  ON CONFLICT (token) DO UPDATE
  SET last_used = now();
END;
$$;

ALTER FUNCTION public.register_fcm_token(TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.register_fcm_token(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_fcm_token(TEXT, TEXT) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
