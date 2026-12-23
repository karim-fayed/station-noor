-- ============================================================================
-- Migration: 20261024_fcm_targeted_security_patch.sql
-- Description: Targeted, Zero-Privilege Security Patch for user_fcm_tokens
-- Scope: ONLY user_fcm_tokens table and public.register_fcm_token() RPC
-- Safety: Fully transactional (BEGIN ... COMMIT), Idempotent, Zero Direct Table Privileges for anon
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Helper Function: public.is_admin() (Recursion-immune, search_path = public)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE id = auth.uid()
      AND role IN ('admin', 'owner')
      AND (is_deleted IS FALSE OR is_deleted IS NULL)
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Complete Revocation of Table Privileges from anon & PUBLIC
--    (Zero-Table-Privilege Architecture: anon cannot SELECT, INSERT, UPDATE, or DELETE)
-- ----------------------------------------------------------------------------
ALTER TABLE public.user_fcm_tokens ENABLE ROW LEVEL SECURITY;

-- Revoke ALL permissions on the table from anon and public (No direct table access)
REVOKE ALL ON public.user_fcm_tokens FROM anon, public;

-- Grant only DML permissions to authenticated users (governed by RLS for admins)
GRANT SELECT, UPDATE, DELETE ON public.user_fcm_tokens TO authenticated;

-- Grant full table permissions to service_role (used by Supabase Edge Functions like send-notification)
GRANT ALL ON public.user_fcm_tokens TO service_role;

-- Pin table ownership to postgres
ALTER TABLE public.user_fcm_tokens OWNER TO postgres;

-- ----------------------------------------------------------------------------
-- 3. Clean up all legacy, conflicting, or overly permissive policies
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow anyone to see tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Allow anonymous insert fcm_tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Allow service role to select tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Anyone can insert tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Anyone can update their own token" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Admins can view all tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Public insert tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Admins view tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Admins manage tokens" ON public.user_fcm_tokens;
DROP POLICY IF EXISTS "Admins delete tokens" ON public.user_fcm_tokens;

-- ----------------------------------------------------------------------------
-- 4. Establish Strict Admin-Only Row Level Security (RLS) Policies
-- ----------------------------------------------------------------------------

-- 4.1 Read policy: strictly restricted to verified active administrators and owners
CREATE POLICY "Admins view tokens"
ON public.user_fcm_tokens
FOR SELECT
TO authenticated
USING (public.is_admin());

-- 4.2 Update policy: strictly restricted to verified active administrators and owners
CREATE POLICY "Admins manage tokens"
ON public.user_fcm_tokens
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- 4.3 Delete policy: strictly restricted to verified active administrators and owners
CREATE POLICY "Admins delete tokens"
ON public.user_fcm_tokens
FOR DELETE
TO authenticated
USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 5. Secure RPC Function for Visitor Token Registration
--    - Enforces length & format validation (30 to 255 chars, Base64/Base64URL)
--    - Throttles write churn on existing tokens (15-minute window)
--    - Refreshes user_agent alongside last_used when 15m window elapses (maintains device info)
--    - Handles legacy rows where last_used IS NULL immediately
--    - Returns VOID (Zero data leakage, Zero enumeration)
-- ----------------------------------------------------------------------------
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
  -- Strict sanitization and length bounds validation
  v_clean_token := trim(p_token);
  
  IF v_clean_token IS NULL OR length(v_clean_token) < 30 OR length(v_clean_token) > 255 THEN
    RAISE EXCEPTION 'Invalid FCM token format: Token must be between 30 and 255 characters';
  END IF;

  -- Regex format validation: FCM tokens across Web Push, Android, APNs conform to Base64/Base64URL character sets
  -- Allowed characters: alphanumeric, underscore, hyphen, colon, plus, dot, slash, equals
  -- Blocks all whitespace, quotes, semicolons, backticks, brackets, HTML, and SQL injection syntax
  IF v_clean_token !~ '^[A-Za-z0-9_\-:+./=]+$' THEN
    RAISE EXCEPTION 'Invalid FCM token format: Token contains unauthorized characters';
  END IF;

  -- Sanitize and strictly bound user_agent length to max 512 characters to prevent payload bloat
  IF p_user_agent IS NOT NULL THEN
    v_clean_ua := substring(trim(p_user_agent) from 1 for 512);
  ELSE
    v_clean_ua := NULL;
  END IF;

  -- Safe parameterized insert or throttled update on exact token match
  -- Concurrency-safe: PostgreSQL unique constraint on token serializes concurrent attempts
  -- Handles: first registration, legacy rows where last_used IS NULL, and refreshes UA when > 15m
  INSERT INTO public.user_fcm_tokens (token, user_agent, last_used, created_at)
  VALUES (v_clean_token, v_clean_ua, now(), now())
  ON CONFLICT (token) DO UPDATE
  SET last_used = now(),
      user_agent = COALESCE(v_clean_ua, public.user_fcm_tokens.user_agent)
  WHERE public.user_fcm_tokens.last_used IS NULL
     OR public.user_fcm_tokens.last_used < now() - INTERVAL '15 minutes';
END;
$$;

-- Explicitly pin function ownership to postgres superuser (Least Privilege & Anti-Tampering)
ALTER FUNCTION public.register_fcm_token(TEXT, TEXT) OWNER TO postgres;
ALTER FUNCTION public.is_admin() OWNER TO postgres;

-- ----------------------------------------------------------------------------
-- 6. RPC Execution Permissions: explicit grant to anon and authenticated
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.register_fcm_token(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_fcm_token(TEXT, TEXT) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 7. Notify PostgREST to immediately refresh its schema cache
-- ----------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';

COMMIT;
