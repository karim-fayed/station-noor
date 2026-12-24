-- ============================================================================
-- Migration: 20261223_administrative_hierarchy.sql
-- Description: Add 3-level administrative/geographic hierarchy support:
--              1) administrative_region (المنطقة الإدارية)
--              2) region (المدينة / المحافظة المركزية)
--              3) sub_region (الحي / المنطقة التابعة)
-- ============================================================================

BEGIN;

-- 1. Add administrative_region column to stations & cities
ALTER TABLE public.stations
  ADD COLUMN IF NOT EXISTS administrative_region TEXT;

ALTER TABLE public.cities
  ADD COLUMN IF NOT EXISTS administrative_region TEXT;

CREATE INDEX IF NOT EXISTS idx_stations_admin_region
  ON public.stations (administrative_region);

-- 2. Update public_stations_view to expose administrative_region
--    while preserving strict isolation (Operated only, no operation_type)
DROP VIEW IF EXISTS public.public_stations_view;

CREATE VIEW public.public_stations_view AS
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
  updated_at,
  administrative_region
FROM public.stations
WHERE status IN ('Operated', 'active') OR status IS NULL;

REVOKE ALL ON public.public_stations_view FROM PUBLIC;
GRANT SELECT ON public.public_stations_view TO anon, authenticated, service_role;

COMMIT;
