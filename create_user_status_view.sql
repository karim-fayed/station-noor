-- إنشاء view بسيط لحالة المستخدمين
-- يجب تطبيق هذا في لوحة تحكم Supabase > SQL Editor

-- حذف الـ view إذا كان موجوداً
DROP VIEW IF EXISTS user_status_view;

-- إنشاء view بسيط بدون joins معقدة
CREATE VIEW user_status_view AS
SELECT 
    au.*,
    'active' as status,
    NULL::timestamp with time zone as last_activity,
    NULL::text as last_ip,
    NULL::text as last_user_agent,
    NULL::timestamp with time zone as last_sign_in_at
FROM admin_users au
WHERE au.is_deleted = false;

-- منح الصلاحيات للـ view
GRANT SELECT ON user_status_view TO authenticated;
GRANT SELECT ON user_status_view TO anon;

-- التحقق من عمل الـ view
SELECT * FROM user_status_view LIMIT 5;
