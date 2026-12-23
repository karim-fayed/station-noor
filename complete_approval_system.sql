-- إنشاء نظام رقم الاعتماد الكامل
-- طبق هذا في لوحة تحكم Supabase > SQL Editor

-- 1. إنشاء جدول أرقام الاعتماد مع جميع الحقول المطلوبة
CREATE TABLE IF NOT EXISTS supervisor_approval_codes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    supervisor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    authorized_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    description TEXT,
    max_uses INTEGER DEFAULT 1 CHECK (max_uses > 0),
    used_count INTEGER DEFAULT 0 CHECK (used_count >= 0),
    expires_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    
    CONSTRAINT check_used_count_not_exceed_max CHECK (used_count <= max_uses)
);

-- 2. إنشاء فهارس للأداء
CREATE INDEX IF NOT EXISTS idx_approval_codes_code ON supervisor_approval_codes(code);
CREATE INDEX IF NOT EXISTS idx_approval_codes_supervisor_id ON supervisor_approval_codes(supervisor_id);
CREATE INDEX IF NOT EXISTS idx_approval_codes_active ON supervisor_approval_codes(is_active);
CREATE INDEX IF NOT EXISTS idx_approval_codes_authorized_user_id ON supervisor_approval_codes(authorized_user_id);
CREATE INDEX IF NOT EXISTS idx_approval_codes_expires_at ON supervisor_approval_codes(expires_at);

-- 3. إنشاء جدول الأنشطة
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

-- 4. إنشاء فهارس لجدول الأنشطة
CREATE INDEX IF NOT EXISTS idx_user_activities_user_id ON user_activities(user_id);
CREATE INDEX IF NOT EXISTS idx_user_activities_action_type ON user_activities(action_type);
CREATE INDEX IF NOT EXISTS idx_user_activities_created_at ON user_activities(created_at);
CREATE INDEX IF NOT EXISTS idx_user_activities_approval_code ON user_activities(approval_code);

-- 5. إنشاء جدول الجلسات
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

-- 6. إنشاء فهارس لجدول الجلسات
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_is_active ON user_sessions(is_active);
CREATE INDEX IF NOT EXISTS idx_user_sessions_last_activity ON user_sessions(last_activity);

-- 7. إنشاء دالة التحقق من صحة رقم الاعتماد
CREATE OR REPLACE FUNCTION validate_approval_code(
    p_code TEXT,
    p_supervisor_id UUID,
    p_user_id UUID DEFAULT NULL
) RETURNS BOOLEAN AS $$
DECLARE
    approval_record RECORD;
    current_user_role TEXT;
BEGIN
    -- جلب معلومات رقم الاعتماد
    SELECT * INTO approval_record
    FROM supervisor_approval_codes
    WHERE code = p_code
    AND supervisor_id = p_supervisor_id
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > NOW())
    AND used_count < max_uses;
    
    -- التحقق من وجود الرقم
    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;
    
    -- إذا كان هناك مستخدم محدد للتحقق منه
    IF p_user_id IS NOT NULL THEN
        -- جلب دور المستخدم الحالي
        SELECT role INTO current_user_role
        FROM admin_users
        WHERE id = p_user_id;
        
        -- إذا كان المستخدم مالك أو مشرف، يمكنه استخدام أي رقم
        IF current_user_role IN ('owner', 'admin') THEN
            RETURN TRUE;
        END IF;
        
        -- إذا كان هناك مستخدم مخول محدد، التحقق منه
        IF approval_record.authorized_user_id IS NOT NULL THEN
            IF approval_record.authorized_user_id != p_user_id THEN
                RETURN FALSE;
            END IF;
        END IF;
    END IF;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. إنشاء دالة استخدام رقم الاعتماد
CREATE OR REPLACE FUNCTION use_approval_code(
    p_code TEXT,
    p_supervisor_id UUID,
    p_user_id UUID DEFAULT NULL
) RETURNS BOOLEAN AS $$
DECLARE
    approval_record RECORD;
BEGIN
    -- التحقق من صحة الرقم أولاً
    IF NOT validate_approval_code(p_code, p_supervisor_id, p_user_id) THEN
        RETURN FALSE;
    END IF;
    
    -- تحديث عداد الاستخدام
    UPDATE supervisor_approval_codes
    SET used_count = used_count + 1,
        updated_at = NOW()
    WHERE code = p_code
    AND supervisor_id = p_supervisor_id;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. تفعيل Row Level Security
ALTER TABLE supervisor_approval_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;

-- 10. إنشاء سياسات الأمان لجدول أرقام الاعتماد
DROP POLICY IF EXISTS "Allow owners and admins to view approval codes" ON supervisor_approval_codes;
DROP POLICY IF EXISTS "Allow owners to create approval codes" ON supervisor_approval_codes;
DROP POLICY IF EXISTS "Allow owners to update approval codes" ON supervisor_approval_codes;
DROP POLICY IF EXISTS "Allow owners to delete approval codes" ON supervisor_approval_codes;

CREATE POLICY "Allow owners and admins to view approval codes" ON supervisor_approval_codes
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND admin_users.role IN ('owner', 'admin')
            AND admin_users.is_deleted = false
        )
    );

CREATE POLICY "Allow owners to create approval codes" ON supervisor_approval_codes
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND admin_users.role = 'owner'
            AND admin_users.is_deleted = false
        )
    );

CREATE POLICY "Allow owners to update approval codes" ON supervisor_approval_codes
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND admin_users.role = 'owner'
            AND admin_users.is_deleted = false
        )
    );

CREATE POLICY "Allow owners to delete approval codes" ON supervisor_approval_codes
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND admin_users.role = 'owner'
            AND admin_users.is_deleted = false
        )
    );

-- 11. إنشاء سياسات الأمان لجدول الأنشطة
DROP POLICY IF EXISTS "Allow admins to view all activities" ON user_activities;
DROP POLICY IF EXISTS "Allow users to view own activities" ON user_activities;
DROP POLICY IF EXISTS "Allow admins to insert activities" ON user_activities;

CREATE POLICY "Allow admins to view all activities" ON user_activities
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND admin_users.role IN ('owner', 'admin')
            AND admin_users.is_deleted = false
        )
    );

CREATE POLICY "Allow users to view own activities" ON user_activities
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Allow admins to insert activities" ON user_activities
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND admin_users.is_deleted = false
        )
    );

-- 12. منح الصلاحيات
GRANT ALL ON supervisor_approval_codes TO authenticated;
GRANT ALL ON user_activities TO authenticated;
GRANT ALL ON user_sessions TO authenticated;

-- 13. إنشاء view لعرض الأنشطة مع معلومات المستخدم
DROP VIEW IF EXISTS user_activities_view CASCADE;

CREATE OR REPLACE VIEW user_activities_view AS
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

-- 14. إنشاء view لعرض حالة المستخدمين
DROP VIEW IF EXISTS user_status_view CASCADE;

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

-- 15. التحقق النهائي
SELECT 'Tables created successfully!' as status;
SELECT table_name, table_type
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('supervisor_approval_codes', 'user_activities', 'user_sessions');

SELECT 'Functions created successfully!' as status;
SELECT routine_name, routine_type
FROM information_schema.routines
WHERE routine_schema = 'public'
AND routine_name IN ('validate_approval_code', 'use_approval_code');

SELECT 'Views created successfully!' as status;
SELECT table_name as view_name, table_type
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('user_activities_view', 'user_status_view');

-- 14. إدراج رقم اعتماد تجريبي (اختياري)
-- INSERT INTO supervisor_approval_codes (code, supervisor_id, created_by, description)
-- SELECT 'TEST1234', id, id, 'رقم اعتماد تجريبي'
-- FROM admin_users 
-- WHERE role = 'owner' 
-- LIMIT 1;
