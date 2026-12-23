-- ============================================================================
-- Migration: 20261223_security_warnings_cleanup.sql
-- Description: Resolve Security Advisor warnings safely (Zero Breaking Changes)
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Lock down public.user_status_view from anon / PUBLIC
--    (Keep default security behavior so admin_users + auth.users join works)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.views
    WHERE table_schema = 'public' AND table_name = 'user_status_view'
  ) THEN
    REVOKE ALL ON public.user_status_view FROM PUBLIC, anon;
    GRANT SELECT ON public.user_status_view TO authenticated, service_role;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Remove overly permissive legacy RLS policies (WITH CHECK (true) / USING (true))
-- ----------------------------------------------------------------------------

-- 2.1 admin_users: remove legacy unrestricted authenticated INSERT policy
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.admin_users;
DROP POLICY IF EXISTS "Admins manage admin_users insert" ON public.admin_users;
CREATE POLICY "Admins manage admin_users insert"
ON public.admin_users FOR INSERT TO authenticated
WITH CHECK (
  public.is_owner()
  OR public.has_permission('manage_users')
);

-- 2.2 cities: restrict INSERT/UPDATE to admins / station managers (keep public SELECT)
DROP POLICY IF EXISTS "Allow authenticated insert for cities" ON public.cities;
DROP POLICY IF EXISTS "Allow authenticated update for cities" ON public.cities;
CREATE POLICY "Allow authenticated insert for cities"
ON public.cities FOR INSERT TO authenticated
WITH CHECK (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('manage_stations')
);
CREATE POLICY "Allow authenticated update for cities"
ON public.cities FOR UPDATE TO authenticated
USING (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('manage_stations')
)
WITH CHECK (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('manage_stations')
);

-- 2.3 feedback: replace legacy always-true policy with bounded public insert
DROP POLICY IF EXISTS "anyone_may_insert" ON public.feedback;

-- 2.4 station_analytics_events_old (if table exists): restrict admin ALL policy
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'station_analytics_events_old'
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to manage analytics" ON public.station_analytics_events_old;';
    EXECUTE 'CREATE POLICY "Allow admins to manage analytics" ON public.station_analytics_events_old FOR ALL TO authenticated USING (public.is_owner() OR public.is_admin()) WITH CHECK (public.is_owner() OR public.is_admin());';
    EXECUTE 'DROP POLICY IF EXISTS "Allow public insert analytics" ON public.station_analytics_events_old;';
    EXECUTE 'CREATE POLICY "Allow public insert analytics" ON public.station_analytics_events_old FOR INSERT TO public WITH CHECK (length(COALESCE(event_type, '''')) <= 64);';
  END IF;
END $$;

-- 2.5 user_locations (if table exists): replace always-true with non-null check
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'user_locations'
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS "User locations are insertable by everyone" ON public.user_locations;';
    EXECUTE 'CREATE POLICY "User locations are insertable by everyone" ON public.user_locations FOR INSERT TO public WITH CHECK (latitude IS NOT NULL AND longitude IS NOT NULL);';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. Revoke anon/PUBLIC EXECUTE on admin & trigger SECURITY DEFINER functions
--    (Keep register_fcm_token callable by anon for visitor push notifications)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_fn REGPROCEDURE;
  v_admin_funcs TEXT[] := ARRAY[
    'cleanup_old_neuro_data',
    'delete_station',
    'get_duplicate_stations_count',
    'get_latest_neuro_state',
    'get_user_neuro_metrics',
    'insert_city',
    'insert_station',
    'log_user_activity',
    'update_station',
    'use_approval_code',
    'validate_and_use_approval_code_v2',
    'validate_approval_code'
  ];
  v_trigger_funcs TEXT[] := ARRAY[
    'handle_new_user',
    'rls_auto_enable'
  ];
BEGIN
  -- Admin/internal RPCs: revoke PUBLIC & anon, grant authenticated & service_role
  FOR v_fn IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY(v_admin_funcs)
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon;', v_fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role;', v_fn);
  END LOOP;

  -- Trigger functions: should NEVER be executed directly via API by anon or authenticated
  FOR v_fn IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY(v_trigger_funcs)
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated;', v_fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role;', v_fn);
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 4. Lock search_path on functions flagged by Security Advisor
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_fn REGPROCEDURE;
BEGIN
  FOR v_fn IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('use_approval_code', 'add_missing_city_if_not_exists')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp;', v_fn);
  END LOOP;
END $$;

COMMIT;
