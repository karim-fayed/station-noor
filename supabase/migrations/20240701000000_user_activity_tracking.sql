-- إنشاء جدول تتبع أنشطة المستخدمين
-- هذا الجدول يسجل جميع العمليات التي يقوم بها المستخدمون في النظام

-- إنشاء جدول أنشطة المستخدمين
CREATE TABLE IF NOT EXISTS user_activities (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    action_type TEXT NOT NULL CHECK (action_type IN (
        'CREATE_USER', 'UPDATE_USER', 'DELETE_USER', 'RESET_PASSWORD',
        'CREATE_STATION', 'UPDATE_STATION', 'DELETE_STATION',
        'CREATE_REGION', 'UPDATE_REGION', 'DELETE_REGION',
        'LOGIN', 'LOGOUT', 'CHANGE_ROLE', 'APPROVE_ACTION'
    )),
    target_type TEXT CHECK (target_type IN ('USER', 'STATION', 'REGION', 'SYSTEM')),
    target_id UUID, -- معرف الكائن المستهدف (مستخدم، محطة، منطقة)
    target_name TEXT, -- اسم الكائن المستهدف للعرض
    description TEXT NOT NULL, -- وصف العملية
    old_data JSONB, -- البيانات القديمة قبل التعديل
    new_data JSONB, -- البيانات الجديدة بعد التعديل
    ip_address INET, -- عنوان IP للمستخدم
    user_agent TEXT, -- معلومات المتصفح
    approval_code TEXT, -- رقم الاعتماد إذا كان مطلوباً
    approved_by UUID REFERENCES auth.users(id), -- من وافق على العملية
    approved_at TIMESTAMP WITH TIME ZONE, -- وقت الموافقة
    status TEXT DEFAULT 'COMPLETED' CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED')),
    error_message TEXT, -- رسالة الخطأ إذا فشلت العملية
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    session_id TEXT -- معرف الجلسة
);

-- إنشاء فهارس لتحسين الأداء
CREATE INDEX IF NOT EXISTS idx_user_activities_user_id ON user_activities(user_id);
CREATE INDEX IF NOT EXISTS idx_user_activities_action_type ON user_activities(action_type);
CREATE INDEX IF NOT EXISTS idx_user_activities_target_type ON user_activities(target_type);
CREATE INDEX IF NOT EXISTS idx_user_activities_target_id ON user_activities(target_id);
CREATE INDEX IF NOT EXISTS idx_user_activities_created_at ON user_activities(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_activities_status ON user_activities(status);
CREATE INDEX IF NOT EXISTS idx_user_activities_approved_by ON user_activities(approved_by);

-- إنشاء جدول أرقام الاعتماد للمشرفين
CREATE TABLE IF NOT EXISTS supervisor_approval_codes (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    code TEXT NOT NULL UNIQUE, -- رقم الاعتماد
    supervisor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, -- من أنشأ الرقم
    description TEXT, -- وصف الغرض من الرقم
    max_uses INTEGER DEFAULT 1, -- عدد مرات الاستخدام المسموحة
    used_count INTEGER DEFAULT 0, -- عدد مرات الاستخدام الفعلية
    expires_at TIMESTAMP WITH TIME ZONE, -- تاريخ انتهاء الصلاحية
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- فهارس لجدول أرقام الاعتماد
CREATE INDEX IF NOT EXISTS idx_approval_codes_code ON supervisor_approval_codes(code);
CREATE INDEX IF NOT EXISTS idx_approval_codes_supervisor_id ON supervisor_approval_codes(supervisor_id);
CREATE INDEX IF NOT EXISTS idx_approval_codes_active ON supervisor_approval_codes(is_active);
CREATE INDEX IF NOT EXISTS idx_approval_codes_expires_at ON supervisor_approval_codes(expires_at);

-- إنشاء جدول جلسات المستخدمين لتتبع الحالة الحقيقية
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_token TEXT NOT NULL,
    ip_address INET,
    user_agent TEXT,
    is_active BOOLEAN DEFAULT true,
    last_activity TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    ended_at TIMESTAMP WITH TIME ZONE
);

-- فهارس لجدول الجلسات
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_user_sessions_active ON user_sessions(is_active);
CREATE INDEX IF NOT EXISTS idx_user_sessions_last_activity ON user_sessions(last_activity DESC);

-- تمكين سياسات أمان الصفوف
ALTER TABLE user_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE supervisor_approval_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;

-- سياسات أمان لجدول الأنشطة
-- السماح للمشرفين والمالكين بقراءة جميع الأنشطة
CREATE POLICY "Allow admins to view all activities"
    ON user_activities FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND (admin_users.role = 'admin' OR admin_users.role = 'owner')
        )
    );

-- السماح للمستخدمين بقراءة أنشطتهم الخاصة
CREATE POLICY "Allow users to view own activities"
    ON user_activities FOR SELECT
    USING (user_id = auth.uid());

-- السماح للنظام بإدراج الأنشطة
CREATE POLICY "Allow system to insert activities"
    ON user_activities FOR INSERT
    WITH CHECK (true);

-- سياسات أمان لجدول أرقام الاعتماد
-- السماح للمالكين فقط بإدارة أرقام الاعتماد
CREATE POLICY "Allow owners to manage approval codes"
    ON supervisor_approval_codes
    USING (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND admin_users.role = 'owner'
        )
    );

-- سياسات أمان لجدول الجلسات
-- السماح للمشرفين بقراءة جميع الجلسات
CREATE POLICY "Allow admins to view all sessions"
    ON user_sessions FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND (admin_users.role = 'admin' OR admin_users.role = 'owner')
        )
    );

-- السماح للمستخدمين بقراءة جلساتهم الخاصة
CREATE POLICY "Allow users to view own sessions"
    ON user_sessions FOR SELECT
    USING (user_id = auth.uid());

-- السماح للنظام بإدارة الجلسات
CREATE POLICY "Allow system to manage sessions"
    ON user_sessions FOR ALL
    USING (true);

-- دالة لتسجيل النشاط
CREATE OR REPLACE FUNCTION log_user_activity(
    p_user_id UUID,
    p_action_type TEXT,
    p_target_type TEXT DEFAULT NULL,
    p_target_id UUID DEFAULT NULL,
    p_target_name TEXT DEFAULT NULL,
    p_description TEXT DEFAULT '',
    p_old_data JSONB DEFAULT NULL,
    p_new_data JSONB DEFAULT NULL,
    p_ip_address INET DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL,
    p_approval_code TEXT DEFAULT NULL,
    p_session_id TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    activity_id UUID;
BEGIN
    INSERT INTO user_activities (
        user_id, action_type, target_type, target_id, target_name,
        description, old_data, new_data, ip_address, user_agent,
        approval_code, session_id
    ) VALUES (
        p_user_id, p_action_type, p_target_type, p_target_id, p_target_name,
        p_description, p_old_data, p_new_data, p_ip_address, p_user_agent,
        p_approval_code, p_session_id
    ) RETURNING id INTO activity_id;
    
    RETURN activity_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- دالة للتحقق من صحة رقم الاعتماد
CREATE OR REPLACE FUNCTION validate_approval_code(
    p_code TEXT,
    p_supervisor_id UUID
) RETURNS BOOLEAN AS $$
DECLARE
    code_record RECORD;
BEGIN
    SELECT * INTO code_record
    FROM supervisor_approval_codes
    WHERE code = p_code
    AND supervisor_id = p_supervisor_id
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > NOW())
    AND used_count < max_uses;
    
    IF FOUND THEN
        -- تحديث عدد مرات الاستخدام
        UPDATE supervisor_approval_codes
        SET used_count = used_count + 1,
            updated_at = NOW()
        WHERE id = code_record.id;
        
        RETURN true;
    ELSE
        RETURN false;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- دالة لتحديث حالة الجلسة
CREATE OR REPLACE FUNCTION update_user_session(
    p_user_id UUID,
    p_session_token TEXT,
    p_ip_address INET DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    session_id UUID;
BEGIN
    -- إنهاء الجلسات القديمة للمستخدم
    UPDATE user_sessions
    SET is_active = false,
        ended_at = NOW()
    WHERE user_id = p_user_id
    AND is_active = true;
    
    -- إنشاء جلسة جديدة
    INSERT INTO user_sessions (
        user_id, session_token, ip_address, user_agent
    ) VALUES (
        p_user_id, p_session_token, p_ip_address, p_user_agent
    ) RETURNING id INTO session_id;
    
    RETURN session_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- إضافة تعليقات توضيحية
COMMENT ON TABLE user_activities IS 'جدول تتبع جميع أنشطة المستخدمين في النظام';
COMMENT ON TABLE supervisor_approval_codes IS 'جدول أرقام الاعتماد للمشرفين لتأكيد العمليات الحساسة';
COMMENT ON TABLE user_sessions IS 'جدول تتبع جلسات المستخدمين لمعرفة الحالة الحقيقية';

-- إنشاء view لعرض الأنشطة مع معلومات المستخدم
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

-- إنشاء view لعرض حالة المستخدمين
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
