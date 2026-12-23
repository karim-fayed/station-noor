-- ============================================
-- Analytics Events Table Setup
-- Phase 1: Database Infrastructure
-- ============================================
-- 
-- Purpose: Track user interactions with gas stations
-- Events: search, click, view, call
-- 
-- Created: 2026-02-17
-- ============================================

-- Step 1: Create the analytics events table
-- ============================================
CREATE TABLE IF NOT EXISTS public.station_analytics_events (
    -- Primary key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Event classification
    event_type TEXT NOT NULL CHECK (event_type IN ('search', 'click', 'view', 'call')),
    
    -- Station reference (optional for search events)
    station_id UUID REFERENCES public.stations(id) ON DELETE SET NULL,
    station_name TEXT,
    city TEXT,
    
    -- User identification (anonymous tracking)
    user_id UUID, -- Optional: Only for logged-in users
    session_id TEXT NOT NULL, -- Required: Anonymous session tracking
    
    -- Metadata
    ip_address INET, -- Optional: For analytics purposes
    user_agent TEXT, -- Browser/device information
    
    -- Search-specific data
    search_query TEXT, -- The search term used (for search events)
    
    -- Timestamp
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Step 2: Create indexes for performance
-- ============================================
-- Index for filtering by event type (most common query)
CREATE INDEX IF NOT EXISTS idx_analytics_event_type 
ON public.station_analytics_events(event_type);

-- Index for filtering by station (for per-station analytics)
CREATE INDEX IF NOT EXISTS idx_analytics_station_id 
ON public.station_analytics_events(station_id) 
WHERE station_id IS NOT NULL;

-- Index for filtering by city (for city-level analytics)
CREATE INDEX IF NOT EXISTS idx_analytics_city 
ON public.station_analytics_events(city) 
WHERE city IS NOT NULL;

-- Index for time-based queries (trends, date ranges)
CREATE INDEX IF NOT EXISTS idx_analytics_created_at 
ON public.station_analytics_events(created_at DESC);

-- Index for session-based analytics
CREATE INDEX IF NOT EXISTS idx_analytics_session_id 
ON public.station_analytics_events(session_id);

-- Composite index for common query patterns (event_type + time)
CREATE INDEX IF NOT EXISTS idx_analytics_event_time 
ON public.station_analytics_events(event_type, created_at DESC);

-- Composite index for station analytics (station + event + time)
CREATE INDEX IF NOT EXISTS idx_analytics_station_event_time 
ON public.station_analytics_events(station_id, event_type, created_at DESC)
WHERE station_id IS NOT NULL;

-- Step 3: Enable Row Level Security (RLS)
-- ============================================
ALTER TABLE public.station_analytics_events ENABLE ROW LEVEL SECURITY;

-- Step 4: Create RLS Policies
-- ============================================

-- Policy 1: Allow PUBLIC (anonymous) users to INSERT analytics events
-- This is critical for tracking public user behavior
DROP POLICY IF EXISTS "Allow public insert analytics" ON public.station_analytics_events;
CREATE POLICY "Allow public insert analytics"
ON public.station_analytics_events
FOR INSERT
TO public
WITH CHECK (true);

-- Policy 2: Allow AUTHENTICATED (admin) users to READ analytics events
-- Only logged-in admins can view the analytics data
DROP POLICY IF EXISTS "Allow admins to read analytics" ON public.station_analytics_events;
CREATE POLICY "Allow admins to read analytics"
ON public.station_analytics_events
FOR SELECT
TO authenticated
USING (true);

-- Policy 3: Prevent public users from reading analytics
-- Ensure anonymous users cannot query the analytics data
DROP POLICY IF EXISTS "Deny public read analytics" ON public.station_analytics_events;
CREATE POLICY "Deny public read analytics"
ON public.station_analytics_events
FOR SELECT
TO public
USING (false);

-- Policy 4: Only admins can update/delete (for data cleanup)
DROP POLICY IF EXISTS "Allow admins to manage analytics" ON public.station_analytics_events;
CREATE POLICY "Allow admins to manage analytics"
ON public.station_analytics_events
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- Step 5: Add helpful comments
-- ============================================
COMMENT ON TABLE public.station_analytics_events IS 
'Tracks user interactions with gas stations for analytics dashboard. Contains search queries, station clicks, detail views, and call events.';

COMMENT ON COLUMN public.station_analytics_events.event_type IS 
'Type of event: search (search query), click (station card click), view (detail page view), call (phone number click)';

COMMENT ON COLUMN public.station_analytics_events.session_id IS 
'Anonymous session identifier for tracking user behavior without PII';

COMMENT ON COLUMN public.station_analytics_events.search_query IS 
'Search term entered by user (only populated for search events)';

-- Step 6: Verification queries (commented out - run manually to verify)
-- ============================================
-- Check table structure:
-- SELECT column_name, data_type, is_nullable 
-- FROM information_schema.columns 
-- WHERE table_name = 'station_analytics_events' 
-- ORDER BY ordinal_position;

-- Check indexes:
-- SELECT indexname, indexdef 
-- FROM pg_indexes 
-- WHERE tablename = 'station_analytics_events';

-- Check RLS policies:
-- SELECT policyname, permissive, roles, cmd, qual 
-- FROM pg_policies 
-- WHERE tablename = 'station_analytics_events';

-- Test insert (as anonymous user):
-- INSERT INTO public.station_analytics_events (event_type, session_id, search_query)
-- VALUES ('search', 'test-session-' || gen_random_uuid()::text, 'محطة الرياض');

-- Test count (as admin):
-- SELECT COUNT(*) FROM public.station_analytics_events;

-- ============================================
-- End of Phase 1 Setup
-- ============================================
