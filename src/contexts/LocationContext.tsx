import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";

// ضمان تحميل React
const { createContext: reactCreateContext } = React;

interface LocationData {
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp?: number;
}

interface LocationContextType {
  userLocation: LocationData | null;
  isLoadingLocation: boolean;
  hasLocationPermission: boolean;
  locationError: string | null;
  getUserLocation: () => Promise<void>;
  clearLocation: () => void;
  requestLocationPermission: () => Promise<boolean>;
}

const LocationContext = reactCreateContext<LocationContextType>({} as LocationContextType);

interface LocationProviderProps {
  children: ReactNode;
}

const LOCATION_STORAGE_KEY = 'user_location_data';
const PERMISSION_STORAGE_KEY = 'location_permission_granted';

export const LocationProvider: React.FC<LocationProviderProps> = ({ children }) => {
  const [userLocation, setUserLocation] = useState<LocationData | null>(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const { toast } = useToast();
  const { language } = useLanguage();

  // تحميل البيانات المحفوظة عند بدء التطبيق
  useEffect(() => {
    loadSavedLocationData();
    checkLocationPermission();
  }, []);

  // محاولة تحديد الموقع تلقائياً إذا كانت الصلاحية ممنوحة مسبقاً (مع دعم Safari)
  useEffect(() => {
    const autoGetLocation = async () => {
      const savedPermission = localStorage.getItem(PERMISSION_STORAGE_KEY);
      if (savedPermission === 'true' && !userLocation && !isLoadingLocation) {
        try {
          if (!navigator.geolocation) return;

          // التحقق من البروتوكول
          const isSecureContext = typeof window !== 'undefined' &&
            (window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost');
          if (!isSecureContext) {
            console.log('Auto location detection skipped: requires HTTPS');
            return;
          }

          setIsLoadingLocation(true);

          navigator.geolocation.getCurrentPosition(
            (position) => {
              const { latitude, longitude, accuracy } = position.coords;
              const locationData: LocationData = {
                latitude,
                longitude,
                accuracy,
                timestamp: Date.now()
              };

              setUserLocation(locationData);
              setHasLocationPermission(true);
              setLocationError(null);
              saveLocationData(locationData);
              setIsLoadingLocation(false);

              console.log('Auto location detection successful');
            },
            (error) => {
              setIsLoadingLocation(false);
              console.log('Auto location detection failed:', error.message);

              // إذا تم رفض الإذن، احذف الصلاحية المحفوظة
              if (error.code === error.PERMISSION_DENIED) {
                localStorage.removeItem(PERMISSION_STORAGE_KEY);
                setHasLocationPermission(false);
              }
            },
            {
              enableHighAccuracy: false, // استخدام دقة أقل للتحديد التلقائي
              timeout: 3500, // مهلة سريعة لا تعطل تجربة المستخدم
              maximumAge: 900000 // 15 دقيقة للتحديد التلقائي
            }
          );
        } catch (error) {
          console.log('Auto location detection failed:', error);
          setIsLoadingLocation(false);
        }
      }
    };

    // تأخير أطول للسماح للمكونات بالتحميل وتجنب مشاكل Safari
    const timer = setTimeout(autoGetLocation, 2000);
    return () => clearTimeout(timer);
  }, [userLocation, isLoadingLocation]);

  // تحميل بيانات الموقع المحفوظة
  const loadSavedLocationData = () => {
    try {
      const savedLocation = localStorage.getItem(LOCATION_STORAGE_KEY);
      const savedPermission = localStorage.getItem(PERMISSION_STORAGE_KEY);

      if (savedLocation) {
        const locationData = JSON.parse(savedLocation);
        // التحقق من أن البيانات ليست قديمة جداً (أكثر من 24 ساعة)
        const now = Date.now();
        const locationAge = now - (locationData.timestamp || 0);
        const maxAge = 24 * 60 * 60 * 1000; // 24 ساعة

        if (locationAge < maxAge) {
          setUserLocation(locationData);
        } else {
          // إزالة البيانات القديمة
          localStorage.removeItem(LOCATION_STORAGE_KEY);
        }
      }

      if (savedPermission === 'true') {
        setHasLocationPermission(true);
      }
    } catch (error) {
      console.error('Error loading saved location data:', error);
    }
  };

  // حفظ بيانات الموقع
  const saveLocationData = (location: LocationData) => {
    try {
      const locationWithTimestamp = {
        ...location,
        timestamp: Date.now()
      };
      localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(locationWithTimestamp));
      localStorage.setItem(PERMISSION_STORAGE_KEY, 'true');
    } catch (error) {
      console.error('Error saving location data:', error);
    }
  };

  // التحقق من صلاحية الموقع مع دعم Safari
  const checkLocationPermission = async () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by this browser');
      return;
    }

    // التحقق من البروتوكول - Safari يتطلب HTTPS للأرقام الـ IP
    const isIP = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(location.hostname);
    const isSecureContext = typeof window !== 'undefined' &&
      (window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost');

    // كشف Safari/iOS
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;

    if (!isSecureContext) {
      console.warn('Geolocation requires HTTPS or localhost');
      let errorMsg = language === 'ar'
        ? 'تحديد الموقع يتطلب اتصال آمن (HTTPS)'
        : 'Geolocation requires secure connection (HTTPS)';

      if (isIP && (isSafari || isIOS)) {
        errorMsg = language === 'ar'
          ? '⚠️ متصفح سفاري يتطلب HTTPS لاستخدام الموقع عبر عنوان IP. يرجى استخدام localhost أو HTTPS.'
          : '⚠️ Safari requires HTTPS for geolocation on IP addresses. Please use localhost or HTTPS.';
      }

      setLocationError(errorMsg);
      return;
    }

    try {
      // Safari لا يدعم permissions.query لتحديد الموقع بشكل جيد، نتجاوزه
      if (isSafari || isIOS) {
        console.log('Safari detected, skipping permissions API check');
        return;
      }

      // التحقق من حالة الصلاحية (إذا كان متاحاً)
      if ('permissions' in navigator && navigator.permissions.query) {
        try {
          const permission = await navigator.permissions.query({ name: 'geolocation' });

          if (permission.state === 'granted') {
            setHasLocationPermission(true);
            setLocationError(null);
          } else if (permission.state === 'denied') {
            setHasLocationPermission(false);
            setLocationError('Location access denied');
          }

          // مراقبة تغييرات الصلاحية
          permission.addEventListener('change', () => {
            if (permission.state === 'granted') {
              setHasLocationPermission(true);
              setLocationError(null);
            } else if (permission.state === 'denied') {
              setHasLocationPermission(false);
              setLocationError('Location access denied');
              clearLocation();
            }
          });
        } catch (permissionError) {
          // Safari قد لا يدعم permissions API
          console.log('Permissions API not fully supported, will check on first request');
        }
      } else {
        // Safari أو متصفحات أخرى قد لا تدعم permissions API
        console.log('Permissions API not available, will check on first request');
      }
    } catch (error) {
      console.error('Error checking location permission:', error);
    }
  };

  // طلب صلاحية الموقع مع دعم Safari
  const requestLocationPermission = async (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        setLocationError('Geolocation is not supported');
        resolve(false);
        return;
      }

      // التحقق من البروتوكول
      const isIP = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(location.hostname);
      const isSecureContext = typeof window !== 'undefined' &&
        (window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost');

      const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;

      if (!isSecureContext) {
        let errorMsg = language === 'ar'
          ? 'تحديد الموقع يتطلب اتصال آمن (HTTPS)'
          : 'Geolocation requires secure connection (HTTPS)';

        if (isIP && (isSafari || isIOS)) {
          errorMsg = language === 'ar'
            ? '⚠️ سفاري يتطلب HTTPS لاستخدام الموقع عبر IP. يرجى استخدام localhost أو HTTPS.'
            : '⚠️ Safari requires HTTPS for geolocation on IP addresses. Please use localhost or HTTPS.';
        }

        setLocationError(errorMsg);
        toast({
          title: language === 'ar' ? 'اتصال آمن مطلوب' : 'Secure Connection Required',
          description: errorMsg,
          variant: 'destructive',
        });
        resolve(false);
        return;
      }

      // محاولة الحصول على الموقع لطلب الصلاحية
      navigator.geolocation.getCurrentPosition(
        () => {
          setHasLocationPermission(true);
          setLocationError(null);
          localStorage.setItem(PERMISSION_STORAGE_KEY, 'true');
          resolve(true);
        },
        (error) => {
          setHasLocationPermission(false);
          let errorMessage = 'Error getting location permission';

          switch (error.code) {
            case error.PERMISSION_DENIED:
              errorMessage = 'Location access denied by user';
              break;
            case error.POSITION_UNAVAILABLE:
              errorMessage = 'Location information unavailable';
              break;
            case error.TIMEOUT:
              errorMessage = 'Location request timeout';
              break;
          }

          setLocationError(errorMessage);
          resolve(false);
        },
        {
          timeout: 10000,
          enableHighAccuracy: false, // استخدام دقة أقل للتوافق مع Safari
          maximumAge: 300000 // 5 دقائق
        }
      );
    });
  };

  // الحصول على موقع المستخدم مع دعم Safari المحسن
  const getUserLocation = async (): Promise<void> => {
    if (!navigator.geolocation) {
      const errorMsg = language === 'ar' ? 'المتصفح لا يدعم تحديد الموقع' : 'Browser does not support geolocation';
      setLocationError(errorMsg);
      toast({
        title: language === 'ar' ? 'خطأ' : 'Error',
        description: errorMsg,
        variant: 'destructive',
      });
      return;
    }

    // التحقق من البروتوكول
    const isSecureContext = typeof window !== 'undefined' &&
      (window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost');

    if (!isSecureContext) {
      const errorMsg = language === 'ar'
        ? 'تحديد الموقع يتطلب اتصال آمن (HTTPS)'
        : 'Location services require a secure connection (HTTPS)';
      setLocationError(errorMsg);

      // عرض رسالة مع خيارات بديلة
      toast({
        title: language === 'ar' ? '🔒 اتصال آمن مطلوب' : '🔒 Secure Connection Required',
        description: language === 'ar'
          ? 'تحديد الموقع يتطلب استخدام بروتوكول HTTPS لضمان خصوصيتك وأمان بياناتك.'
          : 'Location tracking requires HTTPS to ensure your privacy and data security.',
        variant: 'destructive',
      });

      // إظهار رسالة إضافية مع الحلول
      setTimeout(() => {
        toast({
          title: language === 'ar' ? '💡 نصيحة' : '💡 Tip',
          description: language === 'ar'
            ? 'تأكد من أن الرابط يبدأ بـ https:// في شريط العنوان وتصاريح الموقع مفعلة.'
            : 'Make sure the URL starts with https:// and site permissions are enabled.',
          variant: 'default',
        });
      }, 3000);

      return;
    }

    setIsLoadingLocation(true);
    setLocationError(null);

    // إظهار رسالة تشجيعية للمستخدم
    toast({
      title: language === 'ar' ? 'جاري تحديد موقعك' : 'Getting your location',
      description: language === 'ar'
        ? 'يرجى السماح بالوصول إلى موقعك في المتصفح'
        : 'Please allow location access in your browser',
    });

    return new Promise((resolve, reject) => {
      // خيارات محسنة للتوافق مع Safari
      const options = {
        enableHighAccuracy: true, // استخدام دقة عالية أولاً
        timeout: 15000, // مهلة معقولة
        maximumAge: 300000 // 5 دقائق
      };

      // محاولة أولى بدقة عالية
      const locationTimeout = setTimeout(() => {
        console.log('Location request timeout, trying fallback...');
      }, 10000);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          clearTimeout(locationTimeout);
          const { latitude, longitude, accuracy } = position.coords;
          const locationData: LocationData = {
            latitude,
            longitude,
            accuracy,
            timestamp: Date.now()
          };

          setUserLocation(locationData);
          setHasLocationPermission(true);
          setLocationError(null);
          saveLocationData(locationData);
          localStorage.setItem(PERMISSION_STORAGE_KEY, 'true'); // حفظ الصلاحية
          setIsLoadingLocation(false);

          toast({
            title: language === 'ar' ? 'تم تحديد موقعك' : 'Location detected',
            description: language === 'ar'
              ? `تم تحديد موقعك بدقة ${accuracy?.toFixed(0)} متر`
              : `Location detected with ${accuracy?.toFixed(0)}m accuracy`,
          });

          resolve();
        },
        (error) => {
          clearTimeout(locationTimeout);
          // إذا فشلت المحاولة الأولى، جرب بخيارات مختلفة
          console.log('First location attempt failed, trying with different options:', error);

          const fallbackOptions = {
            enableHighAccuracy: false, // استخدام دقة أقل في المحاولة الثانية
            timeout: 20000,
            maximumAge: 600000 // 10 دقائق
          };

          navigator.geolocation.getCurrentPosition(
            (position) => {
              const { latitude, longitude, accuracy } = position.coords;
              const locationData: LocationData = {
                latitude,
                longitude,
                accuracy,
                timestamp: Date.now()
              };

              setUserLocation(locationData);
              setHasLocationPermission(true);
              setLocationError(null);
              saveLocationData(locationData);
              localStorage.setItem(PERMISSION_STORAGE_KEY, 'true'); // حفظ الصلاحية
              setIsLoadingLocation(false);

              toast({
                title: language === 'ar' ? 'تم تحديد موقعك' : 'Location detected',
                description: language === 'ar'
                  ? `تم تحديد موقعك بدقة ${accuracy?.toFixed(0)} متر`
                  : `Location detected with ${accuracy?.toFixed(0)}m accuracy`,
              });

              resolve();
            },
            (finalError) => {
              setIsLoadingLocation(false);
              let errorMessage = language === 'ar' ? 'حدث خطأ في تحديد الموقع' : 'Error getting location';

              switch (finalError.code) {
                case finalError.PERMISSION_DENIED:
                  errorMessage = language === 'ar' ? 'تم رفض الإذن لتحديد الموقع' : 'Location access denied';
                  setHasLocationPermission(false);
                  localStorage.removeItem(PERMISSION_STORAGE_KEY);
                  break;
                case finalError.POSITION_UNAVAILABLE:
                  errorMessage = language === 'ar' ? 'معلومات الموقع غير متاحة' : 'Location information unavailable';
                  break;
                case finalError.TIMEOUT:
                  errorMessage = language === 'ar' ? 'انتهت مهلة طلب تحديد الموقع' : 'Location request timeout';
                  break;
              }

              setLocationError(errorMessage);
              toast({
                title: language === 'ar' ? 'خطأ في تحديد الموقع' : 'Location Error',
                description: errorMessage,
                variant: 'destructive',
              });

              reject(finalError);
            },
            fallbackOptions
          );
        },
        options
      );
    });
  };

  // مسح بيانات الموقع
  const clearLocation = () => {
    setUserLocation(null);
    setHasLocationPermission(false);
    setLocationError(null);
    localStorage.removeItem(LOCATION_STORAGE_KEY);
    localStorage.removeItem(PERMISSION_STORAGE_KEY);
  };

  const value: LocationContextType = {
    userLocation,
    isLoadingLocation,
    hasLocationPermission,
    locationError,
    getUserLocation,
    clearLocation,
    requestLocationPermission,
  };

  return (
    <LocationContext.Provider value={value}>
      {children}
    </LocationContext.Provider>
  );
};

export const useLocation = (): LocationContextType => {
  const context = useContext(LocationContext);
  if (!context || !context.getUserLocation) {
    throw new Error('useLocation must be used within a LocationProvider');
  }
  return context;
};
