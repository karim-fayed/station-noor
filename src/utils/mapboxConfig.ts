// إعدادات Mapbox GL
import { MAPBOX_TOKEN } from '@/utils/environment';

// استيراد خارجي سيتم تحميله عند الحاجة
let mapboxgl: any = null;

// متغير لتتبع حالة التهيئة
let isMapboxInitialized = false;

/**
 * تهيئة Mapbox GL بطريقة بسيطة وديناميكية
 */
export const initializeMapbox = async (): Promise<boolean> => {
  if (isMapboxInitialized && mapboxgl) {
    console.log('✅ Mapbox GL مهيأ مسبقاً');
    return true;
  }

  try {
    console.log('🔄 تهيئة Mapbox GL ديناميكياً...');

    // تحميل المكتبة فقط عند الحاجة
    if (!mapboxgl) {
      const module = await import('mapbox-gl');
      mapboxgl = module.default || module;
    }

    if (!MAPBOX_TOKEN) {
      console.error('❌ Mapbox token غير موجود');
      return false;
    }

    // تعيين access token
    mapboxgl.accessToken = MAPBOX_TOKEN;

    isMapboxInitialized = true;
    console.log('✅ تم تهيئة Mapbox GL بنجاح');
    return true;

  } catch (error) {
    console.error('❌ خطأ في تهيئة Mapbox GL:', error);
    return false;
  }
};

/**
 * الحصول على Mapbox GL
 */
export const getMapboxGL = async () => {
  const initialized = await initializeMapbox();
  if (!initialized) {
    return null;
  }
  return mapboxgl;
};

/**
 * التحقق من حالة التهيئة
 */
export const isMapboxReady = (): boolean => {
  return isMapboxInitialized;
};