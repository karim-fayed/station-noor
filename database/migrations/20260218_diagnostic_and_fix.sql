-- ====================================================================
-- GEOM SYNC & RECOVERY SCRIPT (2026-02-18)
-- ====================================================================
-- 1. Enable PostGIS
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. Add geom column if missing
ALTER TABLE public.stations ADD COLUMN IF NOT EXISTS geom geometry(Point, 4326);

-- 3. FORCE UPDATE all rows to ensure geom is populated
-- This will also trigger any automatic calculation triggers for headings
UPDATE public.stations 
SET geom = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
WHERE latitude IS NOT NULL AND longitude IS NOT NULL;

-- 4. Ensure Heading is not NULL for old stations (fallback to 0)
UPDATE public.stations SET heading = 0 WHERE heading IS NULL;

-- 5. Create GIST index for spatial performance
CREATE INDEX IF NOT EXISTS idx_stations_geom ON public.stations USING GIST (geom);

-- 6. Create the counting RPC (with improved circular diff logic)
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
        WHERE s1.status != 'deleted'
    )
    SELECT COUNT(*) INTO v_total_duplicates
    FROM station_pairs
    WHERE is_duplicate = true;

    RETURN v_total_duplicates;
END;
$$;

-- 7. Diagnostics
SELECT 
    COUNT(*) as total_stations,
    COUNT(*) FILTER (WHERE geom IS NULL) as null_geom_count,
    public.get_duplicate_stations_count() as real_duplicate_count
FROM public.stations 
WHERE status != 'deleted';
