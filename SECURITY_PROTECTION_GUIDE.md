# دليل الحماية الأمنية - Station Noor

## 🛡️ نظرة عامة

تم تطبيق نظام حماية شامل ومتعدد الطبقات لحماية تطبيق Station Noor من الأكواد الخبيثة والرموز غير المصرح بها. هذا النظام يوفر حماية متقدمة على جميع مستويات التطبيق.

---

## 🔒 مستويات الحماية المطبقة

### 1. **حماية المدخلات (Input Sanitization)**
- تطهير جميع المدخلات النصية من الأكواد الخبيثة
- التحقق من صحة البيانات قبل المعالجة
- منع حقن JavaScript و HTML و SQL
- تشفير الرموز الخطيرة

### 2. **حماية الملفات (File Security)**
- فحص شامل للملفات المرفوعة
- التحقق من أنواع الملفات المسموحة
- فحص توقيعات الملفات (Magic Numbers)
- تحديد حجم الملفات المسموح
- منع الملفات التنفيذية والخطيرة

### 3. **حماية النماذج (Form Protection)**
- مكونات آمنة للمدخلات
- التحقق الفوري من البيانات
- عرض تحذيرات أمنية
- منع إدخال الرموز الخطيرة

### 4. **مراقبة النظام (System Monitoring)**
- مراقبة استخدام Console
- كشف فتح أدوات المطور
- مراقبة عمليات النسخ واللصق
- تتبع تغييرات DOM المشبوهة

### 5. **حماية المتصفح (Browser Protection)**
- منع اختصارات المطورين في الإنتاج
- حماية من عرض مصدر الصفحة
- مراقبة النشاط المشبوه

---

## 📁 الملفات والمكونات المضافة

### مكونات الحماية الأساسية:
1. **`src/utils/securitySanitizer.ts`** - نظام تطهير البيانات
2. **`src/utils/fileSecurityValidator.ts`** - فحص أمان الملفات
3. **`src/hooks/useSecureInput.ts`** - Hook للمدخلات الآمنة
4. **`src/components/security/SecureInput.tsx`** - مكون المدخل الآمن
5. **`src/components/security/SecureFileUpload.tsx`** - رفع الملفات الآمن
6. **`src/components/security/SecurityProvider.tsx`** - مزود السياق الأمني
7. **`src/components/security/SecurityStatus.tsx`** - عرض حالة الأمان

### الملفات المحدثة:
1. **`src/services/regionImportService.ts`** - خدمة استيراد آمنة
2. **`src/components/admin/ImportRegionsDialog.tsx`** - استيراد آمن
3. **`src/components/admin/AddCityDialog.tsx`** - إضافة مناطق آمنة

---

## 🔧 كيفية الاستخدام

### 1. **استخدام المدخلات الآمنة**

```tsx
import SecureInput from '@/components/security/SecureInput';

// مدخل نصي آمن
<SecureInput
  label="اسم المنطقة"
  type="text"
  maxLength={100}
  allowedChars={/^[\u0600-\u06FF\s]+$/} // عربي فقط
  required={true}
  showSecurityStatus={true}
  onChange={(value, sanitized) => {
    // value: القيمة الأصلية
    // sanitized: القيمة المطهرة
  }}
/>

// مدخل إحداثيات آمن
<SecureInput
  label="خط العرض"
  type="coordinates"
  allowedChars={/^-?\d*\.?\d*$/}
  required={true}
/>
```

### 2. **استخدام رفع الملفات الآمن**

```tsx
import SecureFileUpload from '@/components/security/SecureFileUpload';

<SecureFileUpload
  acceptedTypes={['.csv', '.xls', '.xlsx']}
  maxSize={5 * 1024 * 1024} // 5MB
  onFileSelect={(file, isValid) => {
    if (isValid) {
      // الملف آمن
      processFile(file);
    }
  }}
  showSecurityReport={true}
/>
```

### 3. **استخدام Hooks الآمنة**

```tsx
import { useSecureInput, useSecureBilingualText } from '@/hooks/useSecureInput';

// مدخل آمن واحد
const secureInput = useSecureInput('', {
  type: 'text',
  maxLength: 100,
  required: true
});

// نصوص ثنائية اللغة آمنة
const bilingualText = useSecureBilingualText('', '');

// استخدام القيم
console.log(secureInput.sanitizedValue); // القيمة المطهرة
console.log(secureInput.isValid); // صحة البيانات
console.log(secureInput.hasSecurityViolation); // وجود مخالفة
```

### 4. **استخدام مزود الحماية**

```tsx
import SecurityProvider from '@/components/security/SecurityProvider';

// في المكون الرئيسي
<SecurityProvider securityLevel="high">
  <App />
</SecurityProvider>
```

### 5. **عرض حالة الأمان**

```tsx
import SecurityStatus from '@/components/security/SecurityStatus';

// عرض مبسط
<SecurityStatus compact={true} />

// عرض مفصل
<SecurityStatus showDetails={true} />
```

---

## ⚙️ إعدادات الحماية

### مستويات الأمان:

#### **مستوى منخفض (Low)**
- تطهير أساسي للمدخلات
- فحص بسيط للملفات
- مراقبة محدودة

#### **مستوى متوسط (Medium)**
- تطهير متقدم للمدخلات
- فحص شامل للملفات
- مراقبة Console
- تحذيرات أمنية

#### **مستوى عالي (High)** - الافتراضي
- جميع ميزات الحماية مفعلة
- مراقبة شاملة للنظام
- منع أدوات المطور في الإنتاج
- تسجيل مفصل للمخالفات

---

## 🚨 أنواع التهديدات المحمية

### 1. **حقن الأكواد (Code Injection)**
- JavaScript injection
- HTML injection
- SQL injection
- Command injection

### 2. **هجمات XSS (Cross-Site Scripting)**
- Reflected XSS
- Stored XSS
- DOM-based XSS

### 3. **الملفات الخبيثة**
- ملفات تنفيذية (.exe, .bat, .cmd)
- نصوص برمجية (.js, .php, .asp)
- ملفات مضغوطة مشبوهة
- ملفات بتوقيعات مزيفة

### 4. **التلاعب بالمتصفح**
- فتح أدوات المطور
- تعديل DOM
- استخدام Console
- نسخ بيانات حساسة

---

## 📊 مراقبة الأمان

### المؤشرات المراقبة:
- **عدد المخالفات الأمنية**
- **نوع المخالفات**
- **وقت آخر مخالفة**
- **حالة أدوات المطور**
- **نشاط Console**

### التقارير الأمنية:
- تقرير يومي للمخالفات
- تفاصيل كل مخالفة
- توصيات أمنية
- معلومات النظام

---

## 🛠️ التخصيص والتطوير

### إضافة قواعد تطهير جديدة:

```typescript
// في securitySanitizer.ts
const CUSTOM_PATTERNS = [
  /your-custom-pattern/gi
];

export const customSanitize = (input: string): string => {
  // منطق التطهير المخصص
  return sanitizedInput;
};
```

### إضافة أنواع ملفات جديدة:

```typescript
// في fileSecurityValidator.ts
const ALLOWED_FILE_TYPES = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  // أنواع جديدة
};
```

### تخصيص مستويات الأمان:

```typescript
// إعدادات مخصصة
const customSecurityConfig = {
  level: 'high',
  enableConsoleMonitoring: true,
  enableDevToolsBlocking: true,
  maxViolations: 10
};
```

---

## 🔍 استكشاف الأخطاء

### مشاكل شائعة وحلولها:

#### **المدخلات لا تقبل النص**
- تحقق من `allowedChars` regex
- تأكد من `maxLength`
- راجع نوع المدخل `type`

#### **الملفات مرفوضة**
- تحقق من امتداد الملف
- راجع حجم الملف
- فحص محتوى الملف

#### **تحذيرات أمنية كثيرة**
- راجع البيانات المدخلة
- تحقق من مصدر البيانات
- قلل مستوى الحماية إذا لزم الأمر

---

## 📈 الأداء والتحسين

### نصائح للأداء:
- استخدم `useMemo` للتحقق المعقد
- قلل عدد عمليات التحقق في الوقت الفعلي
- استخدم `debounce` للمدخلات السريعة

### مراقبة الأداء:
```typescript
// قياس وقت التطهير
console.time('sanitization');
const result = sanitizeText(input);
console.timeEnd('sanitization');
```

---

## 🚀 النشر والإنتاج

### إعدادات الإنتاج:
- مستوى أمان عالي
- تعطيل أدوات المطور
- تسجيل المخالفات
- إرسال التقارير للخادم

### متغيرات البيئة:
```env
REACT_APP_SECURITY_LEVEL=high
REACT_APP_ENABLE_DEV_TOOLS_BLOCKING=true
REACT_APP_MAX_VIOLATIONS=10
```

---

## 📞 الدعم والمساعدة

### في حالة وجود مشاكل:
1. راجع console للأخطاء
2. تحقق من تقرير الأمان
3. قلل مستوى الحماية مؤقتاً
4. راجع هذا الدليل

### معلومات إضافية:
- جميع المكونات موثقة بالكامل
- أمثلة عملية في الكود
- دعم كامل للغة العربية

---

**آخر تحديث:** 2025-01-31  
**الإصدار:** 1.0.0  
**حالة الحماية:** ✅ مفعلة ومختبرة
