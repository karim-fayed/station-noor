-- إنشاء جدول supervisor_approval_codes بشكل مبسط
-- نفذ هذا في Supabase SQL Editor

-- إنشاء الجدول
CREATE TABLE IF NOT EXISTS supervisor_approval_codes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  description TEXT,
  supervisor_id UUID,
  authorized_user_id UUID,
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

-- إدراج أرقام اعتماد تجريبية
INSERT INTO supervisor_approval_codes (code, description, max_uses, is_active) VALUES 
('ABC12345', 'رقم اعتماد مزيج أرقام وحروف', 10, true),
('XYZ98765', 'رقم اعتماد للمشرفين', 20, true),
('DEL2024A', 'رقم اعتماد للحذف', 15, true),
('IX46SXOC', 'رقم اعتماد عشوائي', 10, true),
('QW12ER34', 'رقم اعتماد للاختبار', 5, true),
('AS56DF78', 'رقم اعتماد مؤقت', 8, true),
('ZX90CV12', 'رقم اعتماد إضافي', 12, true),
('12345678', 'رقم اعتماد أرقام فقط', 10, true)
ON CONFLICT (code) DO NOTHING;

-- منح صلاحيات
GRANT ALL ON supervisor_approval_codes TO authenticated;
GRANT ALL ON supervisor_approval_codes TO anon;

-- عرض النتائج
SELECT code, description, max_uses, usage_count, is_active 
FROM supervisor_approval_codes 
ORDER BY created_at DESC;
