-- 20260208_fix_admin_and_feedback.sql
-- Fix for Feedback Page and User Management System

-- 1. Ensure admin_users table is correct
CREATE TABLE IF NOT EXISTS public.admin_users (
    id UUID REFERENCES auth.users(id) PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT,
    role TEXT DEFAULT 'admin' CHECK (role IN ('admin', 'owner')),
    is_deleted BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create user_sessions table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.user_sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    session_token TEXT,
    ip_address TEXT,
    user_agent TEXT,
    is_active BOOLEAN DEFAULT true,
    last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ended_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON public.user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_active ON public.user_sessions(is_active);

-- 3. Fix Feedback Table RLS
-- Ensure table exists (it should, but just in case)
CREATE TABLE IF NOT EXISTS public.feedback (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    customer_name TEXT,
    quality_rating INTEGER,
    app_rating INTEGER,
    suggestion TEXT,
    status TEXT DEFAULT 'new',
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    user_agent TEXT,
    environment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on feedback
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Allow admins to view all feedback" ON public.feedback;
DROP POLICY IF EXISTS "Allow public to insert feedback" ON public.feedback;

-- Select policy: Owners and Admins can see all feedback
CREATE POLICY "Allow admins to view all feedback"
ON public.feedback FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM admin_users
        WHERE admin_users.id = auth.uid()
        AND admin_users.role IN ('admin', 'owner')
        AND admin_users.is_deleted = false
    )
);

-- Insert policy: Anyone can submit feedback
CREATE POLICY "Allow public to insert feedback"
ON public.feedback FOR INSERT
WITH CHECK (true);

-- 4. Create/Fix User Status View
DROP VIEW IF EXISTS public.user_status_view;
CREATE OR REPLACE VIEW public.user_status_view AS
SELECT 
    au.id,
    au.email,
    au.name,
    au.role,
    au.is_deleted,
    au.created_at,
    auth_users.last_sign_in_at,
    auth_users.email_confirmed_at,
    CASE 
        WHEN us.last_activity > NOW() - INTERVAL '5 minutes' THEN 'online'
        WHEN auth_users.last_sign_in_at > NOW() - INTERVAL '7 days' THEN 'active'
        WHEN auth_users.last_sign_in_at IS NOT NULL THEN 'inactive'
        ELSE 'never_logged_in'
    END as status,
    us.last_activity,
    us.ip_address as last_ip,
    us.user_agent as last_user_agent
FROM admin_users au
LEFT JOIN auth.users auth_users ON au.id = auth_users.id
LEFT JOIN (
    -- Get the most recent active session per user
    SELECT DISTINCT ON (user_id) *
    FROM user_sessions
    WHERE is_active = true
    ORDER BY user_id, last_activity DESC
) us ON au.id = us.user_id
WHERE au.is_deleted = false;

-- 5. Create Update User Session RPC
CREATE OR REPLACE FUNCTION public.update_user_session(
    p_user_id UUID,
    p_session_token TEXT DEFAULT NULL,
    p_ip_address TEXT DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL
) RETURNS VOID AS $$
BEGIN
    -- Update existing active session if possible, or insert new one
    UPDATE public.user_sessions
    SET last_activity = NOW(),
        ip_address = COALESCE(p_ip_address, ip_address),
        user_agent = COALESCE(p_user_agent, user_agent)
    WHERE user_id = p_user_id AND is_active = true;

    IF NOT FOUND THEN
        INSERT INTO public.user_sessions (user_id, session_token, ip_address, user_agent)
        VALUES (p_user_id, p_session_token, p_ip_address, p_user_agent);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT SELECT ON public.user_status_view TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_user_session TO authenticated;
GRANT ALL ON public.user_sessions TO authenticated;
GRANT ALL ON public.admin_users TO authenticated;
GRANT SELECT ON public.admin_users TO anon; -- Needed for initial role check if not sessioned? Usually not.
