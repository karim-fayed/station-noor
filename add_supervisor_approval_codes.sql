-- إضافة أرقام اعتماد تجريبية لجدول supervisor_approval_codes
-- نفذ هذا في Supabase SQL Editor

-- التحقق من وجود الجدول أولاً
DO $$
BEGIN
    -- إذا لم يكن الجدول موجوداً، أنشئه
    IF NOT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'supervisor_approval_codes') THEN
        CREATE TABLE supervisor_approval_codes (
            id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
            code TEXT UNIQUE NOT NULL,
            description TEXT,
            supervisor_id UUID REFERENCES auth.users(id),
            authorized_user_id UUID REFERENCES auth.users(id),
            max_uses INTEGER DEFAULT 10,
            usage_count INTEGER DEFAULT 0,
            is_active BOOLEAN DEFAULT true,
            expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '30 days'),
            created_by UUID REFERENCES auth.users(id),
            last_used_by UUID REFERENCES auth.users(id),
            last_used_at TIMESTAMP WITH TIME ZONE,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        
        -- تمكين Row Level Security
        ALTER TABLE supervisor_approval_codes ENABLE ROW LEVEL SECURITY;
        
        -- منح صلاحيات أساسية
        GRANT ALL ON supervisor_approval_codes TO authenticated;
        GRANT ALL ON supervisor_approval_codes TO anon;
    END IF;
END
$$;

-- إدراج أرقام اعتماد تجريبية (8 أحرف - مزيج أرقام وحروف)
INSERT INTO supervisor_approval_codes (code, description, max_uses, is_active, expires_at) VALUES 
('ABC12345', 'رقم اعتماد مزيج أرقام وحروف', 10, true, NOW() + INTERVAL '30 days'),
('XYZ98765', 'رقم اعتماد للمشرفين', 20, true, NOW() + INTERVAL '30 days'),
('DEL2024A', 'رقم اعتماد للحذف', 15, true, NOW() + INTERVAL '30 days'),
('IX46SXOC', 'رقم اعتماد عشوائي', 10, true, NOW() + INTERVAL '30 days'),
('QW12ER34', 'رقم اعتماد للاختبار', 5, true, NOW() + INTERVAL '30 days'),
('AS56DF78', 'رقم اعتماد مؤقت', 8, true, NOW() + INTERVAL '30 days'),
('ZX90CV12', 'رقم اعتماد إضافي', 12, true, NOW() + INTERVAL '30 days'),
('12345678', 'رقم اعتماد أرقام فقط', 10, true, NOW() + INTERVAL '30 days')
ON CONFLICT (code) DO NOTHING;

-- عرض الأرقام المضافة
SELECT code, description, max_uses, usage_count, is_active, expires_at 
FROM supervisor_approval_codes 
WHERE code IN ('ABC12345', 'XYZ98765', 'DEL2024A', 'IX46SXOC', 'QW12ER34', 'AS56DF78', 'ZX90CV12', '12345678')
ORDER BY created_at DESC;
