
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, MapPin, Navigation } from "lucide-react";
import { useLocation } from '@/contexts/LocationContext';
import { useToast } from "@/hooks/use-toast";
import { fetchNearestStations } from '@/services/stationService';
import { GasStation } from '@/types/station';

interface MapControlsProps {
  onSelectStation?: (station: GasStation | null) => void;
  texts: {
    getLocation: string;
    findNearest: string;
  };
  language: 'ar' | 'en';
}

const MapControls: React.FC<MapControlsProps> = ({
  onSelectStation,
  texts,
  language
}) => {
  const { userLocation, isLoadingLocation, getUserLocation } = useLocation();
  const { toast } = useToast();
  const [isLoadingNearest, setIsLoadingNearest] = useState(false);

  // وظيفة البحث عن أقرب محطة
  const findNearestStation = async () => {
    if (!userLocation) {
      toast({
        title: language === 'ar' ? 'تنبيه' : 'Notice',
        description: language === 'ar' ? 'يجب تحديد موقعك أولاً' : 'Please get your location first',
        variant: 'default',
      });
      return;
    }

    setIsLoadingNearest(true);

    try {
      const nearestStations = await fetchNearestStations(userLocation.latitude, userLocation.longitude, 1);

      if (nearestStations.length > 0) {
        const nearest = nearestStations[0];
        if (onSelectStation) {
          onSelectStation(nearest);
        }

        toast({
          title: language === 'ar' ? 'تم العثور على أقرب محطة' : 'Nearest station found',
          description: language === 'ar'
            ? `أقرب محطة إليك هي ${nearest.name}`
            : `Your nearest station is ${nearest.name}`,
        });
      } else {
        toast({
          title: language === 'ar' ? 'لم يتم العثور على محطات' : 'No stations found',
          description: language === 'ar' ? 'لم نجد محطات قريبة من موقعك' : 'No stations found near your location',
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
  // إخفاء أزرار التحكم من أسفل الخريطة
  return null;
};

export default MapControls;
