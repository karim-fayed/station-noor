-- إنشاء نظام رقم الاعتماد والأنشطة

-- إنشاء جدول أرقام الاعتماد
CREATE TABLE IF NOT EXISTS approval_codes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  description TEXT,
  authorized_user_id TEXT DEFAULT 'all', -- 'all' يعني متاح لجميع المستخدمين
  max_uses INTEGER DEFAULT 1,
  usage_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  expires_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  last_used_by UUID REFERENCES auth.users(id),
  last_used_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- إنشاء جدول أنشطة المستخدمين
CREATE TABLE IF NOT EXISTS user_activities (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  target_name TEXT,
  description TEXT,
  old_data JSONB,
  new_data JSONB,
  ip_address TEXT,
  user_agent TEXT,
  approval_code TEXT,
  approved_by UUID REFERENCES auth.users(id),
  session_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- تمكين Row Level Security
ALTER TABLE approval_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_activities ENABLE ROW LEVEL SECURITY;

-- سياسات approval_codes
CREATE POLICY "Allow authenticated users to read approval codes" ON approval_codes
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Allow admins to manage approval codes" ON approval_codes
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.id = auth.uid()
      AND admin_users.role IN ('admin', 'owner')
      AND admin_users.is_deleted = false
    )
  );

-- سياسات user_activities
CREATE POLICY "Allow admins to read activities" ON user_activities
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.id = auth.uid()
      AND admin_users.role IN ('admin', 'owner')
      AND admin_users.is_deleted = false
    )
  );

CREATE POLICY "Allow authenticated users to insert activities" ON user_activities
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Allow admins to update activities" ON user_activities
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.id = auth.uid()
      AND admin_users.role IN ('admin', 'owner')
      AND admin_users.is_deleted = false
    )
  );

-- إدراج رقم اعتماد تجريبي
INSERT INTO approval_codes (
  code,
  description,
  authorized_user_id,
  max_uses,
  usage_count,
  is_active,
  expires_at
) VALUES (
  'DELETE123',
  'رقم اعتماد تجريبي لحذف المحطات',
  'all',
  10,
  0,
  true,
  NOW() + INTERVAL '30 days'
) ON CONFLICT (code) DO NOTHING;

-- دالة التحقق من صحة رقم الاعتماد
CREATE OR REPLACE FUNCTION validate_approval_code(
  p_code TEXT,
  p_user_id UUID,
  p_action_type TEXT
) RETURNS BOOLEAN AS $$
DECLARE
  approval_record RECORD;
BEGIN
  -- البحث عن رقم الاعتماد
  SELECT * INTO approval_record
  FROM approval_codes
  WHERE code = p_code
    AND is_active = true
    AND expires_at > NOW()
    AND (authorized_user_id IS NULL OR authorized_user_id = p_user_id OR authorized_user_id = 'all');

  -- إذا لم يتم العثور على الرقم
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  -- التحقق من عدد الاستخدامات
  IF approval_record.usage_count >= approval_record.max_uses THEN
    RETURN FALSE;
  END IF;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- دالة استخدام رقم الاعتماد
CREATE OR REPLACE FUNCTION use_approval_code(
  p_code TEXT,
  p_user_id UUID,
  p_action_type TEXT,
  p_target_id TEXT DEFAULT NULL
) RETURNS BOOLEAN AS $$
DECLARE
  approval_record RECORD;
BEGIN
  -- البحث عن رقم الاعتماد والتحقق من صحته
  SELECT * INTO approval_record
  FROM approval_codes
  WHERE code = p_code
    AND is_active = true
    AND expires_at > NOW()
    AND (authorized_user_id IS NULL OR authorized_user_id = p_user_id OR authorized_user_id = 'all')
    AND usage_count < max_uses;

  -- إذا لم يتم العثور على الرقم أو انتهت صلاحيته
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  -- تحديث عدد الاستخدامات
  UPDATE approval_codes
  SET 
    usage_count = usage_count + 1,
    last_used_at = NOW(),
    last_used_by = p_user_id
  WHERE id = approval_record.id;

  -- تسجيل الاستخدام في سجل الأنشطة
  INSERT INTO user_activities (
    user_id,
    action_type,
    target_type,
    target_id,
    description,
    approval_code,
    created_at
  ) VALUES (
    p_user_id,
    p_action_type,
    'APPROVAL_CODE',
    p_target_id,
    'استخدام رقم اعتماد: ' || p_code,
    p_code,
    NOW()
  );

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- دالة تسجيل النشاط
CREATE OR REPLACE FUNCTION log_user_activity(
  p_user_id UUID,
  p_action_type TEXT,
  p_target_type TEXT DEFAULT NULL,
  p_target_id TEXT DEFAULT NULL,
  p_target_name TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_approval_code TEXT DEFAULT NULL,
  p_approved_by UUID DEFAULT NULL,
  p_ip_address TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
  activity_id UUID;
BEGIN
  INSERT INTO user_activities (
    user_id,
    action_type,
    target_type,
    target_id,
    target_name,
    description,
    approval_code,
    approved_by,
    ip_address,
    user_agent,
    created_at
  ) VALUES (
    p_user_id,
    p_action_type,
    p_target_type,
    p_target_id,
    p_target_name,
    p_description,
    p_approval_code,
    p_approved_by,
    p_ip_address,
    p_user_agent,
    NOW()
  ) RETURNING id INTO activity_id;

  RETURN activity_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- منح الصلاحيات للمستخدمين المصرح لهم
GRANT EXECUTE ON FUNCTION validate_approval_code(TEXT, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION use_approval_code(TEXT, UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION log_user_activity(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT, TEXT) TO authenticated;

-- إنشاء فهارس لتحسين الأداء
CREATE INDEX IF NOT EXISTS idx_approval_codes_code ON approval_codes(code);
CREATE INDEX IF NOT EXISTS idx_approval_codes_active ON approval_codes(is_active, expires_at);
CREATE INDEX IF NOT EXISTS idx_user_activities_user_id ON user_activities(user_id);
CREATE INDEX IF NOT EXISTS idx_user_activities_action_type ON user_activities(action_type);
CREATE INDEX IF NOT EXISTS idx_user_activities_created_at ON user_activities(created_at);
