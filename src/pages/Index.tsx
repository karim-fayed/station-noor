import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import Header from "@/components/Header";
import OptimizedLoading from "@/components/ui/optimized-loading";
import FloatingQuickTipsButton from "@/components/FloatingQuickTipsButton";
import FloatingNearestStationButton from "@/components/FloatingNearestStationButton";
import FloatingMenuButton from "@/components/FloatingMenuButton";
import LocationPermissionDialog from "@/components/LocationPermissionDialog";
import WelcomeMessage from "@/components/WelcomeMessage";
import WelcomeCleanup from "@/components/WelcomeCleanup";

// Direct import of FastMapLoader eliminates double-lazy network waterfall on first load
import FastMapLoader from "@/components/map/FastMapLoader";
const GasStationList = lazy(() => import("@/components/GasStationList"));
const NotificationPermissionModal = lazy(() => import("@/components/NotificationPermissionModal"));
const LiveNavigationOverlay = lazy(() => import("@/components/navigation/LiveNavigationOverlay"));
const StationArrivalModal = lazy(() => import("@/components/navigation/StationArrivalModal"));

import { GasStation } from "@/types/station";
import { fetchStations, getCachedStations } from "@/services/stationService";
import { motion } from "framer-motion";
import { useLanguage } from "@/i18n/LanguageContext";
import { analyticsService } from "@/services/analyticsTrackingService";
import { MapPin, ListFilter, Fuel, Compass } from "lucide-react";
import { navigationGeofenceService } from "@/services/navigationGeofenceService";

const Index = () => {
  // الحالات (States) - تحميل فوري من الكاش المحلي بدون أي تأخير (0ms)
  const [selectedStation, setSelectedStation] = useState<GasStation | null>(null);
  const { language, t } = useLanguage();
  const [stations, setStations] = useState<GasStation[]>(() => getCachedStations() || []);
  const [displayedStationsCount, setDisplayedStationsCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'list' | 'map'>('map');
  const locationInitializedRef = useRef<boolean>(false);

  // حالة نافذة الوصول والتقييم الجغرافي التلقائي
  const [arrivalModalData, setArrivalModalData] = useState<{
    open: boolean;
    station: GasStation | null;
    isVerified: boolean;
    distanceMeters?: number | null;
  }>({
    open: false,
    station: null,
    isVerified: false,
    distanceMeters: null,
  });

  // الاستماع لحدث الوصول التلقائي عند دخول النطاق الجغرافي للمحطة (Geofence Arrival)
  useEffect(() => {
    const unsubscribe = navigationGeofenceService.onArrival((station, distance) => {
      // إغلاق أي نافذة محطة مفتوحة على الفور لمنع تراكم وتداخل النوافذ
      setSelectedStation(null);
      setArrivalModalData({
        open: true,
        station,
        isVerified: true,
        distanceMeters: distance,
      });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // تنظيف شامل لرسائل الترحيب القديمة - يتم تنفيذه مرة واحدة عند التحميل الأول
  useEffect(() => {
    const cleanupKey = 'cleanup-performed-v1';
    if (localStorage.getItem(cleanupKey)) return;

    const cleanupOldWelcomeMessages = () => {
      const keysToRemove = [
        'map-welcome-seen', 'welcome-message-seen', 'welcome_shown',
        'map_welcome_shown', 'stations_welcome_shown', 'first_visit_welcome',
        'app_welcome_message', 'welcome-toast-shown', 'map-intro-shown', 'stations-intro-shown'
      ];

      keysToRemove.forEach(key => localStorage.removeItem(key));

      // تنظيف DOM من أي رسائل قديمة بتأخير بسيط
      setTimeout(() => {
        const keywords = ['مرحباً بك في خريطة المحطات', 'Welcome to the Stations Map'];
        document.querySelectorAll('.fixed, .absolute, .toast').forEach(el => {
          if (keywords.some(k => el.textContent?.includes(k))) el.remove();
        });
      }, 1000);

      localStorage.setItem(cleanupKey, 'true');
    };

    cleanupOldWelcomeMessages();
  }, []);

  // جلب وتحديث بيانات المحطات في الخلفية (Stale-While-Revalidate)
  useEffect(() => {
    let isMounted = true;
    const loadStations = async () => {
      try {
        const data = await fetchStations();
        if (isMounted) {
          setStations(data);
          setError(null);
        }
      } catch (err) {
        console.error("Error loading stations:", err);
        if (isMounted && stations.length === 0) {
          setError(t('home', 'loadingError'));
        }
      }
    };

    loadStations();
    return () => { isMounted = false; };
  }, [language, t]);

  // تغيير المحطة المحددة
  const handleSelectStation = (station: GasStation | null) => {
    setSelectedStation(station);

    // Track click event (if station is not null)
    if (station) {
      try {
        analyticsService.trackStationClick(station);
      } catch (error) {
        console.debug('[Analytics] Station click tracking failed:', error);
      }
    }
  };

  // دالة للتعامل مع زر أقرب محطة
  const handleNearestStation = (station: GasStation | null) => {
    if (station) {
      setSelectedStation(station);
      // إذا كان التبويب النشط هو القائمة، نبقى في القائمة
      // إذا كان التبويب النشط هو الخريطة، نبقى في الخريطة
      // المحطة ستظهر في التبويب النشط الحالي
    }
  };

  // إضافة صوت عند التفاعل
  const playSound = () => {
    const audio = new Audio('/click-sound.mp3');
    audio.play();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="min-h-[100dvh] flex flex-col"
    >
      <WelcomeCleanup />
      <Toaster />
      <LocationPermissionDialog />
      <WelcomeMessage />
      <Header />
      <main className="flex-grow flex flex-col w-full max-w-none px-2 pt-1.5 pb-3 md:px-5 md:pt-2 md:pb-2">
        {error ? (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-md text-center">
            {error}
          </div>
        ) : (
          <div className="w-full flex-1 flex flex-col p-0 sm:p-2">
            {/* ===== شريط التبديل والإحصائيات المدمج في صف واحد ===== */}
            <div className="bg-white/90 backdrop-blur-md border border-purple-100/80 shadow-sm rounded-2xl p-1.5 sm:p-2 mb-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5 sm:gap-2">
              {/* مبدّل العرض المتحرك (Animated Segmented Pill Switcher) */}
              <div className="bg-slate-100/90 p-1 rounded-xl grid grid-cols-2 lg:inline-flex lg:items-center gap-1 w-full lg:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playSound();
                    setActiveTab('map');
                  }}
                  className={`relative z-10 px-4 py-2 rounded-lg text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-colors ${
                    activeTab === 'map' ? 'text-white' : 'text-slate-600 hover:text-[#50266F]'
                  }`}
                >
                  {activeTab === 'map' && (
                    <motion.div
                      layoutId="visitorActiveTabPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#50266F] to-[#F17B21] shadow-md -z-10"
                    />
                  )}
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>{t('home', 'map')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playSound();
                    setActiveTab('list');
                  }}
                  className={`relative z-10 px-4 py-2 rounded-lg text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-colors ${
                    activeTab === 'list' ? 'text-white' : 'text-slate-600 hover:text-[#50266F]'
                  }`}
                >
                  {activeTab === 'list' && (
                    <motion.div
                      layoutId="visitorActiveTabPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#50266F] to-[#F17B21] shadow-md -z-10"
                    />
                  )}
                  <ListFilter className="w-4 h-4 shrink-0" />
                  <span>{t('home', 'stationsList')}</span>
                </button>
              </div>

              {/* الشارات الإحصائية الثلاث المدمجة (Smart Compact KPIs) */}
              <div className="grid grid-cols-3 lg:flex lg:items-center gap-1 sm:gap-2.5 w-full lg:w-auto">
                {/* 1. إجمالي التغطية */}
                <div className="flex items-center justify-center lg:justify-start gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl bg-purple-50/70 border border-purple-100/80 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-white text-[#50266F] flex items-center justify-center shadow-2xs shrink-0 hidden sm:flex">
                    <Fuel className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex flex-col sm:flex-row items-center sm:items-baseline gap-0.5 sm:gap-1.5 min-w-0 text-center">
                    <span className="text-xs sm:text-base font-black font-mono text-[#50266F] leading-none">
                      {displayedStationsCount ?? stations.length}
                    </span>
                    <span className="text-[10px] sm:text-xs font-bold text-slate-600 truncate max-w-full">
                      {language === 'ar' ? 'محطة متاحة' : 'Stations'}
                    </span>
                  </div>
                </div>

                {/* 2. الانتشار الجغرافي */}
                <div className="flex items-center justify-center lg:justify-start gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl bg-orange-50/70 border border-orange-100/80 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-white text-[#F17B21] flex items-center justify-center shadow-2xs shrink-0 hidden sm:flex">
                    <Compass className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex flex-col sm:flex-row items-center sm:items-baseline gap-0.5 sm:gap-1.5 min-w-0 text-center">
                    <span className="text-xs sm:text-base font-black font-mono text-[#F17B21] leading-none">
                      {new Set(stations.map((s) => s.region).filter(Boolean)).size || 41}
                    </span>
                    <span className="text-[10px] sm:text-xs font-bold text-slate-600 truncate max-w-full">
                      {language === 'ar' ? 'مدينة ومحافظة' : 'Cities'}
                    </span>
                  </div>
                </div>

                {/* 3. حالة التشغيل */}
                <div className="flex items-center justify-center lg:justify-start gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl bg-emerald-50/70 border border-emerald-100/80 min-w-0">
                  <span className="relative flex h-2 w-2 sm:h-2.5 sm:w-2.5 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 sm:h-2.5 sm:w-2.5 bg-emerald-500"></span>
                  </span>
                  <div className="flex flex-col sm:flex-row items-center sm:items-baseline gap-0.5 sm:gap-1.5 min-w-0 text-center">
                    <span className="text-xs sm:text-base font-black font-mono text-emerald-600 leading-none">
                      24/7
                    </span>
                    <span className="text-[10px] sm:text-xs font-bold text-slate-600 truncate max-w-full">
                      {language === 'ar' ? 'تحديث فوري' : 'Live'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ===== قسم إدارة الإشعارات ===== */}
            <Suspense fallback={null}>
              <NotificationPermissionModal />
            </Suspense>

            {/* محتوى التبويب النشط */}
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden p-1.5"
            >
              {activeTab === 'map' ? (
                <FastMapLoader
                  selectedStation={selectedStation}
                  onSelectStation={handleSelectStation}
                  stations={stations}
                  initBackgroundLocation={!locationInitializedRef.current}
                  onLocationInitialized={() => {
                    locationInitializedRef.current = true;
                  }}
                  onDisplayedCountChange={setDisplayedStationsCount}
                />
              ) : (
                <Suspense fallback={<OptimizedLoading message="جاري تحميل قائمة المحطات..." />}>
                  <GasStationList
                    stations={stations}
                    onSelectStation={handleSelectStation}
                    selectedStation={selectedStation}
                  />
                </Suspense>
              )}
            </motion.div>

            {/* صف أزرار "أقرب محطة" و "واتساب" أسفل الخريطة على الجوال */}
            {activeTab === 'map' && (
              <div className="mt-2.5 flex items-center justify-between gap-2.5 md:hidden">
                <FloatingNearestStationButton
                  onSelectStation={handleNearestStation}
                  activeTab={activeTab}
                  stations={stations}
                  layout="inline"
                  wrapperClassName="flex justify-start"
                />

                <div className="flex-shrink-0">
                  <a
                    aria-label={language === 'ar' ? "تحدث معنا على واتساب" : "Chat on WhatsApp"}
                    href="https://wa.me/966500702080"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center bg-[#25D366] text-white w-14 h-14 rounded-full shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
                  >
                    <div className="relative">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 448 512"
                        className="w-8 h-8 fill-current"
                      >
                        <path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z" />
                      </svg>
                      <div className="absolute inset-0 bg-white rounded-full blur-md opacity-20 animate-pulse"></div>
                    </div>
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className={`bg-gradient-to-r from-noor-purple to-noor-orange text-white py-2 md:py-2 t-16`}>
        <div className="container mx-auto text-center">
          <p>
            {language === 'ar'
              ? '© 2025 محطات نور خوي. جميع الحقوق محفوظة.'
              : '© 2025 Noor Khoy Stations. All rights reserved.'}
          </p>
        </div>
      </footer>

      {/* شريط الملاحة الحية المباشرة ونظام التحقق الجغرافي Geofence */}
      {!arrivalModalData.open && (
        <Suspense fallback={null}>
          <LiveNavigationOverlay
            onArrivalTrigger={() => {
              const currentNav = navigationGeofenceService.getState();
              if (currentNav.targetStation) {
                const verifiedCheck = navigationGeofenceService.manualVerifyArrival(currentNav.targetStation);
                setSelectedStation(null);
                setArrivalModalData({
                  open: true,
                  station: currentNav.targetStation,
                  isVerified: verifiedCheck.isVerified,
                  distanceMeters: verifiedCheck.distanceMeters ?? (currentNav.distanceMeters || null),
                });
              }
            }}
          />
        </Suspense>
      )}

      {/* نافذة التقييم التفاعلية والإبلاغ عن المشكلات عند الوصول أو بطلب العميل */}
      {arrivalModalData.station && (
        <Suspense fallback={null}>
          <StationArrivalModal
            open={arrivalModalData.open}
            onClose={() => {
              setArrivalModalData(prev => ({ ...prev, open: false }));
              navigationGeofenceService.stopNavigation();
            }}
            station={arrivalModalData.station}
            isVerifiedArrival={arrivalModalData.isVerified}
            distanceMeters={arrivalModalData.distanceMeters}
          />
        </Suspense>
      )}
    </motion.div >
  );
};

export default Index;
