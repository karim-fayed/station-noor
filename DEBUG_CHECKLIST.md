# ✅ قائمة التحقق السريعة - لماذا لا تصل الإشعارات؟

## الخطوة 1: تحقق من Console (F12)

افتح الموقع واضغط F12، ابحث عن:

### ✅ يجب أن ترى:
```
Token generated successfully
```

### ❌ إذا رأيت:
```
Firebase: Error
```
أو لم ترى أي رسالة → **المشكلة في Firebase Client**

---

## الخطوة 2: تحقق من Database

في Supabase SQL Editor، نفذ:
```sql
SELECT COUNT(*) as total_tokens FROM user_fcm_tokens;
```

### ✅ يجب أن ترى:
```
total_tokens: 1 أو أكثر
```

### ❌ إذا رأيت:
```
total_tokens: 0
```
→ **Token لم يُحفظ في Database**

---

## الخطوة 3: تحقق من Edge Function

في Supabase Dashboard:
1. اذهب إلى **Edge Functions**
2. اضغط على **send-notification**
3. اذهب إلى تبويب **Logs**
4. ابحث عن آخر execution

### ✅ يجب أن ترى:
```
Notification sent successfully
```

### ❌ إذا رأيت:
```
FIREBASE_SERVICE_ACCOUNT not configured
```
→ **Secret غير موجود**

### ❌ إذا رأيت:
```
No tokens found
```
→ **لا توجد tokens في Database**

---

## الخطوة 4: اختبار بسيط

### A. افتح نافذة تصفح خفي (Incognito)
```
Ctrl + Shift + N
```

### B. اذهب إلى:
```
http://127.0.0.1:5173/
```

### C. افتح Console (F12)

### D. انتظر 5 ثوانٍ

### E. يجب أن ترى نافذة الأذونات

### F. اضغط "السماح بالموقع"

### G. في Console، يجب أن ترى:
```
Token generated successfully
```

### H. انسخ هذا الكود والصقه في Console:
```javascript
// تحقق من Service Worker
navigator.serviceWorker.getRegistrations().then(regs => {
  console.log('Service Workers:', regs.length);
  regs.forEach(reg => console.log('Scope:', reg.scope));
});

// تحقق من Notification Permission
console.log('Notification Permission:', Notification.permission);
```

### I. يجب أن ترى:
```
Service Workers: 1
Scope: http://127.0.0.1:5173/
Notification Permission: granted
```

---

## الخطوة 5: أرسل إشعار تجريبي

### A. في نفس النافذة، اذهب إلى:
```
http://127.0.0.1:5173/admin/notifications
```

### B. املأ النموذج:
- العنوان: `اختبار`
- النص: `هذا إشعار تجريبي`

### C. اضغط "إرسال الإشعار"

### D. في Console، يجب أن ترى response:
```json
{
  "success": true,
  "sentCount": 1,
  "failedCount": 0
}
```

### E. يجب أن يظهر الإشعار فوراً!

---

## 🔍 إذا لم يعمل

### المشكلة 1: لا يوجد Token في Console
**الحل:**
```bash
# تأكد من إعادة تشغيل dev server
# أوقفه (Ctrl+C) ثم:
npm run dev
```

### المشكلة 2: Token موجود لكن لم يُحفظ في Database
**الحل:**
```javascript
// في Console
localStorage.clear();
// أعد تحميل الصفحة
```

### المشكلة 3: Edge Function يعطي خطأ
**الحل:**
1. تحقق من Supabase Dashboard → Edge Functions → Secrets
2. يجب أن يكون `FIREBASE_SERVICE_ACCOUNT` موجود
3. إذا لم يكن موجود، أضفه من `noor-stations-24c08e70aee7.json`

### المشكلة 4: Service Worker غير مسجل
**الحل:**
```javascript
// في Console
navigator.serviceWorker.register('/firebase-messaging-sw.js')
  .then(reg => console.log('Registered:', reg))
  .catch(err => console.error('Error:', err));
```

---

## 📊 أرسل لي هذه المعلومات

1. نتيجة الخطوة 1 (Console message)
2. نتيجة الخطوة 2 (SQL query)
3. نتيجة الخطوة 3 (Edge Function logs)
4. نتيجة الخطوة 4-H (Service Worker check)
5. نتيجة الخطوة 5-D (Response من إرسال الإشعار)

**بهذه المعلومات سأعرف بالضبط أين المشكلة!** 🎯
