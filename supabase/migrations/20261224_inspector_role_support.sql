-- ============================================================================
-- Migration: 20261224_inspector_role_support.sql
-- Purpose  : تفعيل دور "مراقب ميداني" (inspector) ودور "مشرف على المراقبين"
--            دون كسر أي صلاحيات قائمة.
--   1. السماح بقيمة role = 'inspector' (و'viewer' و'user') في admin_users.
--   2. تحديث has_permission() ليقبل دور inspector بصلاحيات الرقابة فقط
--      (view_field_monitoring / conduct_inspection) ويمنع عنه approve_inspection.
-- آمن لإعادة التشغيل (Idempotent).
-- ============================================================================

BEGIN;

-- 1) توسيع قيد الدور في admin_users (إن وُجد قيد قديم يقتصر على admin/owner)
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'admin_users'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.admin_users DROP CONSTRAINT %I', r.conname);
  END LOOP;

  ALTER TABLE public.admin_users
    ADD CONSTRAINT admin_users_role_check
    CHECK (role IN ('owner', 'admin', 'viewer', 'inspector', 'user'));
END $$;

-- 2) تحديث دالة الصلاحيات لدعم المراقب الميداني
CREATE OR REPLACE FUNCTION public.has_permission(p_perm TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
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

  -- Field inspector: field-monitoring scope only (never approve / never other modules)
  IF v_role = 'inspector' THEN
    RETURN p_perm IN ('view_field_monitoring', 'conduct_inspection');
  END IF;

  -- Only admin, viewer, or user can be evaluated beyond this point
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

-- 3) المراقب يرى المحطات (للقراءة فقط) حتى يتمكن من اختيار محطاته المسندة
DROP POLICY IF EXISTS "Inspectors read stations" ON public.stations;
CREATE POLICY "Inspectors read stations"
ON public.stations FOR SELECT TO authenticated
USING (public.has_permission('view_field_monitoring'));

COMMIT;
