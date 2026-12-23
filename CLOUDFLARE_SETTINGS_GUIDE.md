# 🔧 دليل إعدادات Cloudflare Pages النهائي

## ❌ **المشكلة الحالية:**
```
npm error path /opt/buildhome/repo/package.json
npm error errno -2
npm error enoent Could not read package.json
No wrangler.toml file found
```

## 🚀 **الحل النهائي:**

### **1. اذهب إلى Cloudflare Pages Dashboard:**
```
https://dash.cloudflare.com/d32d8c4ce57d13b4e30597dcc11d2157/pages/view/web-pro
```

### **2. في Settings > Build & deployments:**

#### **Framework preset:**
```
None (أو Custom)
```

#### **Build command:**
```
npm install && npm run build:cf
```

#### **Build output directory:**
```
dist
```

#### **Root directory:**
```
(اتركه فارغ أو ضع /)
```

#### **Node.js version:**
```
18.20.8
```

---

## ⚙️ **متغيرات البيئة المطلوبة:**

### **في Settings > Environment variables:**

#### **للإنتاج (Production):**
```
NODE_VERSION = 18.20.8
NODE_ENV = production
VITE_SUPABASE_URL = https://jtnqcyouncjoebqcalzh.supabase.co
VITE_SUPABASE_ANON_KEY = [Your Supabase Key]
VITE_MAPBOX_TOKEN = [Your Mapbox Token]
```

#### **للمعاينة (Preview):**
```
NODE_VERSION = 18.20.8
NODE_ENV = development
VITE_SUPABASE_URL = https://jtnqcyouncjoebqcalzh.supabase.co
VITE_SUPABASE_ANON_KEY = [Your Supabase Key]
VITE_MAPBOX_TOKEN = [Your Mapbox Token]
```

---

## 🔄 **خطوات الإصلاح:**

### **الطريقة 1: تحديث الإعدادات**
1. **اذهب إلى Settings > Build & deployments**
2. **غير Build command إلى:** `npm install && npm run build:cf`
3. **تأكد من Build output directory:** `dist`
4. **احفظ التغييرات**
5. **اضغط "Retry deployment"**

### **الطريقة 2: إعادة إنشاء المشروع**
1. **احذف المشروع الحالي** من Cloudflare Pages
2. **أنشئ مشروع جديد**
3. **اربط GitHub repository**
4. **استخدم الإعدادات أعلاه**

### **الطريقة 3: استخدام Wrangler CLI**
```bash
# في المجلد المحلي
npx wrangler pages deploy dist --project-name=web-pro
```

---

## 📋 **التحقق من الإعدادات:**

### **تأكد من وجود الملفات:**
```
✅ package.json (في المجلد الجذر)
✅ build-cloudflare.js (script البناء الجديد)
✅ public/_headers (إعدادات الأمان)
✅ public/_redirects (قواعد التوجيه)
✅ public/_routes.json (إعدادات المسارات)
```

### **تأكد من Scripts في package.json:**
```json
{
  "scripts": {
    "build": "node build.js",
    "build:vite": "vite build",
    "build:cf": "npm run build:vite && node -e \"...\""
  }
}
```

---

## 🎯 **البدائل المتاحة:**

### **Build Commands البديلة:**
```bash
# البديل 1 (الأبسط)
npm install && npm run build:vite

# البديل 2 (مع نسخ الملفات)
npm install && npm run build:cf

# البديل 3 (مع التحقق)
npm install && npm run build:cloudflare

# البديل 4 (مباشر)
npm install && npx vite build && cp public/_* dist/
```

---

## ✅ **النتيجة المتوقعة:**

### **بعد تطبيق الإعدادات الصحيحة:**
```
✅ npm install completed
✅ npm run build:cf completed
✅ Files copied to dist/
✅ Build successful
✅ Deployment successful
✅ Site live at: https://www.noorstations.com
```

### **مؤشرات النجاح:**
- **Build logs تظهر نجاح العملية**
- **Assets uploaded successfully**
- **Site accessible at custom domain**
- **All routes work correctly**

---

## 🚨 **إذا استمرت المشكلة:**

### **تحقق من:**
1. **Repository structure** - تأكد من وجود package.json في الجذر
2. **Branch settings** - تأكد من الربط بـ main branch
3. **Build command** - جرب البدائل المختلفة
4. **Environment variables** - تأكد من إضافتها جميعاً

### **اتصل بدعم Cloudflare:**
- **إذا استمرت المشكلة بعد تجربة جميع الحلول**
- **قدم Build logs للمساعدة في التشخيص**

---

**🎯 طبق هذه الإعدادات في Cloudflare Pages وسيعمل النشر بنجاح!**

**🚀 الموقع سيكون متاح على www.noorstations.com خلال دقائق!**
