-- ====================================================================
-- SECURE CITY MANAGEMENT RPC (2026-02-18)
-- ====================================================================
-- Purpose: Provide a robust alternative to Edge Functions for city management
-- bypassing CORS issues while maintaining strict admin/owner checks.

CREATE OR REPLACE FUNCTION public.insert_city(
    p_name_ar TEXT,
    p_name_en TEXT,
    p_latitude NUMERIC,
    p_longitude NUMERIC,
    p_zoom INTEGER DEFAULT 10
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role TEXT;
    v_new_city jsonb;
BEGIN
    -- 1. Get current user ID
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Login required.';
    END IF;

    -- 2. Check Permissions (Only Admin or Owner)
    SELECT role INTO v_user_role
    FROM public.admin_users
    WHERE id = v_user_id;

    IF v_user_role IS NULL OR (v_user_role != 'admin' AND v_user_role != 'owner') THEN
        RAISE EXCEPTION 'Forbidden: Only admins or owners can add cities.';
    END IF;

    -- 3. Insert the city
    INSERT INTO public.cities (
        name_ar,
        name_en,
        latitude,
        longitude,
        zoom,
        created_at,
        updated_at
    ) VALUES (
        p_name_ar,
        p_name_en,
        p_latitude,
        p_longitude,
        p_zoom,
        NOW(),
        NOW()
    )
    RETURNING to_jsonb(cities.*) INTO v_new_city;

    RETURN v_new_city;
END;
$$;

-- Grant execution to authenticated users
GRANT EXECUTE ON FUNCTION public.insert_city(TEXT, TEXT, NUMERIC, NUMERIC, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.insert_city(TEXT, TEXT, NUMERIC, NUMERIC, INTEGER) TO service_role;

COMMENT ON FUNCTION public.insert_city IS 'Securely adds a new city/region to the database. Requires Admin or Owner role.';
