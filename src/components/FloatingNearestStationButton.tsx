import React, { useState } from 'react';
import { Navigation, Loader2, MapPin } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation } from '@/contexts/LocationContext';
import { useToast } from "@/hooks/use-toast";
import { fetchNearestStations } from '@/services/stationService';
import { GasStation } from '@/types/station';

interface FloatingNearestStationButtonProps {
  onSelectStation?: (station: GasStation | null) => void;
  activeTab?: 'list' | 'map';
  stations?: GasStation[];
  className?: string;
  iconClass?: string;
  /**
   * طريقة تموضع الزر:
   * - "floating": زر عائم ثابت أسفل الشاشة (الوضع الافتراضي للموبايل).
   * - "inline": زر داخل التخطيط العادي (مثلاً أسفل حاوية الخريطة).
   */
  layout?: 'floating' | 'inline';
  /**
   * كلاس اختياري للتحكم في حاوية الزر عندما يكون layout = "inline"
   */
  wrapperClassName?: string;
}

const FloatingNearestStationButton: React.FC<FloatingNearestStationButtonProps> = ({
  onSelectStation,
  activeTab = 'map',
  stations = [],
  className = "relative bg-gradient-to-r from-orange-500 to-red-500 text-white p-4 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 group",
  iconClass = "w-6 h-6",
  layout = 'floating',
  wrapperClassName
}) => {
  const { language } = useLanguage();
  const { userLocation, isLoadingLocation, getUserLocation } = useLocation();
  const { toast } = useToast();
  const [isLoadingNearest, setIsLoadingNearest] = useState(false);
  const [showLocationPrompt, setShowLocationPrompt] = useState(false);

  // دالة لحساب المسافة بين نقطتين
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // نصف قطر الأرض بالكيلومتر
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // وظيفة ذكية للبحث عن أقرب محطة
  const findNearestStation = async () => {
    try {
      setIsLoadingNearest(true);

      let currentLocation = userLocation;

      // إذا لم يكن لدينا موقع، نطلبه أولاً
      if (!currentLocation) {
        await getUserLocation();
        // انتظار قليل للتأكد من تحديث الحالة
        await new Promise(resolve => setTimeout(resolve, 500));
        currentLocation = userLocation;
      }

      // التأكد من وجود الموقع قبل البحث
      if (!currentLocation) {
        setShowLocationPrompt(true);
        setTimeout(() => setShowLocationPrompt(false), 3000);
        return;
      }

      // البحث عن أقرب محطة
      let nearest: GasStation | null = null;

      // إذا كانت لدينا محطات محلية، نبحث فيها أولاً
      if (stations.length > 0) {
        let minDistance = Infinity;

        stations.forEach(station => {
          if (station.latitude && station.longitude) {
            const distance = calculateDistance(
              currentLocation.latitude,
              currentLocation.longitude,
              station.latitude,
              station.longitude
            );

            if (distance < minDistance) {
              minDistance = distance;
              nearest = station;
            }
          }
        });
      }

      // إذا لم نجد محطة في البيانات المحلية، نبحث في الخادم
      if (!nearest) {
        const nearestStations = await fetchNearestStations(currentLocation.latitude, currentLocation.longitude, 1);
        if (nearestStations.length > 0) {
          nearest = nearestStations[0];
        }
      }

      if (nearest) {
        if (onSelectStation) {
          onSelectStation(nearest);
        }

        const tabMessage = activeTab === 'map'
          ? (language === 'ar' ? 'ستظهر على الخريطة' : 'will be shown on the map')
          : (language === 'ar' ? 'ستظهر في القائمة' : 'will be shown in the list');

        toast({
          title: language === 'ar' ? 'تم العثور على أقرب محطة' : 'Nearest station found',
          description: language === 'ar'
            ? `أقرب محطة إليك هي ${nearest.name} - ${tabMessage}`
            : `Your nearest station is ${nearest.name} - ${tabMessage}`,
        });
      } else {
        toast({
          title: language === 'ar' ? 'لم يتم العثور على محطات' : 'No stations found',
          description: language === 'ar' ? 'لم نجد محطات قريبة من موقعك' : 'No stations found near your location',
          variant: 'destructive',
        });
      }
    } catch (error) {
      console.error('Error finding nearest station:', error);
      toast({
        title: language === 'ar' ? 'خطأ في البحث' : 'Search Error',
        description: language === 'ar' ? 'حدث خطأ أثناء البحث عن المحطات' : 'An error occurred while searching for stations',
        variant: 'destructive',
      });
    } finally {
      setIsLoadingNearest(false);
    }
  };

  const handleClick = () => {
    // دائماً استخدم الدالة الذكية
    findNearestStation();
  };

  const isActive = !!userLocation;
  const isLoading = isLoadingLocation || isLoadingNearest;

  // حاوية الزر: نمط عائم افتراضي للموبايل، أو نمط مخصص عند inline
  // نضيف دائماً `relative` حتى تعمل العناصر المطلقة (التلميحات) بشكل صحيح فوق الزر.
  const defaultFloatingWrapper = `relative fixed bottom-[80px] z-50 md:hidden ${language === 'ar' ? 'left-6' : 'left-6'}`;
  const wrapperClasses =
    layout === 'floating'
      ? (wrapperClassName ? `${defaultFloatingWrapper} ${wrapperClassName}` : defaultFloatingWrapper)
      : (`relative ${wrapperClassName || ''}`);

  // إخفاء الزر في تبويب قائمة المحطات
  if (activeTab === 'list') {
    return null;
  }

  return (
    <>
      {/* الزر العائم */}
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{
          delay: 0.7,
          type: "spring",
          stiffness: 260,
          damping: 20
        }}
        className={wrapperClasses}
      >

        <motion.button
          onClick={handleClick}
          whileHover={{ scale: layout === 'inline' ? 1.01 : 1.1, y: layout === 'inline' ? 0 : -3 }}
          whileTap={{ scale: 0.97 }}
          animate={
            layout === 'inline'
              ? undefined
              : {
                  scale: [1, 1.05, 1],
                  opacity: [1, 0.9, 1],
                }
          }
          transition={{
            duration: 2.5,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className={
            layout === 'inline'
              ? 'h-11 px-4 rounded-full bg-gradient-to-r from-[#50266F] to-[#F17B21] text-white font-bold text-xs shadow-md hover:shadow-lg transition-all duration-300 flex items-center justify-center gap-2 relative overflow-visible'
              : `${isActive
                ? 'bg-gradient-to-r from-orange-500 to-red-500'
                : 'bg-gradient-to-r from-[#50266F] to-[#F17B21]'
              } text-white w-14 h-14 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 group relative overflow-visible flex items-center justify-center`
          }
          title={
            !userLocation
              ? (language === 'ar' ? 'انقر لتحديد موقعك أولاً' : 'Click to get your location first')
              : (language === 'ar' ? 'البحث عن أقرب محطة' : 'Find nearest station')
          }
          type="button"
          disabled={isLoading}
        >
          {/* أيقونة متحركة */}
          <motion.div
            animate={isLoading ? { rotate: 360 } : {}}
            transition={{ duration: 1, repeat: isLoading ? Infinity : 0, ease: "linear" }}
          >
            {isLoading ? (
              <Loader2 className={layout === 'inline' ? 'w-4 h-4 animate-spin' : 'w-6 h-6 animate-spin'} />
            ) : !userLocation ? (
              <MapPin className={layout === 'inline' ? 'w-4 h-4' : 'w-6 h-6'} />
            ) : (
              <Navigation className={layout === 'inline' ? 'w-4 h-4' : 'w-6 h-6'} />
            )}
          </motion.div>

          {layout === 'inline' && (
            <span className="truncate">
              {isLoading
                ? (language === 'ar' ? 'جاري تحديد أقرب محطة...' : 'Finding nearest...')
                : !userLocation
                  ? (language === 'ar' ? 'تحديد الموقع وإيجاد أقرب محطة' : 'Find Nearest Station')
                  : (language === 'ar' ? 'أقرب محطة لموقعي' : 'Nearest Station')}
            </span>
          )}

          {/* تأثير الهالة عند الـ hover (للزر الدائري العائم فقط) */}
          {layout !== 'inline' && (
            <motion.div
              className={`absolute inset-0 rounded-full opacity-0 group-hover:opacity-30 transition-opacity duration-300 ${isActive
                ? 'bg-gradient-to-r from-orange-400 to-red-400'
                : 'bg-gradient-to-r from-gray-300 to-gray-400'
                }`}
              animate={{
                scale: [1, 1.15, 1]
              }}
              transition={{
                duration: 2.5,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            />
          )}

          {/* تأثير النبض للزر النشط (للزر الدائري العائم فقط) */}
          {layout !== 'inline' && isActive && !isLoading && (
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-orange-500 to-red-500 rounded-full opacity-75"
              animate={{
                scale: [1, 1.3, 1],
                opacity: [0.75, 0, 0.75]
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            />
          )}

        </motion.button>



        {/* تلميح نصي عند الـ hover */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8, x: language === 'ar' ? 10 : -10 }}
          whileHover={{ opacity: 1, scale: 1, x: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className={`absolute top-1/2 transform -translate-y-1/2 ${language === 'ar' ? 'right-16' : 'left-16'
            } bg-gradient-to-r from-gray-800 to-gray-700 text-white text-sm px-4 py-2 rounded-xl shadow-xl whitespace-nowrap pointer-events-none border border-gray-600`}
        >
          <span className="font-medium">
            {!userLocation
              ? (language === 'ar' ? 'تحديد الموقع' : 'Get Location')
              : (language === 'ar' ? 'أقرب محطة' : 'Nearest Station')
            }
          </span>
          {/* سهم التلميح */}
          <div
            className={`absolute top-1/2 transform -translate-y-1/2 w-3 h-3 bg-gradient-to-br from-gray-800 to-gray-700 rotate-45 ${language === 'ar' ? '-left-1.5' : '-right-1.5'
              } border-r border-b border-gray-600`}
          />
        </motion.div>

        {/* رسالة تحديد الموقع */}
        <AnimatePresence>
          {showLocationPrompt && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 10 }}
              className="absolute -top-24 left-1/2 -translate-x-1/2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white text-sm px-4 py-2 rounded-xl shadow-xl whitespace-nowrap"
            >
              <span className="font-medium">
                {language === 'ar' ? 'يجب تحديد موقعك أولاً!' : 'Please get your location first!'}
              </span>
              {/* سهم التلميح */}
              <div
                className="absolute top-full left-1/2 -translate-x-1/2 w-3 h-3 bg-gradient-to-br from-yellow-500 to-orange-500 rotate-45 transform -translate-y-1.5"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </>
  );
};

export default FloatingNearestStationButton;
