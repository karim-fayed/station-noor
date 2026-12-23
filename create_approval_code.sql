-- إنشاء نظام رقم الاعتماد والأنشطة
-- نفذ هذا الكود كاملاً في Supabase SQL Editor

-- 1. إنشاء جدول approval_codes
CREATE TABLE IF NOT EXISTS approval_codes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  description TEXT,
  authorized_user_id TEXT DEFAULT 'all',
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

-- 2. إنشاء جدول user_activities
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

-- 3. إنشاء فهارس
CREATE INDEX IF NOT EXISTS idx_approval_codes_code ON approval_codes(code);
CREATE INDEX IF NOT EXISTS idx_approval_codes_active ON approval_codes(is_active);
CREATE INDEX IF NOT EXISTS idx_user_activities_user_id ON user_activities(user_id);
CREATE INDEX IF NOT EXISTS idx_user_activities_action_type ON user_activities(action_type);
CREATE INDEX IF NOT EXISTS idx_user_activities_created_at ON user_activities(created_at);

-- 4. تمكين Row Level Security
ALTER TABLE approval_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_activities ENABLE ROW LEVEL SECURITY;

-- 5. سياسات approval_codes
DROP POLICY IF EXISTS "Allow authenticated users to read approval codes" ON approval_codes;
CREATE POLICY "Allow authenticated users to read approval codes" ON approval_codes
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Allow admins to manage approval codes" ON approval_codes;
CREATE POLICY "Allow admins to manage approval codes" ON approval_codes
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.id = auth.uid()
      AND admin_users.role IN ('admin', 'owner')
      AND admin_users.is_deleted = false
    )
  );

-- 6. سياسات user_activities
DROP POLICY IF EXISTS "Allow admins to read activities" ON user_activities;
CREATE POLICY "Allow admins to read activities" ON user_activities
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.id = auth.uid()
      AND admin_users.role IN ('admin', 'owner')
      AND admin_users.is_deleted = false
    )
  );

DROP POLICY IF EXISTS "Allow authenticated users to insert activities" ON user_activities;
CREATE POLICY "Allow authenticated users to insert activities" ON user_activities
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Allow admins to update activities" ON user_activities;
CREATE POLICY "Allow admins to update activities" ON user_activities
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.id = auth.uid()
      AND admin_users.role IN ('admin', 'owner')
      AND admin_users.is_deleted = false
    )
  );

-- 7. منح الصلاحيات
GRANT SELECT, UPDATE ON approval_codes TO authenticated;
GRANT ALL ON approval_codes TO service_role;
GRANT SELECT, INSERT ON user_activities TO authenticated;
GRANT ALL ON user_activities TO service_role;

-- 8. إدراج رقم اعتماد تجريبي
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
