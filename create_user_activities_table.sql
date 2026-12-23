-- إنشاء جدول أنشطة المستخدمين
-- نفذ هذا الكود في Supabase SQL Editor

-- إنشاء جدول user_activities إذا لم يكن موجوداً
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

-- إنشاء فهارس لتحسين الأداء
CREATE INDEX IF NOT EXISTS idx_user_activities_user_id ON user_activities(user_id);
CREATE INDEX IF NOT EXISTS idx_user_activities_action_type ON user_activities(action_type);
CREATE INDEX IF NOT EXISTS idx_user_activities_created_at ON user_activities(created_at);
CREATE INDEX IF NOT EXISTS idx_user_activities_target_type ON user_activities(target_type);

-- تمكين Row Level Security
ALTER TABLE user_activities ENABLE ROW LEVEL SECURITY;

-- إنشاء سياسة للقراءة (المشرفين والمالكين فقط)
CREATE POLICY "Allow admins to read activities" ON user_activities
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM admin_users 
      WHERE admin_users.id = auth.uid() 
      AND admin_users.role IN ('admin', 'owner')
      AND admin_users.is_deleted = false
    )
  );

-- إنشاء سياسة للكتابة (جميع المستخدمين المصرح لهم)
CREATE POLICY "Allow authenticated users to insert activities" ON user_activities
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
  );

-- إنشاء سياسة للتحديث (المشرفين والمالكين فقط)
CREATE POLICY "Allow admins to update activities" ON user_activities
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM admin_users 
      WHERE admin_users.id = auth.uid() 
      AND admin_users.role IN ('admin', 'owner')
      AND admin_users.is_deleted = false
    )
  );

-- منح الصلاحيات
GRANT SELECT, INSERT ON user_activities TO authenticated;
GRANT UPDATE, DELETE ON user_activities TO service_role;
