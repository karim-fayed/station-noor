# 🚀 دليل نشر Cloudflare Pages - الإعدادات الصحيحة

## 🔧 **الإعدادات المطلوبة في لوحة تحكم Cloudflare:**

### **1. Build Configuration:**
```
Build command: npm install && npm run build:vite
Build output directory: dist
Root directory: / (أو اتركه فارغ)
```

### **2. Environment Variables:**
```
NODE_VERSION = 18.20.8
NODE_ENV = production
NPM_FLAGS = --include=dev
```

### **3. Build System Version:**
```
Version: 2 (أو أحدث)
```

---

## 🔍 **خطوات الإصلاح في لوحة تحكم Cloudflare:**

### **الخطوة 1: تحديث Build Configuration**
1. اذهب إلى **Settings** > **Builds & deployments**
2. انقر على **Edit** بجانب Build configuration
3. غير الإعدادات إلى:
   - **Build command:** `npm install && npm run build:vite`
   - **Build output directory:** `dist`
   - **Root directory:** اتركه فارغ أو ضع `/`

### **الخطوة 2: تحديث Environment Variables**
1. اذهب إلى **Settings** > **Environment variables**
2. أضف المتغيرات التالية:
   ```
   NODE_VERSION = 18.20.8
   NODE_ENV = production
   NPM_FLAGS = --include=dev
   ```

### **الخطوة 3: تحديث Build System**
1. اذهب إلى **Settings** > **Builds & deployments**
2. تأكد أن **Build system version** هو **Version 2** أو أحدث

### **الخطوة 4: إعادة النشر**
1. اذهب إلى **Deployments**
2. انقر على **Retry deployment** للنشر الأخير
3. أو انقر على **Create deployment** لنشر جديد

---

## 📋 **التحقق من الإعدادات:**

### **✅ تأكد من:**
- [ ] Build command صحيح: `npm install && npm run build:vite`
- [ ] Build output directory: `dist`
- [ ] Root directory فارغ أو `/`
- [ ] NODE_VERSION = 18.20.8
- [ ] NODE_ENV = production
- [ ] Build system version 2+

### **❌ تجنب:**
- ❌ استخدام `node build.js` (الملف غير موجود)
- ❌ Root directory = `.` (يسبب مشاكل)
- ❌ Build output directory خاطئ
- ❌ نسيان Environment Variables

---

## 🔧 **إصلاح المشاكل الشائعة:**

### **مشكلة: "Could not read package.json"**
**الحل:**
1. تأكد أن Root directory فارغ أو `/`
2. تأكد أن Build command يبدأ بـ `npm install`

### **مشكلة: "node build.js not found"**
**الحل:**
1. غير Build command إلى: `npm install && npm run build:vite`

### **مشكلة: "Build failed"**
**الحل:**
1. تحقق من Environment Variables
2. تأكد من NODE_VERSION = 18.20.8
3. أضف NPM_FLAGS = --include=dev

---

## 🚀 **الأوامر البديلة (إذا احتجت):**

### **للبناء السريع:**
```bash
npm ci && npm run build:vite
```

### **للبناء مع التنظيف:**
```bash
npm install --force && npm run build:vite
```

### **للبناء مع التصحيح:**
```bash
npm install && npm run build:vite --verbose
```

---

## 📞 **في حالة استمرار المشاكل:**

### **1. امسح Build Cache:**
- اذهب إلى Settings > Builds & deployments
- انقر على "Clear cache"

### **2. جرب نشر يدوي:**
- اذهب إلى Deployments
- انقر على "Create deployment"
- ارفع مجلد `dist` مباشرة

### **3. تحقق من Logs:**
- اذهب إلى Deployments
- انقر على النشر الفاشل
- اقرأ Build logs للتفاصيل

---

**🎯 مع هذه الإعدادات، يجب أن يعمل النشر بنجاح!**

**🚀 بعد تطبيق الإعدادات، انتظر 5-10 دقائق لاكتمال النشر.**

**🌐 الموقع سيكون متاح على: https://www.noorstations.com**
