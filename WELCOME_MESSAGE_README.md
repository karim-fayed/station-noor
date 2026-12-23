# رسالة الترحيب - Welcome Message

## نظرة عامة
تم إضافة رسالة ترحيب احترافية تظهر للمستخدمين عند فتح التطبيق لأول مرة فقط.

## الميزات
- ✅ تظهر مرة واحدة فقط عند أول زيارة
- ✅ تصميم احترافي مع تأثيرات متحركة
- ✅ دعم اللغتين العربية والإنجليزية
- ✅ حفظ حالة المشاهدة في localStorage
- ✅ تصميم متجاوب للجوالات والحاسوب
- ✅ إمكانية الإغلاق بعدة طرق

## كيفية العمل
1. عند فتح التطبيق لأول مرة، تظهر الرسالة بعد 1.5 ثانية
2. عند الضغط على "ابدأ الاستكشاف الآن" أو "إغلاق"، يتم حفظ الحالة
3. في الزيارات التالية، لن تظهر الرسالة مرة أخرى

## للاختبار والتطوير
لإعادة إظهار رسالة الترحيب أثناء التطوير:
- اضغط `Ctrl + Shift + W` في المتصفح
- أو امسح localStorage يدوياً من Developer Tools

## المحتوى
### العربية
- العنوان: "أهلاً وسهلاً بك في محطات نور خوي"
- الوصف: "شريكك الموثوق للعثور على أقرب محطات الوقود مع خدمات متميزة على مدار الساعة"
- الميزات:
  - اعثر على أقرب محطة وقود بدقة عالية
  - تحديث فوري ومستمر للمحطات المتاحة
  - خدمة عملاء متميزة ودعم فني متواصل

### English
- Title: "Welcome to Noor Stations"
- Description: "Your trusted partner for finding the nearest gas stations with premium 24/7 services"
- Features:
  - Find the nearest gas station with high accuracy
  - Real-time continuous updates for available stations
  - Premium customer service and continuous technical support

## الملفات المتأثرة
- `src/components/WelcomeMessage.tsx` - المكون الرئيسي
- `src/pages/Index.tsx` - إضافة المكون للصفحة الرئيسية

## localStorage Key
- المفتاح: `noor-welcome-seen`
- القيمة: `"true"` عند المشاهدة

## التخصيص
يمكن تخصيص الرسالة من خلال تعديل:
- النصوص في `WelcomeMessage.tsx`
- التوقيت في `setTimeout` (حالياً 1.5 ثانية)
- الألوان والتصميم في الـ CSS classes
