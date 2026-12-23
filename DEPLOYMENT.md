# دليل النشر - Deployment Guide

## 🚀 نشر التطبيق

### 1. البناء للإنتاج
```bash
# بناء التطبيق
npm run build

# معاينة البناء محلياً
npm run preview
```

### 2. التحقق من التحسينات
```bash
# تحليل حجم الباندل
ANALYZE=true npm run build

# سيفتح تقرير تفاعلي يظهر:
# - أحجام الملفات
# - تقسيم الكود
# - المكتبات المستخدمة
```

### 3. نشر على Cloudflare Pages
```bash
# رفع الملفات من مجلد dist/
# أو ربط مع Git للنشر التلقائي
```

### 4. نشر على Vercel
```bash
# تثبيت Vercel CLI
npm i -g vercel

# نشر
vercel --prod
```

### 5. نشر على Netlify
```bash
# رفع مجلد dist/ إلى Netlify
# أو ربط مع Git
```

## ⚙️ إعدادات النشر

### متغيرات البيئة
```env
# إنتاج
NODE_ENV=production
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_key
VITE_MAPBOX_TOKEN=your_mapbox_token
```

### إعدادات الخادم
```nginx
# Nginx configuration
location / {
    try_files $uri $uri/ /index.html;
}

# Headers للأداء
add_header Cache-Control "public, max-age=31536000" always;
add_header X-Content-Type-Options nosniff;
add_header X-Frame-Options DENY;
```

### Service Worker
```javascript
// سيعمل تلقائياً في الإنتاج
// يوفر:
// - تخزين مؤقت للملفات
// - عمل بدون اتصال
// - تحديثات في الخلفية
```

## 📊 مراقبة الأداء

### مقاييس مهمة للمراقبة:
- **First Contentful Paint (FCP)**: < 1.5s
- **Largest Contentful Paint (LCP)**: < 2.5s  
- **First Input Delay (FID)**: < 100ms
- **Cumulative Layout Shift (CLS)**: < 0.1

### أدوات المراقبة:
- Google PageSpeed Insights
- GTmetrix
- WebPageTest
- Lighthouse CI

## 🔧 تحسينات ما بعد النشر

### 1. CDN
```javascript
// استخدام CDN للملفات الثابتة
// - الصور
// - الخطوط  
// - ملفات CSS/JS
```

### 2. ضغط الملفات
```nginx
# Gzip compression
gzip on;
gzip_types text/css application/javascript image/svg+xml;
```

### 3. HTTP/2
```nginx
# تفعيل HTTP/2
listen 443 ssl http2;
```

### 4. تحسين الصور
```bash
# ضغط الصور تلقائياً
npm install imagemin imagemin-webp
```

## 🔒 الأمان

### Headers الأمان
```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options nosniff;
add_header X-Frame-Options DENY;
add_header X-XSS-Protection "1; mode=block";
add_header Referrer-Policy "strict-origin-when-cross-origin";
```

### CSP (Content Security Policy)
```html
<meta http-equiv="Content-Security-Policy" 
      content="default-src 'self'; 
               script-src 'self' 'unsafe-inline' https://cdn.gpteng.co;
               style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
               font-src 'self' https://fonts.gstatic.com;
               img-src 'self' data: https:;
               connect-src 'self' https://api.mapbox.com https://*.supabase.co;">
```

## 📱 PWA

### التحقق من PWA
```javascript
// في أدوات المطور:
// Application > Manifest
// Application > Service Workers
// Lighthouse > PWA audit
```

### إضافة للشاشة الرئيسية
```javascript
// سيظهر تلقائياً للمستخدمين
// بعد زيارة الموقع عدة مرات
```

## 🔄 التحديثات

### تحديث Service Worker
```javascript
// سيحدث تلقائياً
// المستخدمون سيحصلون على إشعار
// للتحديث عند توفر إصدار جديد
```

### إدارة الإصدارات
```json
{
  "version": "1.1.0",
  "cache_version": "v1.1.0"
}
```

## 📈 تحليلات الأداء

### Google Analytics
```javascript
// إضافة GA4 للتحليلات
gtag('config', 'GA_MEASUREMENT_ID');
```

### مراقبة الأخطاء
```javascript
// Sentry للمراقبة
import * as Sentry from "@sentry/react";
```

## 🧪 اختبار ما بعد النشر

### اختبارات أساسية:
1. ✅ رسالة الترحيب تظهر
2. ✅ الخريطة تحمل بشكل صحيح
3. ✅ البيانات تحمل من Supabase
4. ✅ Service Worker يعمل
5. ✅ PWA قابل للتثبيت
6. ✅ يعمل بدون اتصال

### اختبارات الأداء:
1. ✅ سرعة التحميل < 2s
2. ✅ استجابة التفاعل < 100ms
3. ✅ استقرار التخطيط
4. ✅ عمل على الأجهزة المحمولة

## 🎯 نصائح للنشر الناجح

1. **اختبر محلياً أولاً**: `npm run build && npm run preview`
2. **راقب الأداء**: استخدم Lighthouse
3. **اختبر على أجهزة مختلفة**: هاتف، تابلت، سطح مكتب
4. **تحقق من Service Worker**: في أدوات المطور
5. **راقب الأخطاء**: بعد النشر مباشرة

---

**نشر موفق! 🚀**
