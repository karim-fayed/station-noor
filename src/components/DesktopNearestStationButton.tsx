import React, { useState } from 'react';
import { Navigation, Loader2, MapPin } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { motion } from 'framer-motion';
import { useLocation } from '@/contexts/LocationContext';
import { useToast } from "@/hooks/use-toast";
import { fetchNearestStations } from '@/services/stationService';
import { GasStation } from '@/types/station';
import PermissionsDialog from '@/components/permissions/PermissionsDialog';

interface DesktopNearestStationButtonProps {
  onSelectStation?: (station: GasStation | null) => void;
  stations?: GasStation[];
  className?: string;
}

const DesktopNearestStationButton: React.FC<DesktopNearestStationButtonProps> = ({
  onSelectStation,
  stations = [],
  className = ""
}) => {
  const { language } = useLanguage();
  const { userLocation, isLoadingLocation, getUserLocation } = useLocation();
  const { toast } = useToast();
  const [isLoadingNearest, setIsLoadingNearest] = useState(false);
  const [showPermissionsDialog, setShowPermissionsDialog] = useState(false);

  // دالة لحساب المسافة بين نقطتين
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // نصف قطر الأرض بالكيلومتر
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  // وظيفة البحث عن أقرب محطة
  const findNearestStation = async () => {
    if (!userLocation) {
      toast({
        title: language === 'ar' ? 'تحديد الموقع مطلوب' : 'Location Required',
        description: language === 'ar' ? 'يرجى تحديد موقعك أولاً' : 'Please get your location first',
        variant: 'default',
      });
      return;
    }

    setIsLoadingNearest(true);

    try {
      let nearest: GasStation | null = null;

      // إذا كانت لدينا محطات محلية، نبحث فيها أولاً
      if (stations.length > 0) {
        let minDistance = Infinity;

        stations.forEach(station => {
          if (station.latitude && station.longitude) {
            const distance = calculateDistance(
              userLocation.latitude,
              userLocation.longitude,
              station.latitude,
              station.longitude
            );

            if (distance < minDistance) {
              minDistance = distance;
              nearest = { ...station, distance: distance.toFixed(2) };
            }
          }
        });
      }

      // إذا لم نجد محطة في البيانات المحلية، نبحث في الخادم
      if (!nearest) {
        const nearestStations = await fetchNearestStations(userLocation.latitude, userLocation.longitude, 1);
        if (nearestStations.length > 0) {
          nearest = nearestStations[0];
        }
      }

      if (nearest && onSelectStation) {
        onSelectStation(nearest);
        toast({
          title: language === 'ar' ? 'تم العثور على أقرب محطة' : 'Nearest station found',
          description: language === 'ar'
            ? `أقرب محطة إليك هي ${nearest.name}${nearest.distance ? ` على بُعد ${nearest.distance} كم` : ''}`
            : `Your nearest station is ${nearest.name}${nearest.distance ? ` at ${nearest.distance} km away` : ''}`,
        });
      } else {
        toast({
          title: language === 'ar' ? 'لم يتم العثور على محطات' : 'No stations found',
          description: language === 'ar' ? 'لا توجد محطات قريبة من موقعك' : 'No stations found near your location',
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: language === 'ar' ? 'خطأ في البحث' : 'Search Error',
        description: language === 'ar' ? 'حدث خطأ أثناء البحث عن المحطات' : 'An error occurred while searching for stations',
        variant: 'destructive',
      });
    } finally {
      setIsLoadingNearest(false);
    }
  };

  const handleClick = async () => {
    if (!userLocation) {
      // التحقق من حالة إذن الموقع
      if (navigator.permissions) {
        try {
          const permissionStatus = await navigator.permissions.query({ name: 'geolocation' });
          if (permissionStatus.state === 'denied') {
            // عرض PermissionsDialog إذا كان الإذن مرفوضاً
            setShowPermissionsDialog(true);
            return;
          }
        } catch (error) {
          console.warn('فشل في التحقق من حالة إذن الموقع:', error);
        }
      }
      getUserLocation();
    } else {
      findNearestStation();
    }
  };

  const isLoading = isLoadingLocation || isLoadingNearest;

  return (
    <>
      <motion.button
        whileHover={{ scale: userLocation ? 1.02 : 1, y: userLocation ? -2 : 0 }}
        whileTap={{ scale: userLocation ? 0.98 : 1 }}
        className={`py-3 px-6 rounded-xl shadow-lg transition-all duration-300 relative overflow-hidden flex items-center justify-center gap-2 font-medium ${
          userLocation
            ? "bg-gradient-to-r from-orange-500 to-red-500 text-white hover:shadow-xl"
            : "bg-gray-300 text-gray-500 cursor-not-allowed"
        } ${className}`}
        onClick={handleClick}
        disabled={isLoading || (!userLocation && isLoadingLocation)}
        title={!userLocation ? (language === 'ar' ? 'انقر لتحديد موقعك أولاً' : 'Click to get your location first') : (language === 'ar' ? 'البحث عن أقرب محطة' : 'Find nearest station')}
      >
        {/* خلفية متحركة للزر النشط */}
        {userLocation && (
          <>
            <div className="absolute top-0 left-0 w-16 h-16 bg-white/10 rounded-full -translate-y-8 -translate-x-8"></div>
            <div className="absolute bottom-0 right-0 w-12 h-12 bg-white/10 rounded-full translate-y-6 translate-x-6"></div>
          </>
        )}

        <div className="relative z-10 flex items-center gap-2">
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>{language === 'ar' ? 'جاري البحث...' : 'Searching...'}</span>
            </>
          ) : !userLocation ? (
            <>
              <MapPin className="w-5 h-5" />
              <span>{language === 'ar' ? 'تحديد الموقع' : 'Get Location'}</span>
            </>
          ) : (
            <>
              <Navigation className="w-5 h-5" />
              <span>{language === 'ar' ? 'أقرب محطة' : 'Nearest Station'}</span>
            </>
          )}
        </div>
      </motion.button>

      {/* PermissionsDialog */}
      <PermissionsDialog
        open={showPermissionsDialog}
        onOpenChange={setShowPermissionsDialog}
        onPermissionsGranted={() => {
          setShowPermissionsDialog(false);
          // إعادة محاولة الحصول على الموقع بعد منح الأذونات
          getUserLocation();
        }}
      />
    </>
  );
};

export default DesktopNearestStationButton;
