-- إنشاء الجداول الأساسية فقط
-- نفذ هذا في Supabase SQL Editor

-- إنشاء جدول approval_codes
CREATE TABLE IF NOT EXISTS approval_codes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  description TEXT,
  authorized_user_id TEXT DEFAULT 'all',
  max_uses INTEGER DEFAULT 10,
  usage_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '30 days'),
  created_by UUID,
  last_used_by UUID,
  last_used_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- إنشاء جدول user_activities
CREATE TABLE IF NOT EXISTS user_activities (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID,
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
  approved_by UUID,
  session_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- إدراج أرقام اعتماد تجريبية (8 أحرف - أرقام وحروف)
INSERT INTO approval_codes (code, description, max_uses, is_active) VALUES
('12345678', 'رقم اعتماد تجريبي - أرقام فقط', 10, true),
('ABC12345', 'رقم اعتماد مزيج أرقام وحروف', 10, true),
('XYZ98765', 'رقم اعتماد للمشرفين', 20, true),
('DEL2024A', 'رقم اعتماد للحذف', 15, true),
('IX46SXOC', 'رقم اعتماد عشوائي', 10, true),
('QW12ER34', 'رقم اعتماد للاختبار', 5, true)
ON CONFLICT (code) DO NOTHING;

-- منح صلاحيات أساسية
GRANT ALL ON approval_codes TO authenticated;
GRANT ALL ON user_activities TO authenticated;
GRANT ALL ON approval_codes TO anon;
GRANT ALL ON user_activities TO anon;
