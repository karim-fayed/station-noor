-- حل سريع لمشكلة عدم ظهور المستخدمين
-- طبق هذا في لوحة تحكم Supabase > SQL Editor

-- 1. إنشاء view بسيط لحالة المستخدمين
DROP VIEW IF EXISTS user_status_view;

CREATE VIEW user_status_view AS
SELECT 
    au.id,
    au.email,
    au.name,
    au.role,
    au.created_at,
    au.is_deleted,
    'active' as status,
    NULL::timestamp with time zone as last_activity,
    NULL::text as last_ip,
    NULL::text as last_user_agent,
    NULL::timestamp with time zone as last_sign_in_at
FROM admin_users au
WHERE au.is_deleted = false;

-- 2. منح الصلاحيات
GRANT SELECT ON user_status_view TO authenticated;
GRANT SELECT ON user_status_view TO anon;

-- 3. التأكد من وجود جدول admin_users وأنه يحتوي على بيانات
SELECT 'admin_users table check:' as info, count(*) as total_users, 
       count(*) FILTER (WHERE is_deleted = false) as active_users
FROM admin_users;

-- 4. اختبار الـ view
SELECT 'user_status_view test:' as info, count(*) as users_in_view
FROM user_status_view;

-- 5. إنشاء جدول أرقام الاعتماد إذا لم يكن موجوداً
CREATE TABLE IF NOT EXISTS supervisor_approval_codes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    supervisor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    authorized_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    description TEXT,
    max_uses INTEGER DEFAULT 1,
    used_count INTEGER DEFAULT 0,
    expires_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 6. إنشاء فهارس للجدول
CREATE INDEX IF NOT EXISTS idx_approval_codes_code ON supervisor_approval_codes(code);
CREATE INDEX IF NOT EXISTS idx_approval_codes_supervisor_id ON supervisor_approval_codes(supervisor_id);
CREATE INDEX IF NOT EXISTS idx_approval_codes_active ON supervisor_approval_codes(is_active);
CREATE INDEX IF NOT EXISTS idx_approval_codes_authorized_user_id ON supervisor_approval_codes(authorized_user_id);

-- 7. منح الصلاحيات للجدول
GRANT ALL ON supervisor_approval_codes TO authenticated;
GRANT SELECT ON supervisor_approval_codes TO anon;

-- 8. إنشاء جدول الأنشطة إذا لم يكن موجوداً
CREATE TABLE IF NOT EXISTS user_activities (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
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
    approved_by UUID REFERENCES auth.users(id),
    status TEXT DEFAULT 'COMPLETED' CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED')),
    session_id TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 9. منح الصلاحيات لجدول الأنشطة
GRANT ALL ON user_activities TO authenticated;
GRANT SELECT ON user_activities TO anon;

-- 10. إنشاء جدول الجلسات إذا لم يكن موجوداً
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_token TEXT NOT NULL,
    ip_address INET,
    user_agent TEXT,
    is_active BOOLEAN DEFAULT true,
    last_activity TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    ended_at TIMESTAMP WITH TIME ZONE
);

-- 11. منح الصلاحيات لجدول الجلسات
GRANT ALL ON user_sessions TO authenticated;
GRANT SELECT ON user_sessions TO anon;

-- 12. عرض عينة من البيانات
SELECT id, email, name, role, status, created_at
FROM user_status_view
LIMIT 5;

-- 13. التحقق من الجداول الجديدة
SELECT 'supervisor_approval_codes' as table_name, count(*) as records FROM supervisor_approval_codes
UNION ALL
SELECT 'user_activities' as table_name, count(*) as records FROM user_activities
UNION ALL
SELECT 'user_sessions' as table_name, count(*) as records FROM user_sessions;
