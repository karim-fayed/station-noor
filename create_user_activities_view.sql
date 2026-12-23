-- إنشاء view لعرض الأنشطة مع معلومات المستخدم
-- هذا الـ view يجمع بيانات الأنشطة مع معلومات المستخدمين

-- حذف الـ view إذا كان موجوداً مع CASCADE لحذف التبعيات
DROP VIEW IF EXISTS user_activities_view CASCADE;
DROP VIEW IF EXISTS user_status_view CASCADE;

-- إنشاء الـ view الجديد
CREATE VIEW user_activities_view AS
SELECT
    ua.*,
    au.email as user_email,
    au.name as user_name,
    au.role as user_role,
    approver.email as approved_by_email,
    approver.name as approved_by_name
FROM user_activities ua
LEFT JOIN admin_users au ON ua.user_id = au.id
LEFT JOIN admin_users approver ON ua.approved_by = approver.id;

-- منح الصلاحيات للـ view
GRANT SELECT ON user_activities_view TO authenticated;
GRANT SELECT ON user_activities_view TO anon;

-- إنشاء view لعرض حالة المستخدمين أيضاً
CREATE OR REPLACE VIEW user_status_view AS
SELECT 
    au.*,
    auth_users.last_sign_in_at,
    auth_users.email_confirmed_at,
    CASE 
        WHEN us.last_activity IS NOT NULL AND us.last_activity > NOW() - INTERVAL '30 minutes' THEN 'online'
        WHEN auth_users.last_sign_in_at IS NOT NULL AND auth_users.last_sign_in_at > NOW() - INTERVAL '7 days' THEN 'active'
        WHEN auth_users.last_sign_in_at IS NOT NULL THEN 'inactive'
        ELSE 'never_logged_in'
    END as status,
    us.last_activity,
    us.ip_address as last_ip,
    us.user_agent as last_user_agent
FROM admin_users au
LEFT JOIN auth.users auth_users ON au.id = auth_users.id
LEFT JOIN user_sessions us ON au.id = us.user_id AND us.is_active = true
WHERE au.is_deleted IS NOT TRUE;

-- منح الصلاحيات للـ view الثاني
GRANT SELECT ON user_status_view TO authenticated;
GRANT SELECT ON user_status_view TO anon;

-- إضافة تعليقات توضيحية
COMMENT ON VIEW user_activities_view IS 'عرض شامل لأنشطة المستخدمين مع معلومات المستخدم والموافق';
COMMENT ON VIEW user_status_view IS 'عرض حالة المستخدمين مع آخر نشاط وحالة الاتصال';
