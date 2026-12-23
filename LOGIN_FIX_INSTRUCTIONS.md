# حل مشكلة تسجيل الدخول في بيئة الإنتاج

## الخطوات السريعة لحل المشكلة

### 1. تحديث إعدادات Supabase

اذهب إلى لوحة تحكم Supabase: https://supabase.com/dashboard

#### أ. إعدادات CORS
1. انتقل إلى `Settings` > `API`
2. في قسم `CORS origins`، أضف:
   ```
   https://www.noorstations.com
   https://noorstations.com
   ```

#### ب. إعدادات المصادقة
1. انتقل إلى `Authentication` > `Settings`
2. في `Site URL`، ضع: `https://www.noorstations.com`
3. في `Redirect URLs`، أضف:
   ```
   https://www.noorstations.com/admin/dashboard
   https://www.noorstations.com/admin/login
   ```

### 2. التحقق من متغيرات البيئة

تأكد من أن ملف `.env.production` يحتوي على:
```
VITE_SUPABASE_URL=https://jtnqcyouncjoebqcalzh.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0bnFjeW91bmNqb2VicWNhbHpoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDU1MTkyMTIsImV4cCI6MjA2MTA5NTIxMn0.VWK5DvW4LxFDLZ-RYaQXDABUaPM8y2vGFnXgKwGZ9Dk
VITE_APP_URL=https://www.noorstations.com/
VITE_PRODUCTION_MODE=true
```

### 3. إعادة بناء ونشر التطبيق

```bash
# إعادة بناء التطبيق
npm run build

# رفع الملفات الجديدة للخادم
```

### 4. اختبار التشخيص

1. افتح الموقع في بيئة الإنتاج
2. اذهب إلى صفحة تسجيل الدخول
3. اضغط على زر "🔍 تشخيص المشاكل"
4. تحقق من النتائج في وحدة التحكم (F12)

### 5. اختبار تسجيل الدخول

جرب تسجيل الدخول باستخدام:
- البريد الإلكتروني: karim-it@outlook.sa
- كلمة المرور: [كلمة المرور الصحيحة]

## إذا استمرت المشكلة

### فحص وحدة التحكم
افتح Developer Tools (F12) وتحقق من:
1. رسائل الخطأ في Console
2. طلبات الشبكة في Network tab
3. أي أخطاء CORS أو SSL

### معلومات إضافية للدعم
إذا احتجت للمساعدة، قدم:
1. لقطة شاشة من رسالة الخطأ
2. نتائج أداة التشخيص
3. معلومات المتصفح ونظام التشغيل

## التحديثات المطبقة

✅ إزالة المفاتيح المكتوبة مباشرة في الكود
✅ تحسين إعدادات Supabase للإنتاج  
✅ إضافة أداة تشخيص مدمجة
✅ تحسين معالجة الأخطاء
✅ إضافة إعدادات CORS محسنة
✅ إنشاء ملف إعدادات إنتاج منفصل
