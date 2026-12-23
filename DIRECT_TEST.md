# 🎯 اختبار مباشر للنظام

## المشكلة المكتشفة

✅ Token موجود في Database (1 token)
❌ Admin Panel يعرض 0 مستخدمين
❌ الإشعارات لا تصل

## السبب المحتمل

Edge Function قد لا يعمل بشكل صحيح، أو هناك مشكلة في الاتصال.

---

## اختبار سريع

### 1. افتح Console في صفحة Admin
```
http://127.0.0.1:5173/admin/notifications
```

### 2. الصق هذا الكود في Console:
```javascript
// اختبار مباشر لـ getActiveTokenCount
const { createClient } = window.supabase;
const supabase = createClient(
  'https://jtnqcyouncjoebqcalzh.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0bnFjeW91bmNqb2VicWNhbHpoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDU1MTkyMTIsImV4cCI6MjA2MTA5NTIxMn0.VWK5DvW4LxFDLZ-RYaQXDABUaPM8y2vGFnXgKwGZ9Dk'
);

// Test 1: Count tokens
const test1 = await supabase
  .from('user_fcm_tokens')
  .select('*', { count: 'exact', head: true });
console.log('Test 1 - Token Count:', test1);

// Test 2: Get all tokens
const test2 = await supabase
  .from('user_fcm_tokens')
  .select('*');
console.log('Test 2 - All Tokens:', test2);

// Test 3: Call Edge Function directly
const { data: session } = await supabase.auth.getSession();
console.log('Session:', session);

if (session.session) {
  const test3 = await supabase.functions.invoke('send-notification', {
    body: {
      notification: {
        title: 'اختبار مباشر',
        body: 'هذا اختبار من Console'
      }
    },
    headers: {
      Authorization: `Bearer ${session.session.access_token}`
    }
  });
  console.log('Test 3 - Edge Function Response:', test3);
}
```

### 3. أرسل لي النتائج

انسخ كل ما يظهر في Console بعد تنفيذ الكود أعلاه.

---

## اختبار بديل - cURL

إذا لم يعمل الكود أعلاه، جرب هذا في Terminal:

```bash
# احصل على access_token من Console أولاً:
# في Console: 
# const { data } = await supabase.auth.getSession(); 
# console.log(data.session.access_token);

curl -X POST https://jtnqcyouncjoebqcalzh.supabase.co/functions/v1/send-notification \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "notification": {
      "title": "اختبار",
      "body": "هذا اختبار مباشر"
    }
  }'
```

---

## ما أبحث عنه

من النتائج، سأعرف:
1. هل `getActiveTokenCount` يعمل؟
2. هل Tokens محفوظة بشكل صحيح؟
3. هل Edge Function يستجيب؟
4. ما هو الخطأ بالضبط؟

**أرسل لي النتائج وسأحل المشكلة فوراً!** 🔍
