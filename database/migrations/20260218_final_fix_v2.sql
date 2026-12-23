-- ====================================================================
-- SQL DISCOVERY & EMERGENCY FIX (2026-02-18)
-- ====================================================================

-- 1. Check if PostGIS is truly active
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. INVESTIGATE: Why does SELECT COUNT return 0?
SELECT 
    (SELECT COUNT(*) FROM public.stations) as absolute_total,
    (SELECT COUNT(*) FROM public.stations WHERE status IS NULL) as null_status_count,
    (SELECT COUNT(*) FROM public.stations WHERE status = 'active') as active_status_count,
    (SELECT COUNT(*) FROM public.stations WHERE status != 'deleted') as current_filter_count;

-- 3. EMERGENCY FIX: Ensure geom and status are correct
ALTER TABLE public.stations ADD COLUMN IF NOT EXISTS geom geometry(Point, 4326);
ALTER TABLE public.stations ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';

-- Disable USER triggers temporarily to allow sync of existing duplicates
-- (USER avoids trying to disable system triggers which would cause permission errors)
ALTER TABLE public.stations DISABLE TRIGGER USER;

-- Update NULL status to 'active'
UPDATE public.stations SET status = 'active' WHERE status IS NULL;

-- Force sync geom
UPDATE public.stations 
SET geom = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
WHERE latitude IS NOT NULL AND longitude IS NOT NULL;

-- Re-enable USER triggers
ALTER TABLE public.stations ENABLE TRIGGER USER;

-- Fallback for headings
UPDATE public.stations SET heading = 0 WHERE heading IS NULL;

-- 4. Re-register the RPC with NULL-safe status
CREATE OR REPLACE FUNCTION public.get_duplicate_stations_count()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public
AS $$
DECLARE
    v_total_duplicates INTEGER := 0;
BEGIN
    WITH station_pairs AS (
        SELECT 
            s1.id,
            EXISTS (
                SELECT 1 
                FROM public.stations s2
                WHERE s1.id != s2.id
                  AND COALESCE(s1.status, '') != 'deleted'
                  AND COALESCE(s2.status, '') != 'deleted'
                  AND s1.geom IS NOT NULL
                  AND s2.geom IS NOT NULL
                  AND ST_DWithin(s1.geom::geography, s2.geom::geography, 120)
                  AND (
                      -- Rule 1: < 50m AND < 25°
                      (ST_Distance(s1.geom::geography, s2.geom::geography) < 50 
                       AND (
                           LEAST(ABS(COALESCE(s1.heading, 0) - COALESCE(s2.heading, 0)), 360 - ABS(COALESCE(s1.heading, 0) - COALESCE(s2.heading, 0))) <= 25
                       ))
                      OR
                      -- Rule 2: 50-120m AND < 15°
                      (ST_Distance(s1.geom::geography, s2.geom::geography) >= 50 
                       AND ST_Distance(s1.geom::geography, s2.geom::geography) <= 120 
                       AND (
                           LEAST(ABS(COALESCE(s1.heading, 0) - COALESCE(s2.heading, 0)), 360 - ABS(COALESCE(s1.heading, 0) - COALESCE(s2.heading, 0))) <= 15
                       ))
                  )
            ) as is_duplicate
        FROM public.stations s1
        WHERE COALESCE(s1.status, '') != 'deleted'
    )
    SELECT COUNT(*) INTO v_total_duplicates
    FROM station_pairs
    WHERE is_duplicate = true;

    RETURN v_total_duplicates;
END;
$$;

-- Grant execution
GRANT EXECUTE ON FUNCTION public.get_duplicate_stations_count() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_duplicate_stations_count() TO service_role;

-- 5. FINAL VERIFICATION
SELECT 
    COUNT(*) as total_stations,
    COUNT(*) FILTER (WHERE geom IS NULL) as null_geom_count,
    public.get_duplicate_stations_count() as real_duplicate_count
FROM public.stations 
WHERE COALESCE(status, '') != 'deleted';
