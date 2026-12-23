-- ============================================================================
-- Migration: 20261219_security_hardening_max.sql
-- Description: Maximum Privilege-Escalation, RLS, RPC & Anti-DoS Hardening
-- Zero Breaking Changes: Preserves public_stations_view, owner/admin/viewer flows
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Drop dangerous / legacy unauthenticated or SQL-execution RPCs
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.pgexec(TEXT);
DROP FUNCTION IF EXISTS public.execute_sql(TEXT);
DROP FUNCTION IF EXISTS public.create_execute_sql_function();
DROP FUNCTION IF EXISTS public.validate_approval_code(TEXT, UUID, TEXT);
DROP FUNCTION IF EXISTS public.use_approval_code(TEXT, UUID, TEXT, TEXT);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'approval_codes') THEN
    DELETE FROM public.approval_codes WHERE code = 'DELETE123';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Granular Permission Helper: public.has_permission(p_perm TEXT)
--    Matches frontend permissions.ts logic:
--    - owner: always true
--    - viewer/user: ONLY view_* permissions (and legacy view aliases), NEVER write
--    - admin: must hold the specific permission (or legacy alias)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_permission(p_perm TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
DECLARE
  v_role TEXT;
  v_perms JSONB;
  v_alias TEXT[];
  v_is_view BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT role, COALESCE(permissions, '[]'::jsonb)
  INTO v_role, v_perms
  FROM public.admin_users
  WHERE id = auth.uid()
    AND (is_deleted IS FALSE OR is_deleted IS NULL);

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  -- Owner always has full access
  IF v_role = 'owner' THEN
    RETURN TRUE;
  END IF;

  -- Only admin, viewer, or user can be evaluated
  IF v_role NOT IN ('admin', 'viewer', 'user') THEN
    RETURN FALSE;
  END IF;

  v_is_view := p_perm LIKE 'view\_%' ESCAPE '\';

  -- Strict read-only enforcement for viewer/user roles
  IF v_role IN ('viewer', 'user') AND NOT v_is_view THEN
    RETURN FALSE;
  END IF;

  -- Direct permission match
  IF v_perms ? p_perm THEN
    RETURN TRUE;
  END IF;

  -- Backward-compatible legacy permission aliases
  v_alias := CASE p_perm
    WHEN 'view_notifications' THEN ARRAY['notifications']
    WHEN 'view_users' THEN ARRAY['users']
    WHEN 'view_database' THEN ARRAY['database']
    WHEN 'view_system_data' THEN ARRAY['system_data']
    WHEN 'view_messages' THEN ARRAY['messages']
    WHEN 'view_feedbacks' THEN ARRAY['feedback', 'feedbacks']
    WHEN 'view_network_map' THEN ARRAY['network_map']
    ELSE ARRAY[]::TEXT[]
  END;

  IF array_length(v_alias, 1) IS NOT NULL AND v_perms ?| v_alias THEN
    RETURN TRUE;
  END IF;

  RETURN FALSE;
END;
$$;

ALTER FUNCTION public.has_permission(TEXT) OWNER TO postgres;
REVOKE EXECUTE ON FUNCTION public.has_permission(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_permission(TEXT) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 3. Public Station Isolation: Ensure public_stations_view exists & revoke
--    direct anon/public SELECT on base table 'stations'
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.public_stations_view AS
SELECT
  id,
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
FROM public.stations
WHERE status IN ('Operated', 'active') OR status IS NULL;

REVOKE ALL ON public.public_stations_view FROM PUBLIC;
GRANT SELECT ON public.public_stations_view TO anon, authenticated, service_role;

-- Revoke direct public/anon read on base 'stations' table (hides operation_type & Under Construction/Licensing)
REVOKE SELECT ON public.stations FROM anon, public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stations TO authenticated;

DROP POLICY IF EXISTS "Public read stations" ON public.stations;
DROP POLICY IF EXISTS "Authorized staff read stations" ON public.stations;
DROP POLICY IF EXISTS "Admins insert stations" ON public.stations;
DROP POLICY IF EXISTS "Admins update stations" ON public.stations;
DROP POLICY IF EXISTS "Admins delete stations" ON public.stations;

CREATE POLICY "Authorized staff read stations"
ON public.stations FOR SELECT TO authenticated
USING (
  public.is_admin()
  OR public.has_permission('view_stations')
  OR public.has_permission('view_network_map')
  OR public.has_permission('view_dashboard')
);

CREATE POLICY "Admins insert stations"
ON public.stations FOR INSERT TO authenticated
WITH CHECK (
  public.is_owner()
  OR (public.is_admin() AND public.has_permission('add_station'))
);

CREATE POLICY "Admins update stations"
ON public.stations FOR UPDATE TO authenticated
USING (
  public.is_owner()
  OR (public.is_admin() AND public.has_permission('edit_station'))
)
WITH CHECK (
  public.is_owner()
  OR (public.is_admin() AND public.has_permission('edit_station'))
);

CREATE POLICY "Admins delete stations"
ON public.stations FOR DELETE TO authenticated
USING (
  public.is_owner()
  OR (public.is_admin() AND public.has_permission('delete_station'))
);

-- ----------------------------------------------------------------------------
-- 4. Granular RLS Read/Write Alignment for Admin & Viewer Tabs
-- ----------------------------------------------------------------------------
-- 4.1 feedback
DROP POLICY IF EXISTS "Admins view feedback" ON public.feedback;
DROP POLICY IF EXISTS "Public insert feedback" ON public.feedback;
CREATE POLICY "Public insert feedback"
ON public.feedback FOR INSERT TO public
WITH CHECK (
  (customer_name IS NULL OR length(customer_name) <= 200)
  AND (suggestion IS NULL OR length(suggestion) <= 4000)
);
CREATE POLICY "Admins view feedback"
ON public.feedback FOR SELECT TO authenticated
USING (public.is_admin() OR public.has_permission('view_feedbacks'));

-- 4.2 contact_messages
DROP POLICY IF EXISTS "Admins view contact messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Public insert contact messages" ON public.contact_messages;
CREATE POLICY "Public insert contact messages"
ON public.contact_messages FOR INSERT TO public
WITH CHECK (
  length(COALESCE(message, '')) <= 5000
  AND length(COALESCE(name, '')) <= 200
  AND length(COALESCE(email, '')) <= 254
);
CREATE POLICY "Admins view contact messages"
ON public.contact_messages FOR SELECT TO authenticated
USING (public.is_admin() OR public.has_permission('view_messages'));

-- 4.3 notifications (if exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notifications') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins view notifications" ON public.notifications;';
    EXECUTE 'CREATE POLICY "Admins view notifications" ON public.notifications FOR SELECT TO authenticated USING (public.is_admin() OR public.has_permission(''view_notifications''));';
  END IF;
END $$;

-- 4.4 station_analytics_events (bound payload size on public insert)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'station_analytics_events') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Public insert analytics" ON public.station_analytics_events;';
    EXECUTE 'CREATE POLICY "Public insert analytics" ON public.station_analytics_events FOR INSERT TO public WITH CHECK (length(COALESCE(event_type, '''')) <= 64);';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 5. Harden SECURITY DEFINER RPCs (Anti-IDOR, Search Path, Role Checks)
-- ----------------------------------------------------------------------------

-- 5.1 update_user_session: prevent modifying other users' sessions
CREATE OR REPLACE FUNCTION public.update_user_session(
    p_user_id UUID,
    p_session_token TEXT DEFAULT NULL,
    p_ip_address TEXT DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
    v_ip INET;
BEGIN
    IF auth.role() <> 'service_role' THEN
      IF auth.uid() IS NULL OR (p_user_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin()) THEN
        RAISE EXCEPTION 'Forbidden: Cannot modify another user session.';
      END IF;
    END IF;

    BEGIN
        IF p_ip_address IS NOT NULL AND p_ip_address <> '' THEN
            v_ip := p_ip_address::INET;
        ELSE
            v_ip := NULL;
        END IF;
    EXCEPTION WHEN OTHERS THEN
        v_ip := NULL;
    END;

    UPDATE public.user_sessions
    SET last_activity = NOW(),
        ip_address = COALESCE(v_ip, ip_address),
        user_agent = COALESCE(substring(p_user_agent from 1 for 512), user_agent)
    WHERE user_id = p_user_id AND is_active = true;

    IF NOT FOUND THEN
        INSERT INTO public.user_sessions (user_id, session_token, ip_address, user_agent)
        VALUES (p_user_id, p_session_token, v_ip, substring(p_user_agent from 1 for 512));
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.update_user_session(UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_user_session(UUID, TEXT, TEXT, TEXT) TO authenticated, service_role;

-- 5.2 sync_station_data: restrict to admins/owners or service_role
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'sync_station_data'
  ) THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.sync_station_data(
          p_station_id uuid,
          p_sync_data jsonb
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, pg_temp
      AS $body$
      DECLARE
          v_station_exists boolean;
          v_sync_result jsonb;
      BEGIN
          IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
              RAISE EXCEPTION 'Access Denied: Only authorized administrators can sync station data.';
          END IF;

          SELECT EXISTS(SELECT 1 FROM public.stations WHERE id = p_station_id) INTO v_station_exists;
          IF NOT v_station_exists THEN
              RAISE EXCEPTION 'Station not found';
          END IF;

          INSERT INTO public.station_sync_status (station_id, sync_status, last_sync_attempt)
          VALUES (p_station_id, 'PENDING', now())
          ON CONFLICT (station_id)
          DO UPDATE SET sync_status = 'PENDING', last_sync_attempt = now(), updated_at = now();

          v_sync_result := jsonb_build_object(
              'status', 'success',
              'message', 'Sync completed successfully',
              'timestamp', now()
          );

          UPDATE public.station_sync_status
          SET sync_status = 'SYNCED', last_sync_attempt = now(), updated_at = now()
          WHERE station_id = p_station_id;

          RETURN v_sync_result;
      EXCEPTION
          WHEN OTHERS THEN
              UPDATE public.station_sync_status
              SET sync_status = 'FAILED', last_sync_attempt = now(), sync_error = SQLERRM, updated_at = now()
              WHERE station_id = p_station_id;
              RAISE;
      END;
      $body$;
    $fn$;
    REVOKE EXECUTE ON FUNCTION public.sync_station_data(UUID, JSONB) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.sync_station_data(UUID, JSONB) TO authenticated, service_role;
  END IF;
END $$;

-- 5.3 Tighten insert_station / update_station / delete_station to also check granular permissions
CREATE OR REPLACE FUNCTION public.insert_station(
    station_data JSONB
) RETURNS SETOF stations AS $$
BEGIN
    IF NOT (public.is_owner() OR (public.is_admin() AND public.has_permission('add_station'))) THEN
        RAISE EXCEPTION 'Access Denied: Missing add_station permission.';
    END IF;

    RETURN QUERY
    INSERT INTO public.stations (
        name, region, sub_region, latitude, longitude,
        fuel_types, additional_info, heading, status, created_at, updated_at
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.update_station(
    p_station_id UUID,
    p_station_data JSONB
) RETURNS SETOF stations AS $$
BEGIN
    IF NOT (public.is_owner() OR (public.is_admin() AND public.has_permission('edit_station'))) THEN
        RAISE EXCEPTION 'Access Denied: Missing edit_station permission.';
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.delete_station(
    p_station_id UUID
) RETURNS void AS $$
BEGIN
    IF NOT (public.is_owner() OR (public.is_admin() AND public.has_permission('delete_station'))) THEN
        RAISE EXCEPTION 'Access Denied: Missing delete_station permission.';
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'station_sync_api') THEN
        DELETE FROM public.station_sync_api WHERE station_id = p_station_id;
    END IF;

    DELETE FROM public.stations WHERE id = p_station_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

NOTIFY pgrst, 'reload schema';

COMMIT;
