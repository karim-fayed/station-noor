-- إضافة عمود الصلاحيات المخصصة لجدول المشرفين
-- يتيح هذا العمود للمالك تخصيص صلاحيات معينة لكل مشرف (مدير)
-- مثل إمكانية الوصول إلى: الإشعارات، المستخدمين، الداتا، النظام والبيانات، والرسائل

-- 1. إضافة العمود إذا لم يكن موجوداً
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'admin_users' AND column_name = 'permissions'
    ) THEN
        -- نستخدم JSONB لتخزين مصفوفة الصلاحيات لسهولة الاستعلام والتحديث
        ALTER TABLE admin_users ADD COLUMN permissions JSONB DEFAULT '[]'::jsonb;
        
        -- إضافة تعليق توضيحي للعمود
        COMMENT ON COLUMN admin_users.permissions IS 'مصفوفة تخزن الصلاحيات المخصصة للمشرف. مثل ["notifications", "users", "database", "system_data", "messages", "reply_messages", "archive_messages"]';
    END IF;
END $$;

-- 2. تحديث صلاحيات المالك الافتراضية 
-- (المالك لديه كل الصلاحيات دائماً، لكن من الجيد أن تكون واضحة في قاعدة البيانات)
UPDATE admin_users 
SET permissions = '["notifications", "users", "database", "system_data", "messages", "reply_messages", "archive_messages"]'::jsonb
WHERE role = 'owner';

-- 3. التأكد من حفظ التغييرات 
-- (لا يلزم تفعيل RLS إضافي لأن جدول admin_users محمي بالفعل وبإمكانه الوصول للـ owner فقط وتعديله)
