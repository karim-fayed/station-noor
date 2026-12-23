import { supabase } from "@/integrations/supabase/client";
import { SaudiCity } from "@/types/station";

/**
 * الحصول على جميع المدن من قاعدة البيانات
 * @returns وعد بقائمة المدن
 */
export const getCities = async (): Promise<SaudiCity[]> => {
  try {
    const { data, error } = await supabase
      .from("cities")
      .select("*")
      .order("name_ar");

    if (error) {
      console.error("خطأ في جلب المدن:", error);
      return [];
    }

    // تحويل البيانات إلى تنسيق SaudiCity
    console.log('Fetched cities raw data (first item):', data?.[0]);
    const mappedData = data.map(city => ({
      id: city.id,
      nameAr: city.name_ar,
      nameEn: city.name_en,
      latitude: city.latitude,
      longitude: city.longitude,
      zoom: city.zoom || 10,
      created_at: city.created_at
    }));
    console.log('Mapped cities data (first item):', mappedData?.[0]);
    return mappedData;

  } catch (error) {
    console.error("خطأ في جلب المدن:", error);
    return [];
  }
};

/**
 * إضافة مدينة جديدة إلى قاعدة البيانات
 * @param cityData بيانات المدينة الجديدة
 * @returns وعد بنتيجة الإضافة
 */
export const addCity = async (cityData: {
  name_ar: string;
  name_en: string;
  latitude: number;
  longitude: number;
  zoom?: number;
}): Promise<SaudiCity> => {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      throw new Error("غير مصرح: يجب تسجيل الدخول لإضافة مدينة جديدة");
    }

    console.log("محاولة إضافة المدينة عبر RPC...");
    const { data: rpcData, error: rpcError } = await supabase.rpc('insert_city', {
      p_name_ar: cityData.name_ar,
      p_name_en: cityData.name_en,
      p_latitude: cityData.latitude,
      p_longitude: cityData.longitude,
      p_zoom: cityData.zoom || 10
    });

    if (!rpcError && rpcData) {
      console.log("تمت إضافة المدينة بنجاح عبر RPC");
      return {
        nameAr: rpcData.name_ar,
        nameEn: rpcData.name_en,
        latitude: rpcData.latitude,
        longitude: rpcData.longitude,
        zoom: rpcData.zoom || 10,
      };
    }

    if (rpcError) {
      console.warn("فشل RPC، جاري تجربة Edge Function كبديل:", rpcError);
    }

    // 2. محاولة استخدام Edge Function كبديل (إذا لم يكن الـ RPC متاحاً بعد)
    try {
      const { data: functionData, error: functionError } = await supabase.functions.invoke('add-city', {
        body: cityData,
      });

      if (!functionError && functionData?.success) {
        console.log("تمت إضافة المدينة بنجاح عبر Edge Function");
        const data = functionData.data;
        return {
          nameAr: data.name_ar,
          nameEn: data.name_en,
          latitude: data.latitude,
          longitude: data.longitude,
          zoom: data.zoom || 10,
        };
      }
    } catch (funcErr) {
      console.warn("خطأ عند استدعاء Edge Function:", funcErr);
    }

    // fallback للبيانات الأصلية إذا فشل كل شيء (للعرض المحلي)
    return {
      nameAr: cityData.name_ar,
      nameEn: cityData.name_en,
      latitude: cityData.latitude,
      longitude: cityData.longitude,
      zoom: cityData.zoom || 10,
    };
  } catch (error) {
    console.error("Error adding city:", error);
    throw error;
  }
};

/**
 * الحصول على قائمة المدن من قاعدة البيانات
 * @returns وعد بقائمة المدن
 */
export const fetchCities = async (): Promise<SaudiCity[]> => {
  try {
    const { data, error } = await supabase
      .from("cities")
      .select("*")
      .order("name_ar", { ascending: true });

    if (error) {
      throw error;
    }

    // تحويل البيانات إلى تنسيق SaudiCity
    return data.map((city) => ({
      nameAr: city.name_ar,
      nameEn: city.name_en,
      latitude: city.latitude,
      longitude: city.longitude,
      zoom: city.zoom || 10,
    }));
  } catch (error) {
    console.error("Error fetching cities:", error);
    throw error;
  }
};

/**
 * الحصول على قائمة المدن الافتراضية
 * @returns قائمة المدن الافتراضية
 */
export const getDefaultCities = (): SaudiCity[] => {
  return [
    { nameAr: 'الرياض', nameEn: 'Riyadh', latitude: 24.7136, longitude: 46.6753, zoom: 10 },
    { nameAr: 'جدة', nameEn: 'Jeddah', latitude: 21.4858, longitude: 39.1925, zoom: 10 },
    { nameAr: 'مكة المكرمة', nameEn: 'Mecca', latitude: 21.3891, longitude: 39.8579, zoom: 10 },
    { nameAr: 'المدينة المنورة', nameEn: 'Medina', latitude: 24.5247, longitude: 39.5692, zoom: 10 },
    { nameAr: 'الدمام', nameEn: 'Dammam', latitude: 26.4207, longitude: 50.0888, zoom: 10 },
    { nameAr: 'الخبر', nameEn: 'Khobar', latitude: 26.2172, longitude: 50.1971, zoom: 10 },
    { nameAr: 'الطائف', nameEn: 'Taif', latitude: 21.2886, longitude: 40.4164, zoom: 10 },
    { nameAr: 'تبوك', nameEn: 'Tabuk', latitude: 28.3998, longitude: 36.5714, zoom: 10 },
    { nameAr: 'بريدة', nameEn: 'Buraidah', latitude: 26.3260, longitude: 43.9750, zoom: 10 },
    { nameAr: 'خميس مشيط', nameEn: 'Khamis Mushait', latitude: 18.3000, longitude: 42.7333, zoom: 10 },
    { nameAr: 'أبها', nameEn: 'Abha', latitude: 18.2164, longitude: 42.5053, zoom: 10 },
    { nameAr: 'حائل', nameEn: 'Hail', latitude: 27.5219, longitude: 41.6957, zoom: 10 },
    { nameAr: 'نجران', nameEn: 'Najran', latitude: 17.4922, longitude: 44.1277, zoom: 10 },
    { nameAr: 'جازان', nameEn: 'Jazan', latitude: 16.8892, longitude: 42.5611, zoom: 10 },
    { nameAr: 'الجبيل', nameEn: 'Jubail', latitude: 27.0174, longitude: 49.6622, zoom: 10 },
  ];
};
