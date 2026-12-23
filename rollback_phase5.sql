-- ============================================================================
-- Rollback Migration: rollback_phase5.sql
-- Description: Hardened, Secure Rollback for Phase 5 Unified Hardening
-- Baseline Target: Reverts to Phase 4 baseline WITHOUT re-opening security vulnerabilities
--
-- SECURITY PRINCIPLE:
-- This rollback safely removes Phase 5 RPC functions and Phase 5 specific table policies,
-- BUT strictly preserves zero-trust restrictions on sensitive tables (user_fcm_tokens,
-- supervisor_approval_codes, etc.) to ensure that rolling back NEVER leaks user tokens
-- or approval codes to anonymous visitors.
-- ============================================================================

BEGIN;

-- 1. Safely Drop Phase 5 specific RPC function
DROP FUNCTION IF EXISTS public.register_fcm_token(TEXT, TEXT);

-- 2. Secure Rollback for user_fcm_tokens (Preserves SELECT denial for anon)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_fcm_tokens') THEN
    EXECUTE 'ALTER TABLE public.user_fcm_tokens ENABLE ROW LEVEL SECURITY;';
    
    -- Revoke any unintended public access
    EXECUTE 'REVOKE ALL ON public.user_fcm_tokens FROM anon, public;';
    EXECUTE 'GRANT INSERT ON public.user_fcm_tokens TO anon, authenticated;';
    EXECUTE 'GRANT SELECT, UPDATE, DELETE ON public.user_fcm_tokens TO authenticated;';

    EXECUTE 'DROP POLICY IF EXISTS "Public insert tokens" ON public.user_fcm_tokens;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins view tokens" ON public.user_fcm_tokens;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage tokens" ON public.user_fcm_tokens;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins delete tokens" ON public.user_fcm_tokens;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can view all tokens" ON public.user_fcm_tokens;';
    EXECUTE 'DROP POLICY IF EXISTS "Anyone can update their own token" ON public.user_fcm_tokens;';
    
    -- Safe baseline: Insert allowed for push registration, SELECT restricted to admins
    EXECUTE 'CREATE POLICY "Public insert tokens" ON public.user_fcm_tokens FOR INSERT TO public WITH CHECK (token IS NOT NULL AND length(trim(token)) >= 10);';
    EXECUTE 'CREATE POLICY "Admins view tokens" ON public.user_fcm_tokens FOR SELECT TO authenticated USING (public.is_admin());';
  END IF;
END $$;

-- 3. Rollback supervisor_approval_codes & approval_codes (Admin confidential)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'supervisor_approval_codes') THEN
    EXECUTE 'ALTER TABLE public.supervisor_approval_codes ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.supervisor_approval_codes FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.supervisor_approval_codes TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Admins view approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins insert approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins update approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Owners delete approval codes" ON public.supervisor_approval_codes;';
    
    EXECUTE 'CREATE POLICY "Admins view approval codes" ON public.supervisor_approval_codes FOR SELECT TO authenticated USING (public.is_admin());';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'approval_codes') THEN
    EXECUTE 'ALTER TABLE public.approval_codes ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.approval_codes FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.approval_codes TO authenticated;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins view legacy approval codes" ON public.approval_codes;';
  END IF;
END $$;

-- 4. Rollback approval_code_usage
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'approval_code_usage') THEN
    EXECUTE 'ALTER TABLE public.approval_code_usage ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.approval_code_usage FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT ON public.approval_code_usage TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Admins view code usage" ON public.approval_code_usage;';
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated insert code usage" ON public.approval_code_usage;';
  END IF;
END $$;

-- 5. Rollback notifications & notification_logs
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notifications') THEN
    EXECUTE 'ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.notifications FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Admins view notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins insert notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins update notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Owners delete notifications" ON public.notifications;';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notification_logs') THEN
    EXECUTE 'ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.notification_logs FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_logs TO authenticated;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage logs" ON public.notification_logs;';
  END IF;
END $$;

-- 6. Rollback station_analytics_events
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'station_analytics_events') THEN
    EXECUTE 'ALTER TABLE public.station_analytics_events ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE SELECT, UPDATE, DELETE ON public.station_analytics_events FROM anon, public;';
    EXECUTE 'GRANT INSERT ON public.station_analytics_events TO anon, authenticated;';
    EXECUTE 'GRANT SELECT, UPDATE, DELETE ON public.station_analytics_events TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Public insert analytics" ON public.station_analytics_events;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins read analytics" ON public.station_analytics_events;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage analytics" ON public.station_analytics_events;';
  END IF;
END $$;

-- 7. Rollback user_activities
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_activities') THEN
    EXECUTE 'ALTER TABLE public.user_activities ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.user_activities FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_activities TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Admins read activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated insert activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Owners delete activities" ON public.user_activities;';
  END IF;
END $$;

-- 8. Rollback user_locations
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_locations') THEN
    EXECUTE 'ALTER TABLE public.user_locations ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.user_locations FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT ON public.user_locations TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Admins view user locations" ON public.user_locations;';
    EXECUTE 'DROP POLICY IF EXISTS "Users insert user locations" ON public.user_locations;';
  END IF;
END $$;

-- 9. Rollback profiles
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'profiles') THEN
    EXECUTE 'ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.profiles FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;';
    EXECUTE 'DROP POLICY IF EXISTS "Users manage own profile" ON public.profiles;';
  END IF;
END $$;

-- 10. Re-affirm Core Phase 4 Policies
-- Core tables (admin_users, stations, cities, contact_messages, feedback, user_sessions)
-- retain their robust Phase 4 policies established in 20261024_secure_rls_and_permissions.sql.

COMMIT;
