/**
 * وحدة لتعطيل أدوات المطور في بيئة الإنتاج
 * يجب استيراد هذا الملف في بداية التطبيق (في ملف main.tsx)
 */

// تحقق مما إذا كنا في بيئة الإنتاج
// استخدام import.meta.env بدلاً من process.env
const isProduction = import.meta.env.PROD === true;

// تعطيل حماية أدوات المطور - السماح بالاستخدام الحر
if (false) { // معطل تماماً
  // دالة تتحقق إذا كان الجهاز جوال
  const isMobile = () => {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  };

  // تعطيل أدوات المطور فقط على أجهزة الكمبيوتر
  if (!isMobile()) {
    const disableDevTools = () => {
      // تعطيل مفتاح F12
      document.addEventListener('keydown', (event) => {
        if (event.key === 'F12' || (event.ctrlKey && event.shiftKey && event.key === 'I')) {
          event.preventDefault();
        }
      });

      // تعطيل النقر بزر الماوس الأيمن
      document.addEventListener('contextmenu', (event) => {
        event.preventDefault();
      });

      // محاولة تعطيل أدوات المطور
      setInterval(() => {
        const devtools = {
          isOpen: false,
          orientation: undefined as undefined | string
        };

        const threshold = 160;
        const widthThreshold = window.outerWidth - window.innerWidth > threshold;
        const heightThreshold = window.outerHeight - window.innerHeight > threshold;

        if (
          !(heightThreshold && widthThreshold) &&
          (widthThreshold || heightThreshold)
        ) {
          devtools.isOpen = true;
          devtools.orientation = widthThreshold ? 'vertical' : 'horizontal';
        }

        if (devtools.isOpen && window.console) {
          console.clear();
          alert('أدوات المطور غير مسموح بها في هذا التطبيق');
        }
      }, 1000);
    };

    // تنفيذ تعطيل أدوات المطور عند تحميل الصفحة
    if (document.readyState === 'complete') {
      disableDevTools();
    } else {
      window.addEventListener('load', disableDevTools);
    }
  }
}

export default {};
