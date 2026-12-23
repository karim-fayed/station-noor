-- دوال نظام رقم الاعتماد
-- نفذ هذا الكود في Supabase SQL Editor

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
    AND (authorized_user_id IS NULL OR authorized_user_id = p_user_id);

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
    AND (authorized_user_id IS NULL OR authorized_user_id = p_user_id)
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

-- منح الصلاحيات
GRANT EXECUTE ON FUNCTION validate_approval_code(TEXT, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION use_approval_code(TEXT, UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION log_user_activity(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT, TEXT) TO authenticated;
