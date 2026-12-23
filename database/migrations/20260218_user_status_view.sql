-- ====================================================================
-- USER STATUS VIEW (2026-02-18)
-- ====================================================================

CREATE OR REPLACE VIEW public.user_status_view AS
WITH latest_sessions AS (
    SELECT DISTINCT ON (user_id)
        user_id,
        last_activity,
        ip_address,
        user_agent,
        is_active
    FROM public.user_sessions
    ORDER BY user_id, last_activity DESC
)
SELECT 
    u.id,
    u.email,
    u.name,
    u.role,
    u.created_at,
    u.is_deleted,
    s.last_activity,
    s.ip_address as last_ip,
    s.user_agent as last_user_agent,
    CASE 
        WHEN u.is_deleted = true THEN 'inactive'
        WHEN s.last_activity IS NULL THEN 'never_logged_in'
        WHEN s.is_active = true AND s.last_activity > (now() - interval '15 minutes') THEN 'online'
        WHEN s.last_activity > (now() - interval '24 hours') THEN 'active'
        ELSE 'inactive'
    END as status
FROM public.admin_users u
LEFT JOIN latest_sessions s ON u.id = s.user_id
WHERE u.is_deleted = false;

-- Grant access to authenticated users
GRANT SELECT ON public.user_status_view TO authenticated;
