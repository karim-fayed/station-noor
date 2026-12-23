// Production configuration for Station Noor
// This file contains production-specific settings

export const productionConfig = {
  // Supabase settings for production
  supabase: {
    // إعدادات المصادقة المحسنة للإنتاج
    auth: {
      // تأكيد أن الجلسة تستمر عبر إعادة تحميل الصفحة
      persistSession: true,
      // تحديث الرمز المميز تلقائياً
      autoRefreshToken: true,
      // اكتشاف الجلسة في الرابط
      detectSessionInUrl: true,
      // استخدام implicit flow للتوافق مع تسجيل الدخول بكلمة المرور
      flowType: 'implicit' as const,
      // تعطيل التصحيح في الإنتاج
      debug: false,
      // إعدادات إضافية للإنتاج
      storage: typeof window !== 'undefined' ? window.localStorage : undefined,
      storageKey: 'sb-jtnqcyouncjoebqcalzh-auth-token-prod'
    },
    
    // إعدادات الشبكة
    global: {
      headers: {
        'X-Client-Info': 'station-noor-production',
        'X-Environment': 'production',
        'X-Requested-With': 'XMLHttpRequest',
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    },
    
    // إعدادات قاعدة البيانات
    db: {
      schema: 'public'
    },
    
    // إعدادات الوقت الفعلي
    realtime: {
      params: {
        eventsPerSecond: 10
      }
    }
  },
  
  // إعدادات الأمان
  security: {
    // تفعيل HTTPS فقط
    httpsOnly: true,
    // تفعيل الكوكيز الآمنة
    secureCookies: true,
    // تفعيل SameSite
    sameSite: 'strict' as const,
    // تعطيل التصحيح
    disableDebug: true
  },
  
  // إعدادات الأداء
  performance: {
    // تفعيل التخزين المؤقت
    cacheEnabled: true,
    // تفعيل الضغط
    compressionEnabled: true,
    // حد أقصى لحجم الطلبات
    maxRequestSize: '10mb'
  },
  
  // إعدادات التطبيق
  app: {
    name: 'Station Noor',
    url: 'https://www.noorstations.com/',
    version: '1.0.0',
    environment: 'production'
  },
  
  // إعدادات الخرائط
  maps: {
    defaultZoom: 10,
    maxZoom: 18,
    minZoom: 5
  },
  
  // إعدادات الإشعارات
  notifications: {
    enabled: true,
    timeout: 5000
  }
};

// دالة للحصول على إعدادات الإنتاج
export const getProductionConfig = () => {
  return productionConfig;
};

// دالة للتحقق من بيئة الإنتاج
export const isProduction = () => {
  return import.meta.env.PROD || import.meta.env.VITE_PRODUCTION_MODE === 'true';
};

// دالة لتطبيق إعدادات الإنتاج
export const applyProductionSettings = () => {
  if (!isProduction()) {
    return;
  }
  
  // تطبيق إعدادات الأمان
  if (productionConfig.security.disableDebug) {
    // تعطيل console.log في الإنتاج
    if (typeof window !== 'undefined') {
      const originalLog = console.log;
      console.log = (...args: any[]) => {
        // السماح فقط بالرسائل المهمة
        if (args[0]?.includes?.('error') || args[0]?.includes?.('warn')) {
          originalLog.apply(console, args);
        }
      };
    }
  }
  
  // تطبيق إعدادات الأداء
  if (productionConfig.performance.cacheEnabled && typeof window !== 'undefined') {
    // تعطيل Service Worker مؤقتاً لتجنب مشاكل التخزين المؤقت
    // يمكن تفعيله لاحقاً بعد حل مشاكل التوافق
    /*
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // تجاهل الأخطاء إذا لم يكن service worker متاحاً
      });
    }
    */
  }
};

export default productionConfig;
