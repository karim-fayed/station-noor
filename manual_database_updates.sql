-- تحديثات قاعدة البيانات اليدوية
-- يجب تطبيق هذه التحديثات في لوحة تحكم Supabase

-- 1. إضافة حقل المستخدم المخول لجدول أرقام الاعتماد
ALTER TABLE supervisor_approval_codes 
ADD COLUMN IF NOT EXISTS authorized_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- 2. إضافة تعليق للحقل الجديد
COMMENT ON COLUMN supervisor_approval_codes.authorized_user_id IS 'المستخدم المخول لاستخدام رقم الاعتماد (إذا كان null فيمكن لأي مشرف/مالك استخدامه)';

-- 3. إضافة فهرس للحقل الجديد
CREATE INDEX IF NOT EXISTS idx_approval_codes_authorized_user_id ON supervisor_approval_codes(authorized_user_id);

-- 4. تحديث دالة التحقق من صحة رقم الاعتماد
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

-- 5. تحديث دالة استخدام رقم الاعتماد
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

-- 6. تفعيل Row Level Security إذا لم يكن مفعلاً
ALTER TABLE supervisor_approval_codes ENABLE ROW LEVEL SECURITY;

-- 7. إنشاء سياسات الأمان
-- حذف السياسات الموجودة أولاً (إذا كانت موجودة)
DROP POLICY IF EXISTS "Allow owners and admins to view approval codes" ON supervisor_approval_codes;
DROP POLICY IF EXISTS "Allow owners to create approval codes" ON supervisor_approval_codes;
DROP POLICY IF EXISTS "Allow owners to update approval codes" ON supervisor_approval_codes;
DROP POLICY IF EXISTS "Allow owners to delete approval codes" ON supervisor_approval_codes;

-- سياسة للقراءة - المالك والمشرفين يمكنهم رؤية جميع الأرقام
CREATE POLICY "Allow owners and admins to view approval codes" ON supervisor_approval_codes
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND admin_users.role IN ('owner', 'admin')
            AND admin_users.is_deleted = false
        )
    );

-- سياسة للإدراج - المالك فقط يمكنه إنشاء أرقام اعتماد
CREATE POLICY "Allow owners to create approval codes" ON supervisor_approval_codes
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND admin_users.role = 'owner'
            AND admin_users.is_deleted = false
        )
    );

-- سياسة للتحديث - المالك فقط يمكنه تحديث أرقام الاعتماد
CREATE POLICY "Allow owners to update approval codes" ON supervisor_approval_codes
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND admin_users.role = 'owner'
            AND admin_users.is_deleted = false
        )
    );

-- سياسة للحذف - المالك فقط يمكنه حذف أرقام الاعتماد
CREATE POLICY "Allow owners to delete approval codes" ON supervisor_approval_codes
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND admin_users.role = 'owner'
            AND admin_users.is_deleted = false
        )
    );

-- 8. إنشاء view لعرض حالة المستخدمين (إذا لم يكن موجوداً)
CREATE OR REPLACE VIEW user_status_view AS
SELECT 
    au.*,
    auth_users.last_sign_in_at,
    auth_users.email_confirmed_at,
    CASE 
        WHEN us.last_activity > NOW() - INTERVAL '30 minutes' THEN 'online'
        WHEN auth_users.last_sign_in_at > NOW() - INTERVAL '7 days' THEN 'active'
        WHEN auth_users.last_sign_in_at IS NOT NULL THEN 'inactive'
        ELSE 'never_logged_in'
    END as status,
    us.last_activity,
    us.ip_address as last_ip,
    us.user_agent as last_user_agent
FROM admin_users au
LEFT JOIN auth.users auth_users ON au.id = auth_users.id
LEFT JOIN user_sessions us ON au.id = us.user_id AND us.is_active = true
WHERE au.is_deleted = false;

-- 9. منح الصلاحيات للـ view
GRANT SELECT ON user_status_view TO authenticated;

-- تم الانتهاء من التحديثات
