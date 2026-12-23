# 🎯 اختبار بسيط - استخدم React DevTools

## المشكلة
`supabase is not defined` في Console - لأنه داخل React context.

## الحل السريع

### الطريقة 1: استخدم Network Tab

1. افتح DevTools (F12)
2. اذهب إلى تبويب **Network**
3. في صفحة `/admin/notifications`
4. أرسل إشعار من الواجهة
5. ابحث عن request اسمه `send-notification`
6. اضغط عليه
7. اذهب إلى تبويب **Response**
8. **انسخ Response كاملاً**

---

### الطريقة 2: تعديل مؤقت في الكود

افتح `src/pages/Admin/Notifications/index.tsx` وأضف هذا السطر بعد السطر 78:

```typescript
console.log('🔔 Notification Result:', result);
```

يصبح الكود:
```typescript
toast({
    title: 'تم الإرسال بنجاح',
    description: `تم إرسال الإشعار إلى ${result.sentCount} مستخدم`,
});

console.log('🔔 Notification Result:', result); // ← أضف هذا السطر
```

ثم:
1. احفظ الملف
2. أرسل إشعار من Admin Panel
3. افتح Console
4. انسخ ما يظهر بعد `🔔 Notification Result:`

---

## ما أبحث عنه

يجب أن ترى شيء مثل:
```json
{
  "success": true,
  "sentCount": 1,
  "failedCount": 0,
  "totalTokens": 1
}
```

أو:
```json
{
  "success": true,
  "sentCount": 0,
  "failedCount": 1,
  "totalTokens": 1
}
```

**أرسل لي هذا Response وسأعرف المشكلة فوراً!** 🎯
