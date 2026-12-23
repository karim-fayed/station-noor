-- حل طارئ لإظهار المستخدمين فقط
-- طبق هذا في لوحة تحكم Supabase > SQL Editor

-- 1. التأكد من وجود جدول admin_users
SELECT 'Checking admin_users table...' as status;

-- 2. عرض المستخدمين الموجودين
SELECT 
    'Current users in admin_users:' as info,
    count(*) as total,
    count(*) FILTER (WHERE is_deleted = false) as active
FROM admin_users;

-- 3. إنشاء view بسيط جداً
DROP VIEW IF EXISTS user_status_view;

CREATE VIEW user_status_view AS
SELECT 
    id,
    email,
    name,
    role,
    created_at,
    is_deleted,
    'active' as status,
    NULL::timestamp with time zone as last_activity,
    NULL::text as last_ip,
    NULL::text as last_user_agent,
    NULL::timestamp with time zone as last_sign_in_at
FROM admin_users
WHERE is_deleted = false;

-- 4. منح الصلاحيات
GRANT SELECT ON user_status_view TO authenticated;
GRANT SELECT ON user_status_view TO anon;

-- 5. اختبار الـ view
SELECT 'Testing view...' as status;
SELECT * FROM user_status_view LIMIT 3;

-- 6. إنشاء جدول أرقام الاعتماد بسيط (للمستقبل)
CREATE TABLE IF NOT EXISTS supervisor_approval_codes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    supervisor_id UUID NOT NULL,
    created_by UUID NOT NULL,
    authorized_user_id UUID,
    description TEXT,
    max_uses INTEGER DEFAULT 1,
    used_count INTEGER DEFAULT 0,
    expires_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. منح الصلاحيات للجدول الجديد
GRANT ALL ON supervisor_approval_codes TO authenticated;

-- 8. إنشاء جدول الأنشطة بسيط
CREATE TABLE IF NOT EXISTS user_activities (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    action_type TEXT NOT NULL,
    target_type TEXT,
    target_id UUID,
    target_name TEXT,
    description TEXT NOT NULL,
    old_data JSONB,
    new_data JSONB,
    ip_address INET,
    user_agent TEXT,
    approval_code TEXT,
    approved_by UUID,
    status TEXT DEFAULT 'COMPLETED',
    session_id TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 9. منح الصلاحيات
GRANT ALL ON user_activities TO authenticated;

-- 10. إنشاء جدول الجلسات بسيط
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    session_token TEXT NOT NULL,
    ip_address INET,
    user_agent TEXT,
    is_active BOOLEAN DEFAULT true,
    last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ended_at TIMESTAMP WITH TIME ZONE
);

-- 11. منح الصلاحيات
GRANT ALL ON user_sessions TO authenticated;

-- 12. التحقق النهائي
SELECT 'Final check - Tables created:' as status;
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('admin_users', 'supervisor_approval_codes', 'user_activities', 'user_sessions');

SELECT 'Final check - View created:' as status;
SELECT table_name 
FROM information_schema.views 
WHERE table_schema = 'public' 
AND table_name = 'user_status_view';

-- 13. عرض البيانات النهائية
SELECT 'Users from view:' as info, count(*) as count FROM user_status_view;
SELECT id, email, name, role, status FROM user_status_view LIMIT 5;
