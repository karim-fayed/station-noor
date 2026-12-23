/**
 * تحسينات خاصة ببيئة الإنتاج
 * تحتوي على تحسينات الأداء والاستقرار المطلوبة للإنتاج
 */

import { productionConfig } from './productionConfig';
import { errorMonitor } from './productionErrorMonitor';

// تحسين أداء fetch في بيئة الإنتاج
export const optimizedFetch = async (
  url: string, 
  options: RequestInit = {},
  retries: number = productionConfig.supabase.retryAttempts
): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), productionConfig.supabase.timeout);
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Environment': productionConfig.app.environment,
        ...options.headers
      }
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok && retries > 0) {
      // إعادة المحاولة في حالة فشل الطلب
      await new Promise(resolve => setTimeout(resolve, 1000));
      return optimizedFetch(url, options, retries - 1);
    }
    
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (retries > 0 && error instanceof Error && error.name !== 'AbortError') {
      // إعادة المحاولة في حالة خطأ الشبكة
      await new Promise(resolve => setTimeout(resolve, 1000));
      return optimizedFetch(url, options, retries - 1);
    }
    
    throw error;
  }
};

// تحسين معالجة الأخطاء في بيئة الإنتاج
export const handleProductionError = (error: any, context: string): void => {
  // تسجيل الخطأ في نظام المراقبة
  errorMonitor.logError({
    error: error.message || error,
    stack: error.stack,
    context,
    timestamp: new Date().toISOString()
  });
  
  // في بيئة الإنتاج، لا نعرض تفاصيل الأخطاء للمستخدم
  if (productionConfig.app.environment === 'production') {
    // يمكن إضافة إرسال تقرير الخطأ إلى خدمة خارجية هنا
    console.error(`Production Error in ${context}:`, error);
  }
};

// تحسين تحميل الموارد
export const preloadCriticalResources = (): void => {
  if (productionConfig.app.environment === 'production') {
    // تحميل مسبق للخطوط
    const fontLink = document.createElement('link');
    fontLink.rel = 'preload';
    fontLink.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap';
    fontLink.as = 'style';
    document.head.appendChild(fontLink);
    
    // تحميل مسبق لأيقونات Mapbox
    const mapboxLink = document.createElement('link');
    mapboxLink.rel = 'preload';
    mapboxLink.href = 'https://api.mapbox.com/mapbox-gl-js/v2.15.0/mapbox-gl.css';
    mapboxLink.as = 'style';
    document.head.appendChild(mapboxLink);
  }
};

// تحسين إدارة الذاكرة
export const optimizeMemoryUsage = (): void => {
  if (productionConfig.app.environment === 'production') {
    // تنظيف الذاكرة كل 5 دقائق
    setInterval(() => {
      // تنظيف cache المتصفح إذا كان ممتلئاً
      if ('storage' in navigator && 'estimate' in navigator.storage) {
        navigator.storage.estimate().then(estimate => {
          const usagePercentage = (estimate.usage || 0) / (estimate.quota || 1) * 100;
          if (usagePercentage > 80) {
            // تنظيف localStorage القديم
            const keys = Object.keys(localStorage);
            keys.forEach(key => {
              if (key.startsWith('temp_') || key.startsWith('cache_')) {
                localStorage.removeItem(key);
              }
            });
          }
        });
      }
    }, 5 * 60 * 1000); // كل 5 دقائق
  }
};

// تحسين الاتصال بقاعدة البيانات
export const optimizeDatabaseConnection = () => {
  return {
    // إعدادات connection pooling
    pooling: {
      min: 1,
      max: productionConfig.app.environment === 'production' ? 10 : 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: productionConfig.supabase.timeout
    },
    
    // إعدادات retry
    retry: {
      attempts: productionConfig.supabase.retryAttempts,
      delay: 1000,
      backoff: 'exponential'
    },
    
    // إعدادات cache
    cache: {
      enabled: productionConfig.app.environment === 'production',
      ttl: 5 * 60 * 1000, // 5 دقائق
      maxSize: 100
    }
  };
};

// تحسين أداء الخريطة
export const optimizeMapPerformance = () => {
  return {
    // إعدادات الأداء
    performance: {
      antialias: false, // تعطيل anti-aliasing لتحسين الأداء
      preserveDrawingBuffer: false,
      failIfMajorPerformanceCaveat: true
    },
    
    // إعدادات التحميل
    loading: {
      lazy: true,
      preload: false,
      maxZoom: 18,
      minZoom: 5
    },
    
    // إعدادات الذاكرة
    memory: {
      maxTileCacheSize: productionConfig.app.environment === 'production' ? 50 : 100,
      collectResourceTiming: false
    }
  };
};

// تحسين تحميل الصور
export const optimizeImageLoading = (): void => {
  if (productionConfig.app.environment === 'production') {
    // تحسين تحميل الصور باستخدام Intersection Observer
    const imageObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target as HTMLImageElement;
          if (img.dataset.src) {
            img.src = img.dataset.src;
            img.removeAttribute('data-src');
            imageObserver.unobserve(img);
          }
        }
      });
    });
    
    // مراقبة جميع الصور التي تحتوي على data-src
    document.querySelectorAll('img[data-src]').forEach(img => {
      imageObserver.observe(img);
    });
  }
};

// تهيئة جميع التحسينات
export const initializeProductionOptimizations = (): void => {
  if (productionConfig.app.environment === 'production') {
    console.log('🚀 تهيئة تحسينات بيئة الإنتاج...');
    
    try {
      preloadCriticalResources();
      optimizeMemoryUsage();
      optimizeImageLoading();
      
      console.log('✅ تم تهيئة تحسينات بيئة الإنتاج بنجاح');
    } catch (error) {
      console.error('❌ خطأ في تهيئة تحسينات بيئة الإنتاج:', error);
      handleProductionError(error, 'production_optimizations_init');
    }
  }
};

export default {
  optimizedFetch,
  handleProductionError,
  preloadCriticalResources,
  optimizeMemoryUsage,
  optimizeDatabaseConnection,
  optimizeMapPerformance,
  optimizeImageLoading,
  initializeProductionOptimizations
};
