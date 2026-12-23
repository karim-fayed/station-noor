# نشر Edge Function عبر Supabase Dashboard (بدون CLI)

## الطريقة السهلة - عبر Dashboard

### الخطوة 1: إنشاء Edge Function

1. اذهب إلى [Supabase Dashboard](https://supabase.com/dashboard)
2. اختر مشروعك: `noor-stations`
3. من القائمة الجانبية: **Edge Functions**
4. اضغط **Create a new function**
5. اسم الـ Function: `send-notification`
6. اضغط **Create function**

### الخطوة 2: نسخ الكود

1. في محرر الكود، احذف الكود الافتراضي
2. انسخ الكود من الملف: `supabase/functions/send-notification/index.ts`
3. الصق الكود في المحرر
4. اضغط **Deploy** في الأعلى

### الخطوة 3: إضافة Secret (مهم جداً!)

1. في نفس صفحة Edge Functions
2. اذهب إلى تبويب **Secrets**
3. اضغط **Add new secret**
4. الاسم: `FIREBASE_SERVICE_ACCOUNT`
5. القيمة: انسخ **كامل محتويات** ملف `noor-stations-24c08e70aee7.json`
6. اضغط **Save**

> ⚠️ **مهم**: يجب نسخ محتوى ملف JSON كاملاً كما هو، بدون تعديل

### الخطوة 4: التحقق من النشر

1. في صفحة Edge Functions، يجب أن ترى `send-notification` في القائمة
2. الحالة يجب أن تكون **Active** (أخضر)
3. انسخ الـ URL الخاص بالـ Function

### الخطوة 5: اختبار الـ Function

افتح Terminal وجرب:

```bash
curl -X POST https://jtnqcyouncjoebqcalzh.supabase.co/functions/v1/send-notification \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "notification": {
      "title": "اختبار",
      "body": "هذا إشعار تجريبي"
    }
  }'
```

للحصول على `YOUR_ANON_KEY`:
- Settings → API → Project API keys → `anon` `public`

---

## حل مشكلة CLI (اختياري)

إذا أردت استخدام CLI لاحقاً، المشكلة في كلمة المرور التي تحتوي على رموز خاصة.

### الحل 1: استخدام ملف config
```bash
# إنشاء ملف config
supabase init

# تعديل config.toml
# ثم:
supabase link --project-ref jtnqcyouncjoebqcalzh
```

### الحل 2: تغيير كلمة المرور
1. اذهب إلى Supabase Dashboard
2. Settings → Database → Database password
3. اضغط **Reset database password**
4. اختر كلمة مرور بدون رموز خاصة (فقط حروف وأرقام)

---

## الخطوة التالية

بعد نشر Edge Function:

1. ✅ تأكد من أن الـ Function نشطة
2. ✅ تأكد من إضافة Secret بشكل صحيح
3. ✅ نفذ SQL Migration (إذا لم تفعل)
4. ✅ جرب إرسال إشعار من لوحة الأدمن

---

## استكشاف الأخطاء

### "Function not found"
- تأكد من نشر الـ Function من Dashboard
- تحقق من اسم الـ Function: يجب أن يكون `send-notification` بالضبط

### "FIREBASE_SERVICE_ACCOUNT not configured"
- تأكد من إضافة Secret في تبويب Secrets
- تحقق من أن الاسم صحيح: `FIREBASE_SERVICE_ACCOUNT`
- تأكد من نسخ محتوى JSON كاملاً

### "Unauthorized"
- تأكد من تسجيل الدخول كـ Owner
- تحقق من صلاحيات المستخدم في جدول `admin_users`

### عرض Logs
في Dashboard → Edge Functions → send-notification → Logs
