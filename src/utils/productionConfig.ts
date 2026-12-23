/**
 * إعدادات محسنة لبيئة الإنتاج
 * تحتوي على جميع الإعدادات المطلوبة لضمان عمل التطبيق بشكل صحيح في الإنتاج
 */

export interface ProductionConfig {
  supabase: {
    url: string;
    anonKey: string;
    retryAttempts: number;
    timeout: number;
  };
  mapbox: {
    token: string;
    style: string;
  };
  app: {
    name: string;
    url: string;
    version: string;
    environment: 'development' | 'production';
  };
  features: {
    analytics: boolean;
    notifications: boolean;
    errorReporting: boolean;
    debugging: boolean;
  };
  security: {
    csp: boolean;
    cors: boolean;
    rateLimit: boolean;
  };
}

// الحصول على إعدادات بيئة الإنتاج
export const getProductionConfig = (): ProductionConfig => {
  const isProduction = import.meta.env.PROD;
  
  return {
    supabase: {
      url: import.meta.env.VITE_SUPABASE_URL || 'https://jtnqcyouncjoebqcalzh.supabase.co',
      anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0bnFjeW91bmNqb2VicWNhbHpoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDU1MTkyMTIsImV4cCI6MjA2MTA5NTIxMn0.VWK5DvW4LxFDLZ-RYaQXDABUaPM8y2vGFnXgKwGZ9Dk',
      retryAttempts: isProduction ? 3 : 1,
      timeout: isProduction ? 10000 : 5000
    },
    mapbox: {
      token: import.meta.env.VITE_MAPBOX_TOKEN || '',
      style: 'mapbox://styles/mapbox/streets-v11'
    },
    app: {
      name: import.meta.env.VITE_APP_NAME || 'Station Noor',
      url: import.meta.env.VITE_APP_URL || 'https://www.noorstations.com/',
      version: '1.0.0',
      environment: isProduction ? 'production' : 'development'
    },
    features: {
      analytics: import.meta.env.VITE_ENABLE_ANALYTICS === 'true',
      notifications: import.meta.env.VITE_ENABLE_NOTIFICATIONS !== 'false',
      errorReporting: isProduction,
      debugging: !isProduction
    },
    security: {
      csp: isProduction,
      cors: isProduction,
      rateLimit: isProduction
    }
  };
};

// التحقق من صحة الإعدادات
export const validateConfig = (config: ProductionConfig): boolean => {
  try {
    // التحقق من إعدادات Supabase
    if (!config.supabase.url || !config.supabase.anonKey) {
      console.error('إعدادات Supabase مفقودة');
      return false;
    }

    // التحقق من صحة URL
    try {
      new URL(config.supabase.url);
    } catch {
      console.error('URL Supabase غير صحيح');
      return false;
    }

    // التحقق من إعدادات Mapbox
    if (!config.mapbox.token) {
      console.error('رمز Mapbox مفقود');
      return false;
    }

    // التحقق من إعدادات التطبيق
    if (!config.app.name || !config.app.url) {
      console.error('إعدادات التطبيق مفقودة');
      return false;
    }

    return true;
  } catch (error) {
    console.error('خطأ في التحقق من الإعدادات:', error);
    return false;
  }
};

// إعدادات الشبكة المحسنة لبيئة الإنتاج
export const getNetworkConfig = () => {
  const isProduction = import.meta.env.PROD;
  
  return {
    // إعدادات fetch
    fetchDefaults: {
      timeout: isProduction ? 15000 : 10000,
      retries: isProduction ? 3 : 1,
      retryDelay: 1000
    },
    
    // إعدادات Supabase
    supabaseOptions: {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        flowType: 'pkce' as const,
        debug: !isProduction
      },
      global: {
        headers: {
          'X-Client-Info': 'station-noor-web',
          'X-Environment': isProduction ? 'production' : 'development',
          'X-App-Version': '1.0.0'
        }
      },
      realtime: {
        params: {
          eventsPerSecond: 10
        }
      }
    }
  };
};

// دالة لتهيئة إعدادات الإنتاج
export const initializeProductionConfig = (): ProductionConfig => {
  const config = getProductionConfig();
  
  // التحقق من صحة الإعدادات
  if (!validateConfig(config)) {
    throw new Error('إعدادات التطبيق غير صحيحة');
  }
  
  // طباعة معلومات البيئة (في التطوير فقط)
  if (!config.app.environment || config.app.environment === 'development') {
    console.log('🔧 إعدادات التطبيق:', {
      environment: config.app.environment,
      name: config.app.name,
      version: config.app.version,
      features: config.features
    });
  }
  
  return config;
};

// تصدير الإعدادات المهيأة
export const productionConfig = initializeProductionConfig();

export default productionConfig;
