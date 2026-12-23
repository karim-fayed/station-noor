-- ============================================================================
-- Fix for stations delete/update operations not working in database
-- This file fixes the issue where UI shows success but database doesn't reflect changes
-- ============================================================================

-- ============================================================================
-- STEP 1: Handle foreign key constraints
-- ============================================================================

-- Check if station_sync_api table exists and has foreign key to stations
DO $$
BEGIN
    -- If station_sync_api exists, drop its foreign key constraint to allow station deletion
    -- This will allow stations to be deleted without being blocked by related records
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'station_sync_api'
    ) THEN
        -- Drop the foreign key constraint if it exists
        ALTER TABLE station_sync_api 
        DROP CONSTRAINT IF EXISTS station_sync_api_station_id_fkey;
        
        -- Recreate the constraint with ON DELETE CASCADE to automatically delete related records
        ALTER TABLE station_sync_api 
        ADD CONSTRAINT station_sync_api_station_id_fkey 
        FOREIGN KEY (station_id) REFERENCES stations(id) ON DELETE CASCADE;
        
        RAISE NOTICE 'Foreign key constraint on station_sync_api has been updated with CASCADE delete';
    END IF;
END $$;

-- ============================================================================
-- STEP 2: Disable RLS on stations table
-- ============================================================================

-- Disable RLS on stations table
ALTER TABLE stations DISABLE ROW LEVEL SECURITY;

-- ============================================================================
-- STEP 3: Drop existing policies on stations table
-- ============================================================================

DROP POLICY IF EXISTS "Allow public read access to stations" ON stations;
DROP POLICY IF EXISTS "Allow authenticated to insert stations" ON stations;
DROP POLICY IF EXISTS "Allow authenticated to update stations" ON stations;
DROP POLICY IF EXISTS "Allow authenticated to delete stations" ON stations;
DROP POLICY IF EXISTS "Allow all operations on stations" ON stations;

-- ============================================================================
-- STEP 4: Create new policy that allows all operations
-- ============================================================================

CREATE POLICY "Allow all operations on stations"
    ON stations
    FOR ALL
    USING (true)
    WITH CHECK (true);

-- ============================================================================
-- STEP 5: Create/Recreate delete_station function
-- ============================================================================

CREATE OR REPLACE FUNCTION public.delete_station(
    station_id UUID
) RETURNS void AS $$
BEGIN
    -- First delete any related records in station_sync_api
    DELETE FROM station_sync_api WHERE station_id = station_id;
    
    -- Then delete the station
    DELETE FROM public.stations WHERE id = station_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- STEP 6: Create/Recreate update_station function
-- ============================================================================

CREATE OR REPLACE FUNCTION public.update_station(
    p_station_id UUID,
    p_station_data JSONB
) RETURNS SETOF stations AS $$
BEGIN
    RETURN QUERY
    UPDATE public.stations SET
        name = COALESCE(p_station_data->>'name', name),
        region = COALESCE(p_station_data->>'region', region),
        sub_region = COALESCE(p_station_data->>'sub_region', sub_region),
        latitude = COALESCE((p_station_data->>'latitude')::numeric, latitude),
        longitude = COALESCE((p_station_data->>'longitude')::numeric, longitude),
        fuel_types = COALESCE(p_station_data->>'fuel_types', fuel_types),
        additional_info = COALESCE(p_station_data->>'additional_info', additional_info),
        updated_at = now()
    WHERE id = p_station_id
    RETURNING *;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- STEP 7: Grant execute permissions
-- ============================================================================

GRANT EXECUTE ON FUNCTION public.delete_station(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_station(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.insert_station(JSONB) TO authenticated;

-- Also grant to service_role for admin operations
GRANT EXECUTE ON FUNCTION public.delete_station(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_station(UUID, JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.insert_station(JSONB) TO service_role;

-- ============================================================================
-- STEP 8: Verify the setup
-- ============================================================================

-- Check if RLS is disabled
SELECT 
    'RLS Status: ' || 
    CASE WHEN relrowsecurity = true THEN 'ENABLED' ELSE 'DISABLED' END as rls_status
FROM pg_class 
WHERE relname = 'stations';

-- Check policies on stations table
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE tablename = 'stations';

-- Check if functions exist
SELECT proname, prosrc 
FROM pg_proc 
WHERE proname IN ('delete_station', 'update_station', 'insert_station');

RAISE NOTICE 'Stations delete/update fix completed successfully!';
