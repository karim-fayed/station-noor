-- ====================================================================
-- Migration: Add Default Partition & Permissions for station_analytics_events
-- Date: 2026-10-28
-- Description:
-- 1. Adds DEFAULT partition so inserts for any future date/month never fail
--    with "no partition of relation station_analytics_events found for row (SQLSTATE 23514)".
-- 2. Ensures proper RLS policy and grants for anon/authenticated insert.
-- ====================================================================

DO $$
BEGIN
    -- 1. Create DEFAULT partition if it doesn't already exist
    IF NOT EXISTS (
        SELECT 1 FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relname = 'station_analytics_events_default'
    ) THEN
        CREATE TABLE public.station_analytics_events_default 
            PARTITION OF public.station_analytics_events DEFAULT;
        RAISE NOTICE 'Partition station_analytics_events_default created.';
    END IF;

    -- 2. Grant table permissions
    GRANT ALL ON public.station_analytics_events TO anon, authenticated, service_role;
    GRANT ALL ON public.station_analytics_events_default TO anon, authenticated, service_role;

    -- 3. Ensure RLS is enabled and allows inserts
    ALTER TABLE public.station_analytics_events ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Allow public insert analytics" ON public.station_analytics_events;
    CREATE POLICY "Allow public insert analytics"
        ON public.station_analytics_events
        FOR INSERT
        TO anon, authenticated, public
        WITH CHECK (true);

    RAISE NOTICE 'Analytics permissions and RLS policy updated successfully.';
END $$;
