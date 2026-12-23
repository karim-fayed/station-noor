import { useEffect, useCallback, useRef } from 'react';

/**
 * Hook لتحسين الأداء العام للتطبيق
 */
export const usePerformanceOptimization = () => {
  const performanceRef = useRef<{
    startTime: number;
    metrics: Record<string, number>;
  }>({
    startTime: Date.now(),
    metrics: {}
  });

  // تحسين الذاكرة
  const optimizeMemory = useCallback(() => {
    // تنظيف المتغيرات غير المستخدمة
    if ('gc' in window && typeof (window as any).gc === 'function') {
      (window as any).gc();
    }
    
    // تنظيف الكاش القديم
    if ('caches' in window) {
      caches.keys().then(cacheNames => {
        const oldCaches = cacheNames.filter(name => 
          name.includes('old') || name.includes('temp')
        );
        return Promise.all(
          oldCaches.map(name => caches.delete(name))
        );
      });
    }
  }, []);

  // قياس الأداء
  const measurePerformance = useCallback((label: string) => {
    const now = Date.now();
    const elapsed = now - performanceRef.current.startTime;
    performanceRef.current.metrics[label] = elapsed;
    
    console.log(`⏱️ Performance: ${label} took ${elapsed}ms`);
    
    return elapsed;
  }, []);

  // تحسين الصور
  const optimizeImages = useCallback(() => {
    const images = document.querySelectorAll('img:not([loading])');
    images.forEach(img => {
      img.setAttribute('loading', 'lazy');
      img.setAttribute('decoding', 'async');
    });
  }, []);

  // تحسين الرسوم المتحركة
  const optimizeAnimations = useCallback(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    
    if (prefersReducedMotion.matches) {
      document.body.classList.add('reduce-motion');
    }
  }, []);

  // تحسين التمرير
  const optimizeScrolling = useCallback(() => {
    // تحسين التمرير السلس
    document.documentElement.style.scrollBehavior = 'smooth';
    
    // تحسين الأداء على الأجهزة المحمولة
    if ('ontouchstart' in window) {
      document.body.style.webkitOverflowScrolling = 'touch';
    }
  }, []);

  // مراقبة استخدام الذاكرة
  const monitorMemoryUsage = useCallback(() => {
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      const memoryInfo = {
        used: Math.round(memory.usedJSHeapSize / 1048576), // MB
        total: Math.round(memory.totalJSHeapSize / 1048576), // MB
        limit: Math.round(memory.jsHeapSizeLimit / 1048576) // MB
      };
      
      console.log('🧠 Memory Usage:', memoryInfo);
      
      // تحذير إذا كان الاستخدام مرتفع
      if (memoryInfo.used / memoryInfo.limit > 0.8) {
        console.warn('⚠️ High memory usage detected, running cleanup...');
        optimizeMemory();
      }
      
      return memoryInfo;
    }
    return null;
  }, [optimizeMemory]);

  // تحسين الشبكة
  const optimizeNetwork = useCallback(() => {
    // إضافة preconnect للخدمات الخارجية
    const preconnectUrls = [
      'https://fonts.googleapis.com',
      'https://fonts.gstatic.com',
      'https://api.mapbox.com',
      'https://jtnqcyouncjoebqcalzh.supabase.co'
    ];
    
    preconnectUrls.forEach(url => {
      const link = document.createElement('link');
      link.rel = 'preconnect';
      link.href = url;
      link.crossOrigin = 'anonymous';
      
      if (!document.querySelector(`link[href="${url}"]`)) {
        document.head.appendChild(link);
      }
    });
  }, []);

  // تحسين CSS
  const optimizeCSS = useCallback(() => {
    // إضافة فئات التحسين للعناصر الرئيسية
    const mainElements = document.querySelectorAll('main, header, footer, nav');
    mainElements.forEach(element => {
      element.classList.add('performance-optimized');
    });
    
    // تحسين الصور
    const images = document.querySelectorAll('img');
    images.forEach(img => {
      img.classList.add('optimized-image');
    });
    
    // تحسين الأزرار
    const buttons = document.querySelectorAll('button');
    buttons.forEach(button => {
      button.classList.add('button-optimized');
    });
  }, []);

  // تطبيق جميع التحسينات
  const applyAllOptimizations = useCallback(() => {
    measurePerformance('optimization-start');
    
    optimizeImages();
    optimizeAnimations();
    optimizeScrolling();
    optimizeNetwork();
    optimizeCSS();
    
    measurePerformance('optimization-complete');
  }, [
    measurePerformance,
    optimizeImages,
    optimizeAnimations,
    optimizeScrolling,
    optimizeNetwork,
    optimizeCSS
  ]);

  // تشغيل التحسينات عند التحميل
  useEffect(() => {
    // تأخير قصير للسماح للصفحة بالتحميل
    const timer = setTimeout(() => {
      applyAllOptimizations();
    }, 100);

    return () => clearTimeout(timer);
  }, [applyAllOptimizations]);

  // مراقبة الذاكرة بشكل دوري
  useEffect(() => {
    const interval = setInterval(() => {
      monitorMemoryUsage();
    }, 30000); // كل 30 ثانية

    return () => clearInterval(interval);
  }, [monitorMemoryUsage]);

  // تنظيف الذاكرة بشكل دوري
  useEffect(() => {
    const interval = setInterval(() => {
      optimizeMemory();
    }, 60000); // كل دقيقة

    return () => clearInterval(interval);
  }, [optimizeMemory]);

  return {
    measurePerformance,
    optimizeMemory,
    optimizeImages,
    optimizeAnimations,
    optimizeScrolling,
    optimizeNetwork,
    optimizeCSS,
    monitorMemoryUsage,
    applyAllOptimizations,
    metrics: performanceRef.current.metrics
  };
};

/**
 * Hook لتحسين أداء المكونات الفردية
 */
export const useComponentPerformance = (componentName: string) => {
  const startTimeRef = useRef<number>(Date.now());
  const renderCountRef = useRef<number>(0);

  useEffect(() => {
    renderCountRef.current += 1;
    const renderTime = Date.now() - startTimeRef.current;
    
    console.log(`🔄 Component ${componentName} rendered ${renderCountRef.current} times, last render took ${renderTime}ms`);
    
    startTimeRef.current = Date.now();
  });

  const markRenderStart = useCallback(() => {
    startTimeRef.current = Date.now();
  }, []);

  const markRenderEnd = useCallback(() => {
    const renderTime = Date.now() - startTimeRef.current;
    console.log(`✅ Component ${componentName} render completed in ${renderTime}ms`);
    return renderTime;
  }, [componentName]);

  return {
    renderCount: renderCountRef.current,
    markRenderStart,
    markRenderEnd
  };
};

export default usePerformanceOptimization;
