-- إنشاء جدول رسائل التواصل
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT DEFAULT 'new' CHECK (status IN ('new', 'read', 'replied', 'archived')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- تفعيل Row Level Security
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- السماح للعامة بإرسال الرسائل (نموذج التواصل العام)
CREATE POLICY "allow_public_insert" ON public.contact_messages
  FOR INSERT WITH CHECK (true);

-- السماح للمسؤولين بقراءة وتحديث وحذف الرسائل
CREATE POLICY "allow_admin_all" ON public.contact_messages
  FOR ALL USING (auth.role() = 'authenticated');
