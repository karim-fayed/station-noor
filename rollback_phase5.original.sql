-- ============================================================================
-- Rollback Migration: rollback_phase5.sql
-- Description: Safe, Transactional Rollback for Phase 5 Unified Hardening
-- Baseline Target: Restores database state to Phase 4 (20261024_secure_rls_and_permissions.sql)
--
-- SECURITY WARNING:
-- Reverting Phase 5 removes the hardened RLS policies on tables added in Phase 5:
-- (user_fcm_tokens, supervisor_approval_codes, approval_codes, approval_code_usage,
--  notifications, notification_logs, station_analytics_events, user_activities, user_locations).
-- Reverting this without a corresponding fix would re-expose user_fcm_tokens to anonymous SELECT!
-- ============================================================================

BEGIN;

-- 1. Drop Phase 5 specific RPC functions
DROP FUNCTION IF EXISTS public.register_fcm_token(TEXT, TEXT);

-- 2. Rollback user_fcm_tokens policies
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_fcm_tokens') THEN
    DROP POLICY IF EXISTS "Public insert tokens" ON public.user_fcm_tokens;
    DROP POLICY IF EXISTS "Admins view tokens" ON public.user_fcm_tokens;
    DROP POLICY IF EXISTS "Admins manage tokens" ON public.user_fcm_tokens;
    DROP POLICY IF EXISTS "Admins delete tokens" ON public.user_fcm_tokens;
    
    -- Restore pre-Phase-5 legacy permissive policies (if required by rollback)
    -- WARNING: This allows anon to read tokens as observed in pre-Phase 5 state
    CREATE POLICY "Anyone can insert tokens" ON public.user_fcm_tokens FOR INSERT TO public WITH CHECK (true);
    CREATE POLICY "Anyone can update their own token" ON public.user_fcm_tokens FOR UPDATE TO public USING (true);
    CREATE POLICY "Admins can view all tokens" ON public.user_fcm_tokens FOR SELECT TO public USING (true);
    GRANT ALL ON public.user_fcm_tokens TO anon, authenticated;
  END IF;
END $$;

-- 3. Rollback supervisor_approval_codes & approval_codes
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'supervisor_approval_codes') THEN
    DROP POLICY IF EXISTS "Admins view approval codes" ON public.supervisor_approval_codes;
    DROP POLICY IF EXISTS "Admins insert approval codes" ON public.supervisor_approval_codes;
    DROP POLICY IF EXISTS "Admins update approval codes" ON public.supervisor_approval_codes;
    DROP POLICY IF EXISTS "Owners delete approval codes" ON public.supervisor_approval_codes;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'approval_codes') THEN
    DROP POLICY IF EXISTS "Admins view legacy approval codes" ON public.approval_codes;
  END IF;
END $$;

-- 4. Rollback approval_code_usage
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'approval_code_usage') THEN
    DROP POLICY IF EXISTS "Admins view code usage" ON public.approval_code_usage;
    DROP POLICY IF EXISTS "Authenticated insert code usage" ON public.approval_code_usage;
  END IF;
END $$;

-- 5. Rollback notifications & notification_logs
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notifications') THEN
    DROP POLICY IF EXISTS "Admins view notifications" ON public.notifications;
    DROP POLICY IF EXISTS "Admins insert notifications" ON public.notifications;
    DROP POLICY IF EXISTS "Admins update notifications" ON public.notifications;
    DROP POLICY IF EXISTS "Owners delete notifications" ON public.notifications;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notification_logs') THEN
    DROP POLICY IF EXISTS "Admins manage logs" ON public.notification_logs;
  END IF;
END $$;

-- 6. Rollback station_analytics_events
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'station_analytics_events') THEN
    DROP POLICY IF EXISTS "Public insert analytics" ON public.station_analytics_events;
    DROP POLICY IF EXISTS "Admins read analytics" ON public.station_analytics_events;
    DROP POLICY IF EXISTS "Admins manage analytics" ON public.station_analytics_events;
  END IF;
END $$;

-- 7. Rollback user_activities
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_activities') THEN
    DROP POLICY IF EXISTS "Admins read activities" ON public.user_activities;
    DROP POLICY IF EXISTS "Authenticated insert activities" ON public.user_activities;
    DROP POLICY IF EXISTS "Admins manage activities" ON public.user_activities;
    DROP POLICY IF EXISTS "Owners delete activities" ON public.user_activities;
  END IF;
END $$;

-- 8. Rollback user_locations
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_locations') THEN
    DROP POLICY IF EXISTS "Admins view user locations" ON public.user_locations;
    DROP POLICY IF EXISTS "Users insert user locations" ON public.user_locations;
  END IF;
END $$;

-- 9. Rollback profiles
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'profiles') THEN
    DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;
    DROP POLICY IF EXISTS "Users manage own profile" ON public.profiles;
  END IF;
END $$;

-- 10. Re-affirm Phase 4 baseline policies for core tables
-- (admin_users, stations, cities, feedback, contact_messages, user_sessions)
-- Note: Phase 4 already established these correctly, so they remain intact.

COMMIT;
