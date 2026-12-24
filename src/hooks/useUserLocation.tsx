import React, { useEffect, useState, createContext, useContext, ReactNode, useCallback } from "react";
import { MAPBOX_TOKEN } from "@/utils/environment";

export type LocationInfo = {
  latitude: number | null;
  longitude: number | null;
  city: string | null;
  region: string | null;
  country: string | null;
  ip: string | null;
  method: 'gps' | 'ip' | 'unknown';
  accuracy?: number;
};

interface LocationContextType {
  location: LocationInfo | null;
  isLoading: boolean;
  error: string | null;
  refreshLocation: () => Promise<LocationInfo | null>;
}

const UserLocationContext = createContext<LocationContextType>({
  location: null,
  isLoading: false,
  error: null,
  refreshLocation: async () => null,
});

export const UserLocationProvider = ({ children }: { children: ReactNode }) => {
  const [location, setLocation] = useState<LocationInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reverseGeocode = async (lat: number, lng: number): Promise<{ city?: string; region?: string; country?: string }> => {
    if (!MAPBOX_TOKEN) return {};
    try {
      const resp = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${MAPBOX_TOKEN}&types=place,region,country&language=ar,en`);
      const data = await resp.json();
      const info: any = {};

      if (data.features && data.features.length > 0) {
        data.features.forEach((feature: any) => {
          if (feature.place_type.includes('place')) info.city = feature.text;
          if (feature.place_type.includes('region')) info.region = feature.text;
          if (feature.place_type.includes('country')) info.country = feature.text;
        });
      }
      return info;
    } catch (e) {
      console.error('Reverse geocoding error:', e);
      return {};
    }
  };

  const fetchLocationByIP = async (): Promise<LocationInfo | null> => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500); // مهلة 2.5 ثانية
      
      const resp = await fetch('https://ipwho.is/', { signal: controller.signal });
      clearTimeout(timeoutId);
      
      if (!resp.ok) {
        throw new Error('IP API response not ok');
      }
      
      const data = await resp.json();
      if (data && data.success === false) {
        throw new Error(data.message || 'IP lookup failed');
      }

      return {
        latitude: data.latitude || 24.7136,
        longitude: data.longitude || 46.6753,
        city: data.city || 'الرياض',
        region: data.region || 'الرياض',
        country: data.country || 'المملكة العربية السعودية',
        ip: data.ip || null,
        method: 'ip'
      };
    } catch {
      // إرجاع إحداثيات افتراضية فورية للسعودية عند فشل خدمة الـ IP دون إثارة أخطاء بالكونسول
      return {
        latitude: 24.7136,
        longitude: 46.6753,
        city: 'الرياض',
        region: 'الرياض',
        country: 'المملكة العربية السعودية',
        ip: null,
        method: 'unknown'
      };
    }
  };

  const refreshLocation = useCallback(async (): Promise<LocationInfo | null> => {
    // 1. استخدام الموقع المحفوظ في الجلسة إذا وُجد لتفادي الانتظار المتكرر (0ms)
    try {
      const cached = sessionStorage.getItem('user_location_cache_v2');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && parsed.latitude && parsed.longitude) {
          setLocation(parsed);
          return parsed;
        }
      }
    } catch (e) {
      // تجاهل
    }

    setIsLoading(true);
    setError(null);

    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        fetchLocationByIP().then(loc => {
          setLocation(loc);
          setIsLoading(false);
          resolve(loc);
        });
        return;
      }

      let settled = false;
      const fallbackToIp = async () => {
        if (settled) return;
        settled = true;
        const ipLoc = await fetchLocationByIP();
        if (ipLoc) {
          try {
            sessionStorage.setItem('user_location_cache_v2', JSON.stringify(ipLoc));
          } catch (e) {}
        }
        setLocation(ipLoc);
        setIsLoading(false);
        resolve(ipLoc);
      };

      // مؤقت أمان صارم لأن متصفحات سطح المكتب قد تعلّق getCurrentPosition بدون استدعاء خطأ
      const hardTimer = window.setTimeout(() => {
        fallbackToIp();
      }, 3500);

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(hardTimer);
          const { latitude, longitude, accuracy } = position.coords;
          const geoInfo = await reverseGeocode(latitude, longitude);

          const newLoc: LocationInfo = {
            latitude,
            longitude,
            city: geoInfo.city || null,
            region: geoInfo.region || null,
            country: geoInfo.country || null,
            ip: null,
            method: 'gps',
            accuracy
          };

          try {
            sessionStorage.setItem('user_location_cache_v2', JSON.stringify(newLoc));
          } catch (e) {}

          setLocation(newLoc);
          setIsLoading(false);
          resolve(newLoc);
        },
        () => {
          window.clearTimeout(hardTimer);
          fallbackToIp();
        },
        { enableHighAccuracy: false, timeout: 3000, maximumAge: 300000 }
      );
    });
  }, []);

  useEffect(() => {
    // فحص غير معطل للموقع عند بدء التشغيل
    refreshLocation();
  }, [refreshLocation]);

  return (
    <UserLocationContext.Provider value={{ location, isLoading, error, refreshLocation }}>
      {children}
    </UserLocationContext.Provider>
  );
};

export const useUserLocation = () => useContext(UserLocationContext);