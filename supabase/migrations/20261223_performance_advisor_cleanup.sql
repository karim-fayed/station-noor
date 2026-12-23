-- ============================================================================
-- Migration: 20261223_performance_advisor_cleanup.sql
-- Description: Resolve Performance Advisor warnings (duplicate indexes,
--              multiple permissive policies, auth_rls_initplan) safely
--              with Zero Breaking Changes.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Drop duplicate indexes
-- ----------------------------------------------------------------------------
DROP INDEX IF EXISTS public.stations_geom_idx;
DROP INDEX IF EXISTS public.idx_user_sessions_active;

-- ----------------------------------------------------------------------------
-- 2. Consolidate multiple permissive policies & fix auth_rls_initplan
-- ----------------------------------------------------------------------------

-- 2.1 admin_users
DROP POLICY IF EXISTS "Admins manage admin_users insert" ON public.admin_users;
DROP POLICY IF EXISTS "Owners insert admin users" ON public.admin_users;
CREATE POLICY "Owners insert admin users"
ON public.admin_users FOR INSERT TO authenticated
WITH CHECK (public.is_owner() OR public.has_permission('manage_users'));

DROP POLICY IF EXISTS "Admin users can view all admin users" ON public.admin_users;
DROP POLICY IF EXISTS "View admin users" ON public.admin_users;
DROP POLICY IF EXISTS "admin_users_self_or_admin" ON public.admin_users;
CREATE POLICY "admin_users_self_or_admin"
ON public.admin_users FOR SELECT TO authenticated
USING (
  id = (select auth.uid())
  OR public.is_owner()
  OR public.is_admin()
  OR public.has_permission('view_users')
);

DROP POLICY IF EXISTS "Admin users can update their own profile" ON public.admin_users;
DROP POLICY IF EXISTS "Owners update admin users" ON public.admin_users;
CREATE POLICY "Owners update admin users"
ON public.admin_users FOR UPDATE TO authenticated
USING (
  id = (select auth.uid())
  OR public.is_owner()
  OR public.has_permission('manage_users')
)
WITH CHECK (
  id = (select auth.uid())
  OR public.is_owner()
  OR public.has_permission('manage_users')
);

DROP POLICY IF EXISTS "Owners delete admin users" ON public.admin_users;
CREATE POLICY "Owners delete admin users"
ON public.admin_users FOR DELETE TO authenticated
USING (public.is_owner() OR public.has_permission('manage_users'));

-- 2.2 cities
DROP POLICY IF EXISTS "Allow public read access for cities" ON public.cities;
DROP POLICY IF EXISTS "Public read cities" ON public.cities;
DROP POLICY IF EXISTS "anon read cities" ON public.cities;
CREATE POLICY "Public read cities"
ON public.cities FOR SELECT TO public
USING (true);

DROP POLICY IF EXISTS "Admins insert cities" ON public.cities;
DROP POLICY IF EXISTS "Allow authenticated insert for cities" ON public.cities;
DROP POLICY IF EXISTS "Allow authenticated to insert cities" ON public.cities;
CREATE POLICY "Admins insert cities"
ON public.cities FOR INSERT TO authenticated
WITH CHECK (public.is_owner() OR public.is_admin() OR public.has_permission('manage_stations'));

DROP POLICY IF EXISTS "Admins update cities" ON public.cities;
DROP POLICY IF EXISTS "Allow authenticated update for cities" ON public.cities;
CREATE POLICY "Admins update cities"
ON public.cities FOR UPDATE TO authenticated
USING (public.is_owner() OR public.is_admin() OR public.has_permission('manage_stations'))
WITH CHECK (public.is_owner() OR public.is_admin() OR public.has_permission('manage_stations'));

-- 2.3 stations (drop legacy duplicate SELECT policy)
DROP POLICY IF EXISTS "authenticated read stations" ON public.stations;

-- 2.4 feedback
DROP POLICY IF EXISTS "admins_may_view" ON public.feedback;
DROP POLICY IF EXISTS "admins_may_delete" ON public.feedback;
CREATE POLICY "admins_may_delete"
ON public.feedback FOR DELETE TO authenticated
USING (public.is_owner() OR public.is_admin());

-- 2.5 notifications (split FOR ALL into non-overlapping policies)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notifications') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins can insert notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins insert notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can view notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins view notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can update notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins update notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins delete notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow admin to manage notifications" ON public.notifications;';

    EXECUTE 'CREATE POLICY "Admins view notifications" ON public.notifications FOR SELECT TO authenticated USING (public.is_owner() OR public.is_admin() OR public.has_permission(''view_notifications''));';
    EXECUTE 'CREATE POLICY "Admins insert notifications" ON public.notifications FOR INSERT TO authenticated WITH CHECK (public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins update notifications" ON public.notifications FOR UPDATE TO authenticated USING (public.is_owner() OR public.is_admin()) WITH CHECK (public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins delete notifications" ON public.notifications FOR DELETE TO authenticated USING (public.is_owner() OR public.is_admin());';
  END IF;
END $$;

-- 2.6 approval_codes
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'approval_codes') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to manage approval codes" ON public.approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow authenticated users to read approval codes" ON public.approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins read approval codes" ON public.approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins insert approval codes" ON public.approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins update approval codes" ON public.approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins delete approval codes" ON public.approval_codes;';

    EXECUTE 'CREATE POLICY "Admins read approval codes" ON public.approval_codes FOR SELECT TO authenticated USING (public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins insert approval codes" ON public.approval_codes FOR INSERT TO authenticated WITH CHECK (public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins update approval codes" ON public.approval_codes FOR UPDATE TO authenticated USING (public.is_owner() OR public.is_admin()) WITH CHECK (public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins delete approval codes" ON public.approval_codes FOR DELETE TO authenticated USING (public.is_owner() OR public.is_admin());';
  END IF;
END $$;

-- 2.7 user_activities
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_activities') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to insert activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow authenticated users to insert activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to read activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to view all activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow users to view own activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "users can read own activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "users_can_view_own_activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow users and admins to view activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to update activities" ON public.user_activities;';

    EXECUTE 'CREATE POLICY "Allow authenticated users to insert activities" ON public.user_activities FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) OR public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Allow users and admins to view activities" ON public.user_activities FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR public.is_owner() OR public.is_admin() OR public.has_permission(''view_users''));';
    EXECUTE 'CREATE POLICY "Allow admins to update activities" ON public.user_activities FOR UPDATE TO authenticated USING (public.is_owner() OR public.is_admin()) WITH CHECK (public.is_owner() OR public.is_admin());';
  END IF;
END $$;

-- 2.8 user_sessions (split FOR ALL into non-overlapping policies)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_sessions') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Users view own sessions" ON public.user_sessions;';
    EXECUTE 'DROP POLICY IF EXISTS "Users insert own sessions" ON public.user_sessions;';
    EXECUTE 'DROP POLICY IF EXISTS "Users update own sessions" ON public.user_sessions;';
    EXECUTE 'DROP POLICY IF EXISTS "Users delete own sessions" ON public.user_sessions;';
    EXECUTE 'DROP POLICY IF EXISTS "Users manage own sessions" ON public.user_sessions;';

    EXECUTE 'CREATE POLICY "Users view own sessions" ON public.user_sessions FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Users insert own sessions" ON public.user_sessions FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) OR public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Users update own sessions" ON public.user_sessions FOR UPDATE TO authenticated USING (user_id = (select auth.uid()) OR public.is_owner() OR public.is_admin()) WITH CHECK (user_id = (select auth.uid()) OR public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Users delete own sessions" ON public.user_sessions FOR DELETE TO authenticated USING (user_id = (select auth.uid()) OR public.is_owner() OR public.is_admin());';
  END IF;
END $$;

-- 2.9 station_analytics_events_old
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'station_analytics_events_old') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to manage analytics" ON public.station_analytics_events_old;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to read analytics" ON public.station_analytics_events_old;';
    EXECUTE 'DROP POLICY IF EXISTS "Deny public read analytics" ON public.station_analytics_events_old;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow public insert analytics" ON public.station_analytics_events_old;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to update analytics" ON public.station_analytics_events_old;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to delete analytics" ON public.station_analytics_events_old;';

    EXECUTE 'CREATE POLICY "Allow admins to read analytics" ON public.station_analytics_events_old FOR SELECT TO authenticated USING (public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Allow public insert analytics" ON public.station_analytics_events_old FOR INSERT TO public WITH CHECK (length(COALESCE(event_type, '''')) <= 64);';
    EXECUTE 'CREATE POLICY "Allow admins to update analytics" ON public.station_analytics_events_old FOR UPDATE TO authenticated USING (public.is_owner() OR public.is_admin()) WITH CHECK (public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Allow admins to delete analytics" ON public.station_analytics_events_old FOR DELETE TO authenticated USING (public.is_owner() OR public.is_admin());';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. Remaining auth_rls_initplan optimizations
-- ----------------------------------------------------------------------------

-- 3.1 admin_profiles
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'admin_profiles') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins can read all profiles" ON public.admin_profiles;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can update their own profile" ON public.admin_profiles;';
    EXECUTE 'CREATE POLICY "Admins can read all profiles" ON public.admin_profiles FOR SELECT TO authenticated USING (public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins can update their own profile" ON public.admin_profiles FOR UPDATE TO authenticated USING (id = (select auth.uid()) OR public.is_owner()) WITH CHECK (id = (select auth.uid()) OR public.is_owner());';
  END IF;
END $$;

-- 3.2 supervisor_approval_codes
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'supervisor_approval_codes') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Allow owners and admins to view approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow owners and admins to create approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow owners and admins to update approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow owners and admins to delete approval codes" ON public.supervisor_approval_codes;';

    EXECUTE 'CREATE POLICY "Allow owners and admins to view approval codes" ON public.supervisor_approval_codes FOR SELECT TO authenticated USING (public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Allow owners and admins to create approval codes" ON public.supervisor_approval_codes FOR INSERT TO authenticated WITH CHECK (public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Allow owners and admins to update approval codes" ON public.supervisor_approval_codes FOR UPDATE TO authenticated USING (public.is_owner() OR public.is_admin()) WITH CHECK (public.is_owner() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Allow owners and admins to delete approval codes" ON public.supervisor_approval_codes FOR DELETE TO authenticated USING (public.is_owner() OR public.is_admin());';
  END IF;
END $$;

-- 3.3 approval_code_usage
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'approval_code_usage') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Owners and Admins can view usage history" ON public.approval_code_usage;';
    EXECUTE 'CREATE POLICY "Owners and Admins can view usage history" ON public.approval_code_usage FOR SELECT TO authenticated USING (public.is_owner() OR public.is_admin());';
  END IF;
END $$;

-- 3.4 user_locations
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_locations') THEN
    EXECUTE 'DROP POLICY IF EXISTS "User locations are viewable by authenticated users only" ON public.user_locations;';
    EXECUTE 'CREATE POLICY "User locations are viewable by authenticated users only" ON public.user_locations FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);';
  END IF;
END $$;

-- 3.5 notification_logs
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notification_logs') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins can manage logs" ON public.notification_logs;';
    EXECUTE 'CREATE POLICY "Admins can manage logs" ON public.notification_logs FOR ALL TO authenticated USING (public.is_owner() OR public.is_admin()) WITH CHECK (public.is_owner() OR public.is_admin());';
  END IF;
END $$;

-- 3.6 neuro_* tables
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'neuro_interactions') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Users can view their own interactions" ON public.neuro_interactions;';
    EXECUTE 'DROP POLICY IF EXISTS "Users can insert their own interactions" ON public.neuro_interactions;';
    EXECUTE 'CREATE POLICY "Users can view their own interactions" ON public.neuro_interactions FOR SELECT TO authenticated USING (user_id = (select auth.uid()));';
    EXECUTE 'CREATE POLICY "Users can insert their own interactions" ON public.neuro_interactions FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'neuro_learning_data') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Users can view their own learning data" ON public.neuro_learning_data;';
    EXECUTE 'DROP POLICY IF EXISTS "Users can insert their own learning data" ON public.neuro_learning_data;';
    EXECUTE 'CREATE POLICY "Users can view their own learning data" ON public.neuro_learning_data FOR SELECT TO authenticated USING (user_id = (select auth.uid()));';
    EXECUTE 'CREATE POLICY "Users can insert their own learning data" ON public.neuro_learning_data FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'neuro_sessions') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Users can view their own sessions" ON public.neuro_sessions;';
    EXECUTE 'DROP POLICY IF EXISTS "Users can insert their own sessions" ON public.neuro_sessions;';
    EXECUTE 'DROP POLICY IF EXISTS "Users can update their own sessions" ON public.neuro_sessions;';
    EXECUTE 'CREATE POLICY "Users can view their own sessions" ON public.neuro_sessions FOR SELECT TO authenticated USING (user_id = (select auth.uid()));';
    EXECUTE 'CREATE POLICY "Users can insert their own sessions" ON public.neuro_sessions FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));';
    EXECUTE 'CREATE POLICY "Users can update their own sessions" ON public.neuro_sessions FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'neuro_states') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Users can view their own neuro states" ON public.neuro_states;';
    EXECUTE 'DROP POLICY IF EXISTS "Users can insert their own neuro states" ON public.neuro_states;';
    EXECUTE 'DROP POLICY IF EXISTS "Users can update their own neuro states" ON public.neuro_states;';
    EXECUTE 'CREATE POLICY "Users can view their own neuro states" ON public.neuro_states FOR SELECT TO authenticated USING (user_id = (select auth.uid()));';
    EXECUTE 'CREATE POLICY "Users can insert their own neuro states" ON public.neuro_states FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));';
    EXECUTE 'CREATE POLICY "Users can update their own neuro states" ON public.neuro_states FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));';
  END IF;
END $$;

COMMIT;
