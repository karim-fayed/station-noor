-- ====================================================================
-- GEOM SYNC & DUPLICATE RPC FIX (2026-02-18)
-- ====================================================================
-- 1. Enable PostGIS
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. Add geom column to stations (if missing)
ALTER TABLE public.stations ADD COLUMN IF NOT EXISTS geom geometry(Point, 4326);

-- 3. Populate geom for all existing stations
UPDATE public.stations 
SET geom = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
WHERE geom IS NULL AND latitude IS NOT NULL AND longitude IS NOT NULL;

-- 4. Create GIST index for spatial performance
CREATE INDEX IF NOT EXISTS idx_stations_geom ON public.stations USING GIST (geom);

-- 5. Create the counting RPC (with NULL safety)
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
                  AND s1.status != 'deleted'
                  AND s2.status != 'deleted'
                  AND s1.geom IS NOT NULL
                  AND s2.geom IS NOT NULL
                  AND ST_DWithin(s1.geom::geography, s2.geom::geography, 120)
                  AND (
                      -- Rule 1: < 50m AND < 25°
                      (ST_Distance(s1.geom::geography, s2.geom::geography) < 50 
                       AND (
                           ABS(COALESCE(s1.heading, 0) - COALESCE(s2.heading, 0)) <= 25 
                           OR ABS(COALESCE(s1.heading, 0) - COALESCE(s2.heading, 0)) >= 335
                       ))
                      OR
                      -- Rule 2: 50-120m AND < 15°
                      (ST_Distance(s1.geom::geography, s2.geom::geography) >= 50 
                       AND ST_Distance(s1.geom::geography, s2.geom::geography) <= 120 
                       AND (
                           ABS(COALESCE(s1.heading, 0) - COALESCE(s2.heading, 0)) <= 15
                           OR ABS(COALESCE(s1.heading, 0) - COALESCE(s2.heading, 0)) >= 345
                       ))
                  )
            ) as is_duplicate
        FROM public.stations s1
        WHERE s1.status != 'deleted'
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
