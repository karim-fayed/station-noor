# 🔍 تشخيص مشكلة عدم وصول الإشعارات

## الخطوات التشخيصية

### 1. تحقق من توليد Token
افتح Console (F12) وابحث عن:
```
Token generated successfully
```

**إذا لم تجدها:**
- المشكلة في Firebase Client
- تحقق من مفاتيح `.env`

**إذا وجدتها:**
- انتقل للخطوة 2

---

### 2. تحقق من حفظ Token في Database
في Supabase SQL Editor:
```sql
SELECT * FROM user_fcm_tokens ORDER BY created_at DESC LIMIT 5;
```

**النتيجة المتوقعة:**
- يجب أن ترى tokens محفوظة
- كل token له `created_at` حديث

**إذا لم تجد tokens:**
- المشكلة في `saveFCMToken` function
- تحقق من Console للأخطاء

---

### 3. تحقق من إرسال الإشعار
في `/admin/notifications`:
1. أرسل إشعار
2. افتح Console
3. ابحث عن response من Edge Function

**النتيجة المتوقعة:**
```json
{
  "success": true,
  "sentCount": X,
  "failedCount": 0
}
```

**إذا رأيت خطأ:**
- انسخ الخطأ بالكامل

---

### 4. تحقق من Edge Function Logs
في Supabase Dashboard:
1. Edge Functions → send-notification → Logs
2. ابحث عن آخر execution

**ابحث عن:**
- ✅ "Notification sent successfully"
- ❌ أي أخطاء

---

### 5. تحقق من Service Worker
في Console:
```javascript
navigator.serviceWorker.getRegistrations().then(regs => console.log(regs));
```

**النتيجة المتوقعة:**
- يجب أن ترى service worker مسجل
- scope: `/`

---

## 🎯 أسئلة مهمة

أجب على هذه الأسئلة:

1. **هل ظهرت نافذة الأذونات؟** (نعم/لا)
2. **هل ضغطت "السماح"؟** (نعم/لا)
3. **هل رأيت "Token generated successfully" في Console؟** (نعم/لا)
4. **ما هي الرسالة التي ظهرت بعد إرسال الإشعار من Admin؟**
5. **هل هناك أخطاء في Console عند إرسال الإشعار؟**

---

## 🔧 حلول سريعة

### إذا لم يتم توليد Token:
```bash
# تأكد من إعادة تشغيل dev server بعد تحديث .env
npm run dev
```

### إذا لم يتم حفظ Token:
```javascript
// في Console
localStorage.clear();
// أعد تحميل الصفحة
```

### إذا كان Edge Function لا يعمل:
```sql
-- تحقق من Secret
-- في Supabase Dashboard → Edge Functions → Secrets
-- يجب أن يكون FIREBASE_SERVICE_ACCOUNT موجود
```

---

## 📊 معلومات مطلوبة

أرسل لي:
1. Screenshot من Console بعد فتح الموقع
2. Screenshot من Console بعد إرسال الإشعار
3. نتيجة SQL query من الخطوة 2
4. Screenshot من Edge Function Logs
