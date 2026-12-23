-- ============================================================================
-- Migration: 20261024_phase5_unified_rls_hardening.sql
-- Description: Phase 5 Comprehensive Multi-Table Security Hardening (Fully Remediated)
-- Scope:
--   1. admin_users
--   2. stations
--   3. user_fcm_tokens (Strict anonymous insert, no public read, secure RPC)
--   4. supervisor_approval_codes & approval_codes (Dynamic check, least privilege)
--   5. approval_code_usage (Anti-spoofing: user_id = auth.uid())
--   6. notifications & notification_logs (Dynamic check, least privilege)
--   7. cities
--   8. station_analytics_events (Dynamic check)
--   9. feedback
--   10. user_activities (Anti-spoofing: user_id = auth.uid())
--   11. contact_messages
--   12. user_sessions
--   13. profiles (Dynamic check)
--   14. RPC Hardening (insert_station, update_station, delete_station, register_fcm_token)
--   15. user_locations (Anti-spoofing: user_id = auth.uid())
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Helper Functions (Immune to RLS recursion, search_path = public)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE id = auth.uid()
      AND role IN ('admin', 'owner')
      AND (is_deleted IS FALSE OR is_deleted IS NULL)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE id = auth.uid()
      AND role = 'owner'
      AND (is_deleted IS FALSE OR is_deleted IS NULL)
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_owner() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. TABLE: admin_users (Owner only administration, self profile view)
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admin_users FROM anon, public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_users TO authenticated;

DROP POLICY IF EXISTS "Allow system to manage admin_users" ON public.admin_users;
DROP POLICY IF EXISTS "Users can view own admin profile" ON public.admin_users;
DROP POLICY IF EXISTS "Owner manages admin users" ON public.admin_users;
DROP POLICY IF EXISTS "Admins view admin users" ON public.admin_users;
DROP POLICY IF EXISTS "View admin users" ON public.admin_users;
DROP POLICY IF EXISTS "Owner insert admin users" ON public.admin_users;
DROP POLICY IF EXISTS "Owner update admin users" ON public.admin_users;
DROP POLICY IF EXISTS "Owner delete admin users" ON public.admin_users;
DROP POLICY IF EXISTS "Owners insert admin users" ON public.admin_users;
DROP POLICY IF EXISTS "Owners update admin users" ON public.admin_users;
DROP POLICY IF EXISTS "Owners delete admin users" ON public.admin_users;

CREATE POLICY "View admin users"
ON public.admin_users FOR SELECT TO authenticated
USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "Owners insert admin users"
ON public.admin_users FOR INSERT TO authenticated
WITH CHECK (public.is_owner());

CREATE POLICY "Owners update admin users"
ON public.admin_users FOR UPDATE TO authenticated
USING (public.is_owner())
WITH CHECK (public.is_owner());

CREATE POLICY "Owners delete admin users"
ON public.admin_users FOR DELETE TO authenticated
USING (public.is_owner() AND id != auth.uid());

-- ----------------------------------------------------------------------------
-- 3. TABLE: stations (Public active read, admin management)
-- ----------------------------------------------------------------------------
ALTER TABLE public.stations ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE ON public.stations FROM anon, public;
GRANT SELECT ON public.stations TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.stations TO authenticated;

DROP POLICY IF EXISTS "Allow public read access to stations" ON public.stations;
DROP POLICY IF EXISTS "Allow authenticated to insert stations" ON public.stations;
DROP POLICY IF EXISTS "Allow authenticated to update stations" ON public.stations;
DROP POLICY IF EXISTS "Allow authenticated to delete stations" ON public.stations;
DROP POLICY IF EXISTS "Allow all operations on stations" ON public.stations;
DROP POLICY IF EXISTS "Public read stations" ON public.stations;
DROP POLICY IF EXISTS "Public read active stations" ON public.stations;
DROP POLICY IF EXISTS "Admins manage stations" ON public.stations;
DROP POLICY IF EXISTS "Admins insert stations" ON public.stations;
DROP POLICY IF EXISTS "Admins update stations" ON public.stations;
DROP POLICY IF EXISTS "Admins delete stations" ON public.stations;
DROP POLICY IF EXISTS "insert_stations_policy" ON public.stations;
DROP POLICY IF EXISTS "update_stations_policy" ON public.stations;
DROP POLICY IF EXISTS "delete_stations_policy" ON public.stations;

CREATE POLICY "Public read stations"
ON public.stations FOR SELECT TO public
USING (status != 'deleted' OR status IS NULL);

CREATE POLICY "Admins insert stations"
ON public.stations FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

CREATE POLICY "Admins update stations"
ON public.stations FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete stations"
ON public.stations FOR DELETE TO authenticated
USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 4. TABLE: user_fcm_tokens (Strict anonymous insert, no public read, secure RPC)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_fcm_tokens') THEN
    EXECUTE 'ALTER TABLE public.user_fcm_tokens ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.user_fcm_tokens FROM anon, public;';
    EXECUTE 'GRANT INSERT ON public.user_fcm_tokens TO anon, authenticated;';
    EXECUTE 'GRANT SELECT, UPDATE, DELETE ON public.user_fcm_tokens TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Anyone can insert tokens" ON public.user_fcm_tokens;';
    EXECUTE 'DROP POLICY IF EXISTS "Anyone can update their own token" ON public.user_fcm_tokens;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can view all tokens" ON public.user_fcm_tokens;';
    EXECUTE 'DROP POLICY IF EXISTS "Public insert tokens" ON public.user_fcm_tokens;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins view tokens" ON public.user_fcm_tokens;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage tokens" ON public.user_fcm_tokens;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins delete tokens" ON public.user_fcm_tokens;';
    
    EXECUTE 'CREATE POLICY "Public insert tokens" ON public.user_fcm_tokens FOR INSERT TO public WITH CHECK (token IS NOT NULL AND length(trim(token)) >= 10);';
    EXECUTE 'CREATE POLICY "Admins view tokens" ON public.user_fcm_tokens FOR SELECT TO authenticated USING (public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins manage tokens" ON public.user_fcm_tokens FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins delete tokens" ON public.user_fcm_tokens FOR DELETE TO authenticated USING (public.is_admin());';
  END IF;
END $$;

-- 4.1 Secure RPC for token registration (Protects against enumeration, injection and spoofing)
CREATE OR REPLACE FUNCTION public.register_fcm_token(
  p_token TEXT,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_token IS NULL OR length(trim(p_token)) < 10 THEN
    RAISE EXCEPTION 'Invalid FCM token format';
  END IF;

  INSERT INTO public.user_fcm_tokens (token, user_agent, last_used, created_at)
  VALUES (trim(p_token), p_user_agent, now(), now())
  ON CONFLICT (token) DO UPDATE
  SET last_used = now(),
      user_agent = COALESCE(EXCLUDED.user_agent, public.user_fcm_tokens.user_agent);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.register_fcm_token(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_fcm_token(TEXT, TEXT) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. TABLES: supervisor_approval_codes & approval_codes (Admin confidential)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'supervisor_approval_codes') THEN
    EXECUTE 'ALTER TABLE public.supervisor_approval_codes ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.supervisor_approval_codes FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.supervisor_approval_codes TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Allow owners and admins to view approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow owners to create approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow owners to update approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow owners to delete approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow owners to manage approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow owners and admins to create approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow owners and admins to update approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow owners and admins to delete approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins view approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins insert approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins update approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage approval codes" ON public.supervisor_approval_codes;';
    EXECUTE 'DROP POLICY IF EXISTS "Owners delete approval codes" ON public.supervisor_approval_codes;';

    EXECUTE 'CREATE POLICY "Admins view approval codes" ON public.supervisor_approval_codes FOR SELECT TO authenticated USING (public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins insert approval codes" ON public.supervisor_approval_codes FOR INSERT TO authenticated WITH CHECK (public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins update approval codes" ON public.supervisor_approval_codes FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());';
    EXECUTE 'CREATE POLICY "Owners delete approval codes" ON public.supervisor_approval_codes FOR DELETE TO authenticated USING (public.is_owner());';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'approval_codes') THEN
    EXECUTE 'ALTER TABLE public.approval_codes ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.approval_codes FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.approval_codes TO authenticated;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins view legacy approval codes" ON public.approval_codes;';
    EXECUTE 'CREATE POLICY "Admins view legacy approval codes" ON public.approval_codes FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 6. TABLE: approval_code_usage (Anti-spoofing: user_id = auth.uid())
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'approval_code_usage') THEN
    EXECUTE 'ALTER TABLE public.approval_code_usage ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.approval_code_usage FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT ON public.approval_code_usage TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Admins view code usage" ON public.approval_code_usage;';
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated insert code usage" ON public.approval_code_usage;';
    
    EXECUTE 'CREATE POLICY "Admins view code usage" ON public.approval_code_usage FOR SELECT TO authenticated USING (public.is_admin());';
    EXECUTE 'CREATE POLICY "Authenticated insert code usage" ON public.approval_code_usage FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 7. TABLES: notifications & notification_logs (Admin restricted, least privilege)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notifications') THEN
    EXECUTE 'ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.notifications FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Admins can insert notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can view notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can update notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins view notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins insert notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins update notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage notifications" ON public.notifications;';
    EXECUTE 'DROP POLICY IF EXISTS "Owners delete notifications" ON public.notifications;';

    EXECUTE 'CREATE POLICY "Admins view notifications" ON public.notifications FOR SELECT TO authenticated USING (public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins insert notifications" ON public.notifications FOR INSERT TO authenticated WITH CHECK (public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins update notifications" ON public.notifications FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());';
    EXECUTE 'CREATE POLICY "Owners delete notifications" ON public.notifications FOR DELETE TO authenticated USING (public.is_owner());';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notification_logs') THEN
    EXECUTE 'ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.notification_logs FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_logs TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Admins can manage logs" ON public.notification_logs;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage logs" ON public.notification_logs;';
    
    EXECUTE 'CREATE POLICY "Admins manage logs" ON public.notification_logs FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 8. TABLE: cities (Public read for maps, admin management)
-- ----------------------------------------------------------------------------
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE ON public.cities FROM anon, public;
GRANT SELECT ON public.cities TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.cities TO authenticated;

DROP POLICY IF EXISTS "Allow public read access to cities" ON public.cities;
DROP POLICY IF EXISTS "Allow admins to insert cities" ON public.cities;
DROP POLICY IF EXISTS "Allow admins to update cities" ON public.cities;
DROP POLICY IF EXISTS "Allow admins to delete cities" ON public.cities;
DROP POLICY IF EXISTS "Allow owner to manage cities" ON public.cities;
DROP POLICY IF EXISTS "Public read cities" ON public.cities;
DROP POLICY IF EXISTS "Admins insert cities" ON public.cities;
DROP POLICY IF EXISTS "Admins update cities" ON public.cities;
DROP POLICY IF EXISTS "Admins delete cities" ON public.cities;

CREATE POLICY "Public read cities"
ON public.cities FOR SELECT TO public
USING (true);

CREATE POLICY "Admins insert cities"
ON public.cities FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

CREATE POLICY "Admins update cities"
ON public.cities FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete cities"
ON public.cities FOR DELETE TO authenticated
USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 9. TABLE: station_analytics_events (Public event insert, admin view/manage)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'station_analytics_events') THEN
    EXECUTE 'ALTER TABLE public.station_analytics_events ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE SELECT, UPDATE, DELETE ON public.station_analytics_events FROM anon, public;';
    EXECUTE 'GRANT INSERT ON public.station_analytics_events TO anon, authenticated;';
    EXECUTE 'GRANT SELECT, UPDATE, DELETE ON public.station_analytics_events TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Allow public insert analytics" ON public.station_analytics_events;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to read analytics" ON public.station_analytics_events;';
    EXECUTE 'DROP POLICY IF EXISTS "Deny public read analytics" ON public.station_analytics_events;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to manage analytics" ON public.station_analytics_events;';
    EXECUTE 'DROP POLICY IF EXISTS "Public insert analytics" ON public.station_analytics_events;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins read analytics" ON public.station_analytics_events;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage analytics" ON public.station_analytics_events;';

    EXECUTE 'CREATE POLICY "Public insert analytics" ON public.station_analytics_events FOR INSERT TO public WITH CHECK (true);';
    EXECUTE 'CREATE POLICY "Admins read analytics" ON public.station_analytics_events FOR SELECT TO authenticated USING (public.is_admin());';
    EXECUTE 'CREATE POLICY "Admins manage analytics" ON public.station_analytics_events FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 10. TABLE: feedback (Public submission, admin view/manage, owner delete)
-- ----------------------------------------------------------------------------
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

REVOKE SELECT, UPDATE, DELETE ON public.feedback FROM anon, public;
GRANT INSERT ON public.feedback TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.feedback TO authenticated;

DROP POLICY IF EXISTS "Allow admins to view all feedback" ON public.feedback;
DROP POLICY IF EXISTS "Allow public to insert feedback" ON public.feedback;
DROP POLICY IF EXISTS "Public insert feedback" ON public.feedback;
DROP POLICY IF EXISTS "Admins view feedback" ON public.feedback;
DROP POLICY IF EXISTS "Admins manage feedback" ON public.feedback;

CREATE POLICY "Public insert feedback"
ON public.feedback FOR INSERT TO public
WITH CHECK (true);

CREATE POLICY "Admins view feedback"
ON public.feedback FOR SELECT TO authenticated
USING (public.is_admin());

CREATE POLICY "Admins manage feedback"
ON public.feedback FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Owners delete feedback"
ON public.feedback FOR DELETE TO authenticated
USING (public.is_owner());

-- ----------------------------------------------------------------------------
-- 11. TABLE: user_activities (Anti-spoofing: user_id = auth.uid())
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_activities') THEN
    EXECUTE 'ALTER TABLE public.user_activities ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.user_activities FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT ON public.user_activities TO authenticated;';
    EXECUTE 'GRANT UPDATE, DELETE ON public.user_activities TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to read activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow authenticated users to insert activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Allow admins to update activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins read activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated insert activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage activities" ON public.user_activities;';
    EXECUTE 'DROP POLICY IF EXISTS "Owners delete activities" ON public.user_activities;';

    EXECUTE 'CREATE POLICY "Admins read activities" ON public.user_activities FOR SELECT TO authenticated USING (public.is_admin());';
    EXECUTE 'CREATE POLICY "Authenticated insert activities" ON public.user_activities FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());';
    EXECUTE 'CREATE POLICY "Admins manage activities" ON public.user_activities FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());';
    EXECUTE 'CREATE POLICY "Owners delete activities" ON public.user_activities FOR DELETE TO authenticated USING (public.is_owner());';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 12. TABLE: contact_messages (Public inquiry insert, admin view/manage)
-- ----------------------------------------------------------------------------
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

REVOKE SELECT, UPDATE, DELETE ON public.contact_messages FROM anon, public;
GRANT INSERT ON public.contact_messages TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.contact_messages TO authenticated;

DROP POLICY IF EXISTS "allow_admin_all" ON public.contact_messages;
DROP POLICY IF EXISTS "allow_public_insert" ON public.contact_messages;
DROP POLICY IF EXISTS "Allow public to insert contact messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Allow admins to view contact messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Public insert contact messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Admins view contact messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Admins update contact messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Admins delete contact messages" ON public.contact_messages;

CREATE POLICY "Public insert contact messages"
ON public.contact_messages FOR INSERT TO public
WITH CHECK (true);

CREATE POLICY "Admins view contact messages"
ON public.contact_messages FOR SELECT TO authenticated
USING (public.is_admin());

CREATE POLICY "Admins update contact messages"
ON public.contact_messages FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete contact messages"
ON public.contact_messages FOR DELETE TO authenticated
USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 13. TABLE: user_sessions (User own session manage, admin view)
-- ----------------------------------------------------------------------------
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.user_sessions FROM anon, public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_sessions TO authenticated;

DROP POLICY IF EXISTS "Users can view own sessions" ON public.user_sessions;
DROP POLICY IF EXISTS "Users manage own sessions" ON public.user_sessions;
DROP POLICY IF EXISTS "Allow all on user_sessions" ON public.user_sessions;
DROP POLICY IF EXISTS "Users view own sessions" ON public.user_sessions;

CREATE POLICY "Users view own sessions"
ON public.user_sessions FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users manage own sessions"
ON public.user_sessions FOR ALL TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 14. TABLE: profiles (Dynamic check if table exists)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'profiles') THEN
    EXECUTE 'ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.profiles FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;';
    EXECUTE 'DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;';
    EXECUTE 'DROP POLICY IF EXISTS "Users manage own profile" ON public.profiles;';
    EXECUTE 'CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR public.is_admin());';
    EXECUTE 'CREATE POLICY "Users manage own profile" ON public.profiles FOR ALL TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 15. RPC Functions Hardening (Explicit Role Validation & search_path)
-- ----------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.insert_station(JSONB);
CREATE OR REPLACE FUNCTION public.insert_station(
    station_data JSONB
) RETURNS SETOF stations AS $$
BEGIN
    SET search_path = public;
    
    IF NOT (public.is_admin()) THEN
        RAISE EXCEPTION 'Access Denied: Only authorized administrators can add stations.';
    END IF;

    RETURN QUERY
    INSERT INTO public.stations (
        name,
        region,
        sub_region,
        latitude,
        longitude,
        fuel_types,
        additional_info,
        heading,
        status,
        created_at,
        updated_at
    ) VALUES (
        station_data->>'name',
        station_data->>'region',
        station_data->>'sub_region',
        (station_data->>'latitude')::numeric,
        (station_data->>'longitude')::numeric,
        station_data->>'fuel_types',
        station_data->>'additional_info',
        (station_data->>'heading')::numeric,
        COALESCE(station_data->>'status', 'active'),
        now(),
        now()
    )
    RETURNING *;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP FUNCTION IF EXISTS public.update_station(UUID, JSONB);
CREATE OR REPLACE FUNCTION public.update_station(
    p_station_id UUID,
    p_station_data JSONB
) RETURNS SETOF stations AS $$
BEGIN
    SET search_path = public;
    
    IF NOT (public.is_admin()) THEN
        RAISE EXCEPTION 'Access Denied: Only authorized administrators can update stations.';
    END IF;

    RETURN QUERY
    UPDATE public.stations SET
        name = COALESCE(p_station_data->>'name', name),
        region = COALESCE(p_station_data->>'region', region),
        sub_region = COALESCE(p_station_data->>'sub_region', sub_region),
        latitude = COALESCE((p_station_data->>'latitude')::numeric, latitude),
        longitude = COALESCE((p_station_data->>'longitude')::numeric, longitude),
        fuel_types = COALESCE(p_station_data->>'fuel_types', fuel_types),
        additional_info = COALESCE(p_station_data->>'additional_info', additional_info),
        heading = COALESCE((p_station_data->>'heading')::numeric, heading),
        status = COALESCE(p_station_data->>'status', status),
        updated_at = now()
    WHERE id = p_station_id
    RETURNING *;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP FUNCTION IF EXISTS public.delete_station(UUID);
CREATE OR REPLACE FUNCTION public.delete_station(
    p_station_id UUID
) RETURNS void AS $$
BEGIN
    SET search_path = public;
    
    IF NOT (public.is_admin()) THEN
        RAISE EXCEPTION 'Access Denied: Only authorized administrators can delete stations.';
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'station_sync_api') THEN
        DELETE FROM public.station_sync_api WHERE station_id = p_station_id;
    END IF;
    
    DELETE FROM public.stations WHERE id = p_station_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

REVOKE EXECUTE ON FUNCTION public.insert_station(JSONB) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.update_station(UUID, JSONB) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.delete_station(UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.insert_station(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_station(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_station(UUID) TO authenticated;

-- ----------------------------------------------------------------------------
-- 16. TABLE: user_locations (Anti-spoofing: user_id = auth.uid())
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_locations') THEN
    EXECUTE 'ALTER TABLE public.user_locations ENABLE ROW LEVEL SECURITY;';
    EXECUTE 'REVOKE ALL ON public.user_locations FROM anon, public;';
    EXECUTE 'GRANT SELECT, INSERT ON public.user_locations TO authenticated;';
    
    EXECUTE 'DROP POLICY IF EXISTS "Admins view user locations" ON public.user_locations;';
    EXECUTE 'DROP POLICY IF EXISTS "Users insert user locations" ON public.user_locations;';
    
    EXECUTE 'CREATE POLICY "Admins view user locations" ON public.user_locations FOR SELECT TO authenticated USING (public.is_admin());';
    EXECUTE 'CREATE POLICY "Users insert user locations" ON public.user_locations FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());';
  END IF;
END $$;

COMMIT;
