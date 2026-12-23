# دليل حل المشاكل - نظام إدارة المستخدمين المتقدم

## المشكلة الأولى: المستخدمون لا يظهرون

### الأسباب المحتملة:
1. **مشكلة في الـ View**: الـ view الجديد `user_status_view` غير موجود
2. **مشكلة في الصلاحيات**: Row Level Security يمنع الوصول للبيانات
3. **مشكلة في الاستعلام**: خطأ في SQL query

### الحلول:

#### الحل الأول: تطبيق التحديثات على قاعدة البيانات
1. اذهب إلى لوحة تحكم Supabase
2. انتقل إلى SQL Editor
3. انسخ والصق محتوى ملف `manual_database_updates.sql`
4. اضغط Run لتطبيق التحديثات

#### الحل الثاني: التحقق من الصلاحيات
```sql
-- التحقق من وجود المستخدمين
SELECT * FROM admin_users WHERE is_deleted = false LIMIT 5;

-- التحقق من وجود الـ view
SELECT * FROM user_status_view LIMIT 5;

-- إذا فشل الاستعلام أعلاه، استخدم هذا:
SELECT 
    au.*,
    'active' as status
FROM admin_users au 
WHERE au.is_deleted = false 
LIMIT 5;
```

#### الحل الثالث: إعادة تعيين Row Level Security
```sql
-- تعطيل RLS مؤقتاً للاختبار
ALTER TABLE admin_users DISABLE ROW LEVEL SECURITY;

-- اختبار جلب البيانات
SELECT * FROM admin_users WHERE is_deleted = false;

-- إعادة تفعيل RLS
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
```

---

## المشكلة الثانية: نظام رقم الاعتماد لا يعمل

### الأسباب المحتملة:
1. **الجدول غير موجود**: جدول `supervisor_approval_codes` غير موجود
2. **الدوال غير موجودة**: دوال التحقق غير مُنشأة
3. **مشكلة في الصلاحيات**: المستخدم ليس له صلاحية

### الحلول:

#### التحقق من وجود الجدول:
```sql
-- التحقق من وجود الجدول
SELECT table_name 
FROM information_schema.tables 
WHERE table_name = 'supervisor_approval_codes';

-- إذا لم يكن موجوداً، أنشئه:
CREATE TABLE supervisor_approval_codes (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    supervisor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    authorized_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    description TEXT,
    max_uses INTEGER DEFAULT 1,
    used_count INTEGER DEFAULT 0,
    expires_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);
```

#### التحقق من وجود الدوال:
```sql
-- التحقق من وجود دالة التحقق
SELECT routine_name 
FROM information_schema.routines 
WHERE routine_name = 'validate_approval_code';

-- إذا لم تكن موجودة، راجع ملف manual_database_updates.sql
```

---

## المشكلة الثالثة: خطأ في الصلاحيات

### رسائل الخطأ الشائعة:
- "permission denied for table admin_users"
- "row-level security policy violation"
- "insufficient privilege"

### الحلول:

#### التحقق من دور المستخدم:
```sql
-- التحقق من دور المستخدم الحالي
SELECT 
    au.email,
    au.role,
    au.is_deleted
FROM admin_users au
WHERE au.id = auth.uid();
```

#### إعادة تعيين الصلاحيات:
```sql
-- منح صلاحيات للمالكين
GRANT ALL ON admin_users TO authenticated;
GRANT ALL ON supervisor_approval_codes TO authenticated;
GRANT ALL ON user_activities TO authenticated;
GRANT ALL ON user_sessions TO authenticated;

-- منح صلاحيات للـ views
GRANT SELECT ON user_status_view TO authenticated;
```

---

## المشكلة الرابعة: البيانات لا تُحدث

### الأسباب:
1. **Cache المتصفح**: البيانات محفوظة في cache
2. **مشكلة في الـ API**: خطأ في استدعاء البيانات
3. **مشكلة في الشبكة**: انقطاع الاتصال

### الحلول:

#### مسح Cache المتصفح:
1. اضغط `Ctrl + Shift + R` لإعادة تحميل الصفحة
2. افتح Developer Tools (`F12`)
3. اذهب إلى Network tab
4. اضغط "Disable cache"
5. أعد تحميل الصفحة

#### التحقق من Console:
1. افتح Developer Tools (`F12`)
2. اذهب إلى Console tab
3. ابحث عن رسائل الخطأ
4. انسخ الأخطاء وأرسلها للمطور

---

## خطوات التشخيص السريع

### 1. التحقق من الاتصال بقاعدة البيانات:
```javascript
// في Console المتصفح
import { supabase } from './src/integrations/supabase/client';
const { data, error } = await supabase.from('admin_users').select('count');
console.log('Connection test:', { data, error });
```

### 2. التحقق من المصادقة:
```javascript
// في Console المتصفح
const { data: { session } } = await supabase.auth.getSession();
console.log('Current session:', session);
```

### 3. التحقق من البيانات:
```javascript
// في Console المتصفح
const { data, error } = await supabase
  .from('admin_users')
  .select('*')
  .eq('is_deleted', false);
console.log('Users data:', { data, error });
```

---

## إعادة تعيين النظام (الحل الأخير)

إذا فشلت جميع الحلول أعلاه:

### 1. إعادة تعيين قاعدة البيانات:
```sql
-- حذف الجداول الجديدة
DROP TABLE IF EXISTS user_activities CASCADE;
DROP TABLE IF EXISTS supervisor_approval_codes CASCADE;
DROP TABLE IF EXISTS user_sessions CASCADE;
DROP VIEW IF EXISTS user_status_view CASCADE;

-- إعادة إنشائها من ملف migration الأصلي
```

### 2. إعادة تعيين الصلاحيات:
```sql
-- تعطيل RLS لجميع الجداول
ALTER TABLE admin_users DISABLE ROW LEVEL SECURITY;
ALTER TABLE supervisor_approval_codes DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_activities DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions DISABLE ROW LEVEL SECURITY;

-- حذف جميع السياسات
DROP POLICY IF EXISTS "Allow admins to view all activities" ON user_activities;
-- ... إلخ
```

### 3. إعادة تطبيق التحديثات:
1. تطبيق ملف `manual_database_updates.sql` مرة أخرى
2. إعادة تشغيل التطبيق
3. مسح cache المتصفح

---

## الحصول على المساعدة

إذا استمرت المشاكل:

1. **جمع المعلومات**:
   - لقطة شاشة للخطأ
   - رسائل Console
   - خطوات إعادة إنتاج المشكلة

2. **التحقق من السجلات**:
   - سجلات Supabase
   - سجلات المتصفح
   - سجلات الشبكة

3. **الاتصال بالدعم**:
   - وصف مفصل للمشكلة
   - البيئة المستخدمة
   - الخطوات المُجربة

---

## نصائح الوقاية

1. **النسخ الاحتياطي**: احتفظ بنسخة احتياطية من قاعدة البيانات
2. **الاختبار**: اختبر التغييرات في بيئة التطوير أولاً
3. **المراقبة**: راقب أداء النظام بانتظام
4. **التوثيق**: وثق جميع التغييرات المُطبقة
