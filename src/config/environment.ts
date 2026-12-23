/**
 * تكوين متغيرات البيئة مع قيم افتراضية آمنة
 */

export interface EnvironmentConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  appName: string;
  appUrl: string;
  mapboxToken: string;
  enableAnalytics: boolean;
  enableNotifications: boolean;
  isProduction: boolean;
  isDevelopment: boolean;
}

export const getEnvironmentConfig = (): EnvironmentConfig => {
  // تسجيل متغيرات البيئة للتشخيص
  console.log('🔧 Environment variables check:');
  console.log('- VITE_SUPABASE_URL:', !!import.meta.env.VITE_SUPABASE_URL);
  console.log('- VITE_SUPABASE_ANON_KEY:', !!import.meta.env.VITE_SUPABASE_ANON_KEY);
  console.log('- VITE_MAPBOX_TOKEN:', !!import.meta.env.VITE_MAPBOX_TOKEN);
  console.log('- MODE:', import.meta.env.MODE);
  console.log('- PROD:', import.meta.env.PROD);
  console.log('- DEV:', import.meta.env.DEV);

  const config: EnvironmentConfig = {
    supabaseUrl: import.meta.env.VITE_SUPABASE_URL || 'https://jtnqcyouncjoebqcalzh.supabase.co',
    supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0bnFjeW91bmNqb2VicWNhbHpoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDU1MTkyMTIsImV4cCI6MjA2MTA5NTIxMn0.VWK5DvW4LxFDLZ-RYaQXDABUaPM8y2vGFnXgKwGZ9Dk',
    appName: import.meta.env.VITE_APP_NAME || 'Station Noor',
    appUrl: import.meta.env.VITE_APP_URL || 'https://www.noorstations.com/',
    mapboxToken: import.meta.env.VITE_MAPBOX_TOKEN || '',
    enableAnalytics: import.meta.env.VITE_ENABLE_ANALYTICS === 'true',
    enableNotifications: import.meta.env.VITE_ENABLE_NOTIFICATIONS !== 'false',
    isProduction: import.meta.env.PROD,
    isDevelopment: import.meta.env.DEV
  };

  // التحقق من صحة التكوين
  validateEnvironmentConfig(config);

  // تسجيل التكوين للتشخيص (في التطوير فقط)
  if (config.isDevelopment) {
    console.log('🔧 Environment config loaded:', {
      ...config,
      supabaseAnonKey: config.supabaseAnonKey.substring(0, 20) + '...',
      mapboxToken: config.mapboxToken.substring(0, 20) + '...'
    });
  }

  return config;
};

/**
 * التحقق من صحة تكوين البيئة
 */
const validateEnvironmentConfig = (config: EnvironmentConfig): void => {
  const errors: string[] = [];

  if (!config.supabaseUrl || !config.supabaseUrl.startsWith('https://')) {
    errors.push('VITE_SUPABASE_URL is missing or invalid');
  }

  if (!config.supabaseAnonKey || config.supabaseAnonKey.length < 100) {
    errors.push('VITE_SUPABASE_ANON_KEY is missing or invalid');
  }

  if (!config.mapboxToken || !config.mapboxToken.startsWith('pk.')) {
    errors.push('VITE_MAPBOX_TOKEN is missing or invalid');
  }

  if (errors.length > 0) {
    console.error('❌ Environment configuration errors:', errors);
    
    if (config.isProduction) {
      // في الإنتاج، نعرض رسالة خطأ للمستخدم
      throw new Error('Application configuration error. Please contact support.');
    } else {
      // في التطوير، نعرض الأخطاء التفصيلية
      throw new Error(`Environment configuration errors:\n${errors.join('\n')}`);
    }
  }
};

/**
 * فحص توفر متغيرات البيئة المطلوبة
 */
export const checkRequiredEnvironmentVariables = (): boolean => {
  const requiredVars = [
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_ANON_KEY',
    'VITE_MAPBOX_TOKEN'
  ];

  const missingVars = requiredVars.filter(varName => !import.meta.env[varName]);

  if (missingVars.length > 0) {
    console.error('❌ Missing required environment variables:', missingVars);
    return false;
  }

  console.log('✅ All required environment variables are present');
  return true;
};

/**
 * الحصول على معلومات البيئة للتشخيص
 */
export const getEnvironmentInfo = () => {
  return {
    mode: import.meta.env.MODE,
    baseUrl: import.meta.env.BASE_URL,
    prod: import.meta.env.PROD,
    dev: import.meta.env.DEV,
    ssr: import.meta.env.SSR,
    // إخفاء المفاتيح الحساسة
    hasSupabaseUrl: !!import.meta.env.VITE_SUPABASE_URL,
    hasSupabaseKey: !!import.meta.env.VITE_SUPABASE_ANON_KEY,
    hasMapboxToken: !!import.meta.env.VITE_MAPBOX_TOKEN,
    userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : 'Server',
    timestamp: new Date().toISOString()
  };
};

// تصدير التكوين كقيمة افتراضية
export default getEnvironmentConfig();
