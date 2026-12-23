# 🚨 حل نهائي - إزالة Service Worker المتعارض

## المشكلة
اكتشفت أن التطبيق يقوم بتسجيل `sw.js` خاص به في وضع الإنتاج (`serve:prod`)، وهذا يتعارض مع `firebase-messaging-sw.js` المسؤول عن الإشعارات.

## الخطوات للإصلاح

### 1. تعطيل `sw.js` (تم بالفعل)
لقد قمت بتعطيل تسجيل `sw.js` في ملف `src/main.tsx`.

### 2. تنظيف المتصفح (مهم جداً!)
يجب إزالة الـ Service Worker القديم يدوياً لأن المتصفح يحتفظ به.

**انسخ هذا الكود والصقه في Console (F12):**

```javascript
// 1. إلغاء تسجيل جميع Service Workers
navigator.serviceWorker.getRegistrations().then(function(registrations) {
 for(let registration of registrations) {
  registration.unregister();
  console.log('✅ Unregistered SW:', registration);
 } 
});

// 2. مسح الـ Cache
caches.keys().then(keys => {
    keys.forEach(key => caches.delete(key));
    console.log('✅ Cleared caches');
});

// 3. مسح localStorage (لإعادة طلب الأذونات)
localStorage.clear();
console.log('✅ Cleared localStorage');

// 4. إعادة تحميل الصفحة بعد ثانية
setTimeout(() => {
    console.log('🔄 Reloading page...');
    window.location.reload();
}, 1000);
```

---

## 🧪 بعد إعادة التحميل

1. انتظر 5 ثوانٍ
2. ستظهر نافذة الأذونات (لأننا مسحنا localStorage)
3. اسمح بالأذونات
4. تحقق من Console:
   - يجب أن ترى `Token generated successfully`
   - **لن ترى** أخطاء `sw.js` أو `Failed to fetch` بعد الآن!

5. أرسل إشعار تجريبي من `/admin/notifications`
6. **سيعمل بإذن الله!** 🚀
