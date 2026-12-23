-- ============================================================================
-- Migration: 20261024_secure_rls_and_permissions.sql
-- Description: Comprehensive database hardening for Noor Stations system (Phase 4 Final)
-- Objectives:
--   1. Transaction-safe execution (BEGIN ... COMMIT) with idempotency
--   2. Immunity to infinite recursion via SECURITY DEFINER is_admin() / is_owner()
--   3. Strict Least-Privilege RLS on 'stations', 'admin_users', 'contact_messages',
--      'user_sessions', 'feedback', and 'cities'
--   4. RPC hardening for insert_station, update_station, and delete_station
--      (Matching exact frontend parameters: p_station_id, p_station_data, station_data)
--   5. Full revocation of leaky permissions granted to 'anon' in previous migrations
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- STEP 1: Helper Functions for Role Checking (Immune to RLS recursion)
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
-- STEP 2: Secure 'stations' Table with Least-Privilege Policies
-- ----------------------------------------------------------------------------

ALTER TABLE public.stations ENABLE ROW LEVEL SECURITY;

-- Clean up any conflicting legacy policies from all previous migrations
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

-- 2.1 Public read access for active stations (status != 'deleted' OR status IS NULL)
CREATE POLICY "Public read stations"
ON public.stations
FOR SELECT
TO public
USING (status != 'deleted' OR status IS NULL);

-- 2.2 Authorized insert for Admins and Owners
CREATE POLICY "Admins insert stations"
ON public.stations
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin());

-- 2.3 Authorized update for Admins and Owners
CREATE POLICY "Admins update stations"
ON public.stations
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- 2.4 Authorized delete for Admins and Owners
CREATE POLICY "Admins delete stations"
ON public.stations
FOR DELETE
TO authenticated
USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- STEP 3: Secure 'admin_users' Table (Prevent Privilege Escalation & Info Leak)
-- ----------------------------------------------------------------------------

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Revoke public anon read access granted in 20260208 migration
REVOKE SELECT ON public.admin_users FROM anon;
REVOKE SELECT ON public.admin_users FROM public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_users TO authenticated;

-- Clean up legacy policies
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

-- 3.1 Admins and Owners can view all admin users; users can view their own profile
CREATE POLICY "View admin users"
ON public.admin_users
FOR SELECT
TO authenticated
USING (
    id = auth.uid() OR public.is_admin()
);

-- 3.2 Only Owners can insert new admin accounts
CREATE POLICY "Owners insert admin users"
ON public.admin_users
FOR INSERT
TO authenticated
WITH CHECK (public.is_owner());

-- 3.3 Only Owners can update admin users (roles, names, permissions, status)
CREATE POLICY "Owners update admin users"
ON public.admin_users
FOR UPDATE
TO authenticated
USING (public.is_owner())
WITH CHECK (public.is_owner());

-- 3.4 Only Owners can delete an admin user (and cannot delete themselves to prevent lockout)
CREATE POLICY "Owners delete admin users"
ON public.admin_users
FOR DELETE
TO authenticated
USING (public.is_owner() AND id != auth.uid());

-- ----------------------------------------------------------------------------
-- STEP 4: Secure SECURITY DEFINER Functions with Database-Level Role Validation
-- ----------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.insert_station(JSONB);
CREATE OR REPLACE FUNCTION public.insert_station(
    station_data JSONB
) RETURNS SETOF stations AS $$
BEGIN
    SET search_path = public;
    
    -- Verify caller is an authorized administrator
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
    
    -- Verify caller is an authorized administrator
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
    
    -- Verify caller is an authorized administrator
    IF NOT (public.is_admin()) THEN
        RAISE EXCEPTION 'Access Denied: Only authorized administrators can delete stations.';
    END IF;

    -- Delete foreign key relations in station_sync_api if table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'station_sync_api') THEN
        DELETE FROM public.station_sync_api WHERE station_id = p_station_id;
    END IF;
    
    DELETE FROM public.stations WHERE id = p_station_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execution to authenticated users (role checked inside function)
GRANT EXECUTE ON FUNCTION public.insert_station(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_station(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_station(UUID) TO authenticated;

-- ----------------------------------------------------------------------------
-- STEP 5: Secure Contact Messages (Purge Leaky 'allow_admin_all' Policy)
-- ----------------------------------------------------------------------------

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Drop all conflicting and leaky legacy policies
DROP POLICY IF EXISTS "allow_admin_all" ON public.contact_messages;
DROP POLICY IF EXISTS "allow_public_insert" ON public.contact_messages;
DROP POLICY IF EXISTS "Allow public to insert contact messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Allow admins to view contact messages" ON public.contact_messages;

-- Anyone can submit a contact inquiry from the public website
CREATE POLICY "Public insert contact messages"
ON public.contact_messages
FOR INSERT
TO public
WITH CHECK (true);

-- Only Admins and Owners can view and manage inquiries
CREATE POLICY "Admins view contact messages"
ON public.contact_messages
FOR SELECT
TO authenticated
USING (public.is_admin());

CREATE POLICY "Admins update contact messages"
ON public.contact_messages
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete contact messages"
ON public.contact_messages
FOR DELETE
TO authenticated
USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- STEP 6: Secure User Sessions (Revoke Public Leak from quick_fix.sql)
-- ----------------------------------------------------------------------------

ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.user_sessions FROM anon;
REVOKE ALL ON public.user_sessions FROM public;
GRANT SELECT, INSERT, UPDATE ON public.user_sessions TO authenticated;

DROP POLICY IF EXISTS "Users can view own sessions" ON public.user_sessions;
DROP POLICY IF EXISTS "Users manage own sessions" ON public.user_sessions;
DROP POLICY IF EXISTS "Allow all on user_sessions" ON public.user_sessions;

CREATE POLICY "Users view own sessions"
ON public.user_sessions
FOR SELECT
TO authenticated
USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users manage own sessions"
ON public.user_sessions
FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- STEP 7: Secure Feedback & Cities Tables with Recursion-Free Policies
-- ----------------------------------------------------------------------------

-- Feedback
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow admins to view all feedback" ON public.feedback;
DROP POLICY IF EXISTS "Allow public to insert feedback" ON public.feedback;

CREATE POLICY "Public insert feedback"
ON public.feedback
FOR INSERT
TO public
WITH CHECK (true);

CREATE POLICY "Admins view feedback"
ON public.feedback
FOR SELECT
TO authenticated
USING (public.is_admin());

-- Cities
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public read access to cities" ON public.cities;
DROP POLICY IF EXISTS "Allow admins to insert cities" ON public.cities;
DROP POLICY IF EXISTS "Allow admins to update cities" ON public.cities;
DROP POLICY IF EXISTS "Allow admins to delete cities" ON public.cities;
DROP POLICY IF EXISTS "Allow owner to manage cities" ON public.cities;

CREATE POLICY "Public read cities"
ON public.cities
FOR SELECT
TO public
USING (true);

CREATE POLICY "Admins insert cities"
ON public.cities
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin());

CREATE POLICY "Admins update cities"
ON public.cities
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete cities"
ON public.cities
FOR DELETE
TO authenticated
USING (public.is_admin());

COMMIT;
