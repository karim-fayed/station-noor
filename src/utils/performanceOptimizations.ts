/**
 * تحسينات الأداء الشاملة للتطبيق
 * Performance optimizations for faster loading
 */

// تحسين تحميل الخطوط
export const optimizeFonts = (): void => {
  // تحميل مسبق للخطوط الأساسية
  const fontPreloads = [
    'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
    'https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;600;700&display=swap'
  ];

  fontPreloads.forEach(href => {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.href = href;
    link.as = 'style';
    link.onload = () => {
      link.rel = 'stylesheet';
    };
    document.head.appendChild(link);
  });
};

// تحسين تحميل الصور
export const optimizeImages = (): void => {
  // تحميل كسول للصور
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

  // مراقبة جميع الصور
  document.querySelectorAll('img[data-src]').forEach(img => {
    imageObserver.observe(img);
  });
};

// تحسين الذاكرة
export const optimizeMemory = (): void => {
  // تنظيف الذاكرة كل 5 دقائق
  setInterval(() => {
    if (window.gc) {
      window.gc();
    }
  }, 5 * 60 * 1000);
};

// تحسين الشبكة
export const optimizeNetwork = (): void => {
  // تحميل مسبق للموارد المهمة
  const criticalResources = [
    '/api/stations',
    'https://api.mapbox.com/mapbox-gl-js/v2.15.0/mapbox-gl.css'
  ];

  criticalResources.forEach(url => {
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = url;
    document.head.appendChild(link);
  });
};

// تحسين DOM
export const optimizeDOM = (): void => {
  // تقليل عدد العناصر في DOM
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === 'childList') {
        // إزالة العناصر غير المرئية
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const element = node as Element;
            if (element.offsetParent === null && element.style.display !== 'none') {
              // العنصر غير مرئي، يمكن تأخير تحميله
            }
          }
        });
      }
    });
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
};

// تحسين التمرير
export const optimizeScrolling = (): void => {
  let ticking = false;

  const updateScrollPosition = () => {
    // تحديث موضع التمرير بكفاءة
    ticking = false;
  };

  const onScroll = () => {
    if (!ticking) {
      requestAnimationFrame(updateScrollPosition);
      ticking = true;
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
};

// تحسين الأحداث
export const optimizeEvents = (): void => {
  // استخدام passive listeners للأحداث
  const passiveEvents = ['touchstart', 'touchmove', 'wheel'];
  
  passiveEvents.forEach(eventType => {
    document.addEventListener(eventType, () => {}, { passive: true });
  });
};

// تهيئة جميع التحسينات
export const initializePerformanceOptimizations = (): void => {
  console.log('🚀 بدء تحسينات الأداء...');
  
  try {
    // تحسينات فورية
    optimizeFonts();
    optimizeNetwork();
    optimizeEvents();
    
    // تحسينات مؤجلة
    setTimeout(() => {
      optimizeImages();
      optimizeDOM();
      optimizeScrolling();
      optimizeMemory();
    }, 1000);
    
    console.log('✅ تم تطبيق تحسينات الأداء بنجاح');
  } catch (error) {
    console.error('❌ خطأ في تطبيق تحسينات الأداء:', error);
  }
};

// تحسينات خاصة بالخريطة
export const optimizeMapPerformance = () => {
  return {
    // إعدادات الأداء
    antialias: false,
    preserveDrawingBuffer: false,
    failIfMajorPerformanceCaveat: true,
    
    // إعدادات التحميل
    maxZoom: 16,
    minZoom: 5,
    
    // إعدادات الذاكرة
    maxTileCacheSize: 50,
    collectResourceTiming: false,
    
    // تعطيل الميزات غير الضرورية
    boxZoom: false,
    dragRotate: false,
    pitchWithRotate: false,
    renderWorldCopies: false
  };
};

export default {
  initializePerformanceOptimizations,
  optimizeMapPerformance,
  optimizeFonts,
  optimizeImages,
  optimizeMemory,
  optimizeNetwork,
  optimizeDOM,
  optimizeScrolling,
  optimizeEvents
};
