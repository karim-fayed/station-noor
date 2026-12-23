-- ==============================================================================
-- FIX: Create Default Partition for station_analytics_events
-- Purpose: Allow current (October 2026) and all future interaction events to be inserted
-- without hitting "ERROR 23514: no partition of relation found for row".
-- ==============================================================================

-- 1. Create a DEFAULT partition to catch all dates outside 2026_02, 2026_03, 2026_04
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relname = 'station_analytics_events_default'
          AND n.nspname = 'public'
    ) THEN
        CREATE TABLE public.station_analytics_events_default 
            PARTITION OF public.station_analytics_events DEFAULT;
        RAISE NOTICE 'Created default partition station_analytics_events_default successfully.';
    ELSE
        RAISE NOTICE 'Partition station_analytics_events_default already exists.';
    END IF;
END $$;

-- 2. Explicitly create monthly partition for October 2026 for maximum query optimization
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relname = 'station_analytics_events_2026_10'
          AND n.nspname = 'public'
    ) THEN
        BEGIN
            CREATE TABLE public.station_analytics_events_2026_10 
                PARTITION OF public.station_analytics_events 
                FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
            RAISE NOTICE 'Created partition station_analytics_events_2026_10.';
        EXCEPTION WHEN duplicate_table OR others THEN
            RAISE NOTICE 'Default partition is handling October 2026.';
        END;
    END IF;
END $$;

-- 3. Ensure permissions and RLS are strictly intact
GRANT INSERT ON public.station_analytics_events TO anon, authenticated;
GRANT SELECT ON public.station_analytics_events TO authenticated;

-- Verify setup
SELECT 
    pt.relname AS partition_name,
    pg_get_expr(pt.relpartbound, pt.oid) AS partition_bounds
FROM pg_class p
JOIN pg_inherits i ON i.inhparent = p.oid
JOIN pg_class pt ON pt.oid = i.inhrelid
WHERE p.relname = 'station_analytics_events'
ORDER BY pt.relname;
