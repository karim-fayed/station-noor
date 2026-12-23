import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { GasStation } from '@/types/station';
import { useLanguage } from '@/i18n/LanguageContext';
import { useLocation } from '@/contexts/LocationContext';
import { useToast } from "@/hooks/use-toast";
import { fetchNearestStations } from '@/services/stationService';
import { Button } from '@/components/ui/button';
import { MapPin, Loader2, Navigation } from 'lucide-react';

interface DesktopMapControlsProps {
  onSelectStation?: (station: GasStation | null) => void;
  stations?: GasStation[];
  className?: string;
}

const DesktopMapControls: React.FC<DesktopMapControlsProps> = ({
  onSelectStation,
  stations = [],
  className,
}) => {
  const { language } = useLanguage();
  const { userLocation, isLoadingLocation, getUserLocation } = useLocation();
  const { toast } = useToast();
  const [isSearching, setIsSearching] = useState(false);

  const handleSmartLocationAction = async () => {
    try {
      setIsSearching(true);

      let currentLocation = userLocation;

      // إذا لم يكن لدينا موقع، نطلبه أولاً
      if (!currentLocation) {
        await requestLocationWithBetterHandling();
        // الحصول على الموقع المحدث
        currentLocation = userLocation;
      }

      // التأكد من وجود الموقع قبل البحث
      if (currentLocation) {
        await findAndSelectNearestStation({
          lat: currentLocation.latitude,
          lng: currentLocation.longitude
        });
      } else {
        toast({
          title: language === 'ar' ? 'خطأ' : 'Error',
          description: language === 'ar' ? 'لم يتم تحديد الموقع بعد' : 'Location not determined yet',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Error in smart location action:', error);
      toast({
        title: language === 'ar' ? 'خطأ' : 'Error',
        description: language === 'ar' ? 'حدث خطأ أثناء تحديد الموقع أو البحث عن المحطات' : 'Error occurred while locating or searching for stations',
        variant: 'destructive'
      });
    } finally {
      setIsSearching(false);
    }
  };

  const requestLocationWithBetterHandling = async () => {
    try {
      // استخدام دالة getUserLocation من LocationContext
      await getUserLocation();

      // انتظار قليل للتأكد من تحديث الحالة
      await new Promise(resolve => setTimeout(resolve, 500));

      return userLocation;
    } catch (error) {
      console.error('Error getting location:', error);
      throw error;
    }
  };

  const findAndSelectNearestStation = async (location: { lat: number; lng: number }) => {
    try {
      // البحث عن أقرب محطة
      const nearestStations = await fetchNearestStations(location.lat, location.lng, 1);

      if (nearestStations && nearestStations.length > 0) {
        const nearestStation = nearestStations[0];
        onSelectStation?.(nearestStation);

        toast({
          title: language === 'ar' ? 'تم العثور على أقرب محطة' : 'Nearest Station Found',
          description: language === 'ar'
            ? `أقرب محطة: ${nearestStation.name}`
            : `Nearest station: ${nearestStation.name}`,
          variant: 'default'
        });
      } else {
        toast({
          title: language === 'ar' ? 'لم يتم العثور على محطات' : 'No Stations Found',
          description: language === 'ar'
            ? 'لم يتم العثور على محطات قريبة من موقعك'
            : 'No stations found near your location',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Error finding nearest station:', error);
      toast({
        title: language === 'ar' ? 'خطأ في البحث' : 'Search Error',
        description: language === 'ar'
          ? 'حدث خطأ أثناء البحث عن أقرب محطة'
          : 'Error occurred while searching for nearest station',
        variant: 'destructive'
      });
    }
  };

  const getButtonText = () => {
    if (isLoadingLocation || isSearching) {
      return language === 'ar' ? 'جاري العمل...' : 'Working...';
    }

    if (!userLocation) {
      return language === 'ar' ? 'تحديد الموقع وإيجاد أقرب محطة' : 'Get Location & Find Nearest Station';
    }

    return language === 'ar' ? 'إيجاد أقرب محطة' : 'Find Nearest Station';
  };

  const getButtonIcon = () => {
    if (isLoadingLocation || isSearching) {
      return <Loader2 className="w-5 h-5 animate-spin" />;
    }

    if (!userLocation) {
      return <MapPin className="w-5 h-5" />;
    }

    return <Navigation className="w-5 h-5" />;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className={className ?? "flex justify-center mt-4 px-4"}
    >
      {/* زر ذكي موحد */}
      <motion.div
        whileHover={{ scale: 1.02, y: -2 }}
        whileTap={{ scale: 0.98 }}
        className="pointer-events-auto w-fit max-w-md"
      >
        <Button
          onClick={handleSmartLocationAction}
          disabled={isLoadingLocation || isSearching}
          className="w-full py-3 px-6 rounded-full shadow-xl transition-all duration-300 relative overflow-hidden flex items-center justify-center gap-3 font-bold bg-gradient-to-r from-[#50266F] to-[#F17B21] hover:opacity-95 text-white border border-white/30 hover:shadow-2xl"
          title={language === 'ar' ? 'تحديد الموقع والعثور على أقرب محطة' : 'Get location and find nearest station'}
        >
          {/* خلفية متحركة */}
          <div className="absolute top-0 left-0 w-16 h-16 bg-white/10 rounded-full -translate-y-8 -translate-x-8"></div>
          <div className="absolute bottom-0 right-0 w-12 h-12 bg-white/10 rounded-full translate-y-6 translate-x-6"></div>

          <div className="relative z-10 flex items-center gap-3">
            {getButtonIcon()}
            <span className="text-sm md:text-base">{getButtonText()}</span>
          </div>
        </Button>
      </motion.div>
    </motion.div>
  );
};

export default DesktopMapControls;
