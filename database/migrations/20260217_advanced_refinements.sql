-- ====================================================================
-- SECURITY & SCALABILITY REFINEMENT (2026-02-17)
-- ====================================================================
-- 1. Security: Set search_path for all RPCs and Triggers
-- 2. Scalability: Table Partitioning for Analytics
-- 3. Logic: Multi-level Duplicate Detection (50m/25° and 120m/15°)
-- ====================================================================

-- 🛡️ 1. SECURITY HARDENING: SET SEARCH_PATH
-- ====================================================================

-- Station Mutations
ALTER FUNCTION public.insert_station(jsonb) SET search_path = public;
ALTER FUNCTION public.update_station(uuid, jsonb) SET search_path = public;
ALTER FUNCTION public.delete_station(uuid) SET search_path = public;

-- Analytics & Sessions
ALTER FUNCTION public.log_user_activity(uuid, text, text, text, text, text, text, uuid, text, text) SET search_path = public;
ALTER FUNCTION public.update_user_session(uuid, text, text, text) SET search_path = public;
ALTER FUNCTION public.update_user_session(uuid, text) SET search_path = public;

-- Neuro Fractal RPCs
ALTER FUNCTION public.get_latest_neuro_state(uuid) SET search_path = public;
ALTER FUNCTION public.cleanup_old_neuro_data() SET search_path = public;
ALTER FUNCTION public.get_user_neuro_metrics(uuid, integer) SET search_path = public;

-- Utility & Validation
ALTER FUNCTION public.update_timestamp() SET search_path = public;
ALTER FUNCTION public.update_updated_at_column() SET search_path = public;
ALTER FUNCTION public.cleanup_old_fcm_tokens() SET search_path = public;
ALTER FUNCTION public.validate_approval_code(text, uuid, text) SET search_path = public;
ALTER FUNCTION public.validate_approval_code(text, uuid, uuid) SET search_path = public;
ALTER FUNCTION public.update_station_region() SET search_path = public;
ALTER FUNCTION public.get_station_changes(timestamptz, timestamptz) SET search_path = public;
ALTER FUNCTION public.validate_test_station_location() SET search_path = public;
ALTER FUNCTION public.validate_station_location() SET search_path = public;

-- 🚀 2. SCALABILITY: ANALYTICS TABLE PARTITIONING
-- ====================================================================

DO $$ 
BEGIN
    -- Only run if the table is not already partitioned
    IF EXISTS (
        SELECT 1 FROM pg_tables 
        WHERE tablename = 'station_analytics_events' 
        AND schemaname = 'public'
    ) AND NOT EXISTS (
        SELECT 1 FROM pg_partitioned_table 
        WHERE partrelid = 'public.station_analytics_events'::regclass
    ) THEN
        -- 1. Rename existing table and indexes
        ALTER TABLE public.station_analytics_events RENAME TO station_analytics_events_old;
        ALTER INDEX IF EXISTS idx_analytics_event_type RENAME TO idx_analytics_event_type_old;
        ALTER INDEX IF EXISTS idx_analytics_created_at RENAME TO idx_analytics_created_at_old;
        ALTER INDEX IF EXISTS idx_analytics_station_id RENAME TO idx_analytics_station_id_old;
        ALTER INDEX IF EXISTS idx_analytics_city RENAME TO idx_analytics_city_old;
        ALTER INDEX IF EXISTS idx_analytics_session_id RENAME TO idx_analytics_session_id_old;
        ALTER INDEX IF EXISTS idx_analytics_event_time RENAME TO idx_analytics_event_time_old;
        ALTER INDEX IF EXISTS idx_analytics_station_event_time RENAME TO idx_analytics_station_event_time_old;

        -- 2. Create partitioned table
        CREATE TABLE public.station_analytics_events (
            id UUID DEFAULT gen_random_uuid(),
            event_type TEXT NOT NULL,
            station_id UUID,
            station_name TEXT,
            city TEXT,
            user_id UUID,
            session_id TEXT NOT NULL,
            ip_address INET,
            user_agent TEXT,
            search_query TEXT,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
        ) PARTITION BY RANGE (created_at);

        -- 3. Create initial partitions (Feb, Mar, Apr 2026)
        CREATE TABLE public.station_analytics_events_2026_02 
            PARTITION OF public.station_analytics_events 
            FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');

        CREATE TABLE public.station_analytics_events_2026_03 
            PARTITION OF public.station_analytics_events 
            FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');

        CREATE TABLE public.station_analytics_events_2026_04 
            PARTITION OF public.station_analytics_events 
            FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');

        -- 4. Re-add constraints and indices
        ALTER TABLE public.station_analytics_events ADD PRIMARY KEY (id, created_at);
        CREATE INDEX idx_analytics_event_type ON public.station_analytics_events(event_type);
        CREATE INDEX idx_analytics_created_at ON public.station_analytics_events(created_at DESC);
        CREATE INDEX idx_analytics_station_id ON public.station_analytics_events(station_id) WHERE station_id IS NOT NULL;
        CREATE INDEX idx_analytics_city ON public.station_analytics_events(city) WHERE city IS NOT NULL;
        CREATE INDEX idx_analytics_session_id ON public.station_analytics_events(session_id);
        
        -- 5. Restore data
        INSERT INTO public.station_analytics_events (id, event_type, station_id, station_name, city, user_id, session_id, ip_address, user_agent, search_query, created_at)
        SELECT id, event_type, station_id, station_name, city, user_id, session_id, ip_address, user_agent, search_query, created_at
        FROM public.station_analytics_events_old;

        -- 6. Re-enable RLS and add Policies
        ALTER TABLE public.station_analytics_events ENABLE ROW LEVEL SECURITY;

        CREATE POLICY "Allow public insert analytics"
        ON public.station_analytics_events FOR INSERT TO public WITH CHECK (true);

        CREATE POLICY "Allow admins to read analytics"
        ON public.station_analytics_events FOR SELECT TO authenticated USING (true);

        CREATE POLICY "Deny public read analytics"
        ON public.station_analytics_events FOR SELECT TO public USING (false);

        CREATE POLICY "Allow admins to manage analytics"
        ON public.station_analytics_events FOR ALL TO authenticated USING (true) WITH CHECK (true);
        
        RAISE NOTICE 'Table station_analytics_events partitioned successfully.';
    END IF;
END $$;

-- 🧠 3. REFINED DUPLICATE DETECTION LOGIC
-- ====================================================================

CREATE OR REPLACE FUNCTION public.validate_station_proximity_and_direction()
 RETURNS trigger
 LANGUAGE plpgsql
AS $$
DECLARE
    nearby_record RECORD;
    shortest_angle_diff NUMERIC;
    calc_heading NUMERIC;
    nearest_city_record RECORD;
    dist_m NUMERIC;
BEGIN
    -- Security Rule
    SET search_path = public;

    -- 1. Sync Geometry Column
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.geom := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326);
    END IF;

    -- Safety Rules: Ignore rows with NULL coordinates or 'deleted' status
    IF NEW.latitude IS NULL OR NEW.longitude IS NULL OR NEW.status = 'deleted' THEN
        RETURN NEW;
    END IF;

    -- 2. Automatic Heading Selection (Azimuth from City as fallback)
    -- As there is no road data, city azimuth provides a consistent radial heuristic.
    IF NEW.heading IS NULL THEN
        SELECT geom INTO nearest_city_record
        FROM public.cities
        WHERE geom IS NOT NULL
        ORDER BY NEW.geom <-> geom
        LIMIT 1;

        IF nearest_city_record.geom IS NOT NULL THEN
            NEW.heading := DEGREES(ST_Azimuth(nearest_city_record.geom, NEW.geom));
        ELSE
            NEW.heading := 0; 
        END IF;
    END IF;

    calc_heading := NEW.heading;

    -- 3. Refined Proximity Check (Multi-Level)
    FOR nearby_record IN 
        SELECT id, COALESCE(heading, 0) as heading, geom
        FROM public.stations
        WHERE id != NEW.id 
          AND status != 'deleted'
          AND geom IS NOT NULL
          AND ST_DWithin(NEW.geom::geography, geom::geography, 120)
    LOOP
        dist_m := ST_Distance(NEW.geom::geography, nearby_record.geom::geography);

        -- Calculate circular angle difference (0–180 range)
        shortest_angle_diff := ABS(calc_heading - nearby_record.heading);
        IF shortest_angle_diff > 180 THEN
            shortest_angle_diff := 360 - shortest_angle_diff;
        END IF;

        -- REFINED RULES:
        -- Level 1: CRITICAL (Block) -> Dist < 50m AND Angle < 25°
        IF dist_m < 50 AND shortest_angle_diff < 25 THEN
            RAISE EXCEPTION 'STATION_DUPLICATE_CRITICAL: Station is too close (%m) and faces the same direction (%°).', 
                ROUND(dist_m, 1), ROUND(shortest_angle_diff, 1);
        END IF;

        -- Level 2: WARNING (Block) -> 50-120m AND Angle < 15°
        IF dist_m >= 50 AND dist_m <= 120 AND shortest_angle_diff < 15 THEN
            RAISE EXCEPTION 'STATION_DUPLICATE_WARNING: Potential duplicate within warning range (%m) and narrow angle (%°).', 
                ROUND(dist_m, 1), ROUND(shortest_angle_diff, 1);
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$ SET search_path = public;
