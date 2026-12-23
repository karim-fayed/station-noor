# حل خطأ Firebase Import

## ❌ المشكلة
```
Failed to resolve import "firebase/app" from "src/lib/firebase.js"
```

## ✅ الحل

### تثبيت Firebase SDK

```bash
npm install firebase
```

### بعد التثبيت

1. أعد تشغيل dev server (إذا لزم الأمر)
2. الأخطاء ستختفي تلقائياً
3. التطبيق سيعمل بشكل طبيعي

### التحقق

بعد التثبيت، يجب أن ترى في `package.json`:
```json
{
  "dependencies": {
    "firebase": "^10.x.x"
  }
}
```

## 📦 الحزم المطلوبة

نظام الإشعارات يحتاج:
- `firebase` - SDK الرئيسي
- `firebase/app` - تهيئة التطبيق
- `firebase/messaging` - خدمة الإشعارات

كلها موجودة في حزمة `firebase` الواحدة.
