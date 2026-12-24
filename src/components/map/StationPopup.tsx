
import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { GasStation } from '@/types/station';
import { X, MapPin, Navigation, MessageSquarePlus, RotateCcw } from 'lucide-react';
import { calculateDistance, formatDistance } from '@/utils/distanceUtils';
import { inferAdminRegion } from '@/constants/saudiHierarchy';
import { analyticsService } from '@/services/analyticsTrackingService';
import { navigationGeofenceService } from '@/services/navigationGeofenceService';
import StationArrivalModal from '@/components/navigation/StationArrivalModal';
import { useToast } from '@/hooks/use-toast';

interface StationPopupProps {
  station: GasStation;
  onSelectStation: (station: GasStation | null) => void;
  language: 'ar' | 'en';
  texts: {
    region: string;
    subRegion: string;
    distance: string;
    fuelTypes: string;
    reset: string;
    directions: string;
    meters: string;
    kilometers: string;
  };
  onShowDirections: () => void;
  onReset?: () => void;
  userLocation?: { latitude: number; longitude: number } | null;
}

const StationPopup: React.FC<StationPopupProps> = ({
  station,
  onSelectStation,
  language,
  texts,
  onShowDirections,
  onReset,
  userLocation
}) => {
  const [distanceToUser, setDistanceToUser] = useState<number | null>(null);
  const [showArrivalModal, setShowArrivalModal] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (userLocation && station) {
      if (process.env.NODE_ENV === 'development') {
        console.log('Calculating distance for:', station.name, 'User:', userLocation);
      }
      const distance = calculateDistance(
        userLocation.latitude,
        userLocation.longitude,
        station.latitude,
        station.longitude
      );
      setDistanceToUser(distance);
    } else {
      setDistanceToUser(null);
    }
  }, [userLocation, station]);

  // Track station view when the popup is shown
  useEffect(() => {
    if (station) {
      try {
        analyticsService.trackStationView(station);
      } catch (error) {
        console.debug('[Analytics] Station view tracking failed:', error);
      }
    }
  }, [station.id]);

  const formatStationDistance = () => {
    if (!station.distance_meters) return language === 'ar' ? 'غير متوفر' : 'N/A';
    return station.distance_meters > 1000
      ? `${(station.distance_meters / 1000).toFixed(2)} ${language === 'ar' ? 'كم' : 'km'}`
      : `${Math.round(station.distance_meters)} ${language === 'ar' ? 'متر' : 'meters'}`;
  };

  const isRTL = language === 'ar';

  const handleStartNavigation = () => {
    try {
      analyticsService.trackCall(station);
    } catch {}

    // بدء الملاحة الحية مع فتح خرائط جوجل بالتوازي
    navigationGeofenceService.startNavigation(station, { openGoogleMaps: true });

    // إغلاق بطاقة المحطة المنبثقة فوراً لمنع تراكم النوافذ وازدحام الشاشة
    onSelectStation(null);

    toast({
      title: isRTL ? 'بدأ التوجيه للمحطة' : 'Navigation Started',
      description: isRTL
        ? `جاري التوجه إلى ${station.name} وتتبع الوصول تلقائياً.`
        : `Navigating to ${station.name} with arrival detection.`,
    });
  };

  const verifiedCheck = navigationGeofenceService.manualVerifyArrival(station);

  return (
    <>
      {!showArrivalModal && (
        <div className="absolute inset-0 flex items-center justify-center sm:items-end sm:pb-6 px-4 z-30 pointer-events-none">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="w-full max-w-[295px] sm:max-w-md pointer-events-auto"
          >
          <div className={`p-3 sm:p-5 rounded-2xl shadow-xl border border-purple-100 bg-white/95 backdrop-blur-md popup-container ${isRTL ? 'text-right' : 'text-left'}`}>
            {/* Header with gradient background and close button */}
            <div className="rounded-xl bg-gradient-to-r from-noor-purple via-purple-700 to-noor-orange px-3 py-2 sm:p-3 -mt-5 sm:-mt-7 mb-2 sm:mb-3 shadow-md relative popup-header text-white flex items-center justify-between">
              <h3 className="font-bold text-white text-sm sm:text-lg truncate max-w-[85%]">{station.name}</h3>

              {/* Close Button */}
              <button
                className="text-white hover:bg-white/20 p-0.5 sm:p-1 rounded-full transition-colors"
                onClick={() => onSelectStation(null)}
                aria-label="Close"
              >
                <X className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              </button>
            </div>

            {/* Station details */}
            <div className="grid grid-cols-2 gap-1 sm:gap-2 mb-2 sm:mb-3 text-[11px] sm:text-sm">
            {isRTL ? (
              <>
                <div className="text-gray-700 text-left truncate">
                  {(() => {
                    const adminReg = station.administrative_region || inferAdminRegion(station.region, station.latitude, station.longitude);
                    return adminReg && adminReg !== station.region ? `${adminReg} • ${station.region}` : station.region;
                  })()}
                </div>
                <div className="font-bold text-noor-purple text-right">{texts.region}</div>

                <div className="text-gray-700 text-left truncate">{station.sub_region || '-'}</div>
                <div className="font-bold text-noor-purple text-right">{texts.subRegion}</div>

                <div className="text-gray-700 text-left flex items-center gap-1">
                  <MapPin size={14} className="text-noor-purple shrink-0" />
                  <span className="truncate">{distanceToUser !== null ? formatDistance(distanceToUser, language) : (station.distance_meters ? formatStationDistance() : 'جاري الحساب...')}</span>
                </div>
                <div className="font-bold text-noor-purple text-right">{texts.distance}</div>

                {station.fuel_types && (
                  <>
                    <div className="text-gray-700 text-left truncate">{station.fuel_types}</div>
                    <div className="font-bold text-noor-purple text-right">{texts.fuelTypes}</div>
                  </>
                )}
              </>
            ) : (
              <>
                <div className="font-bold text-noor-purple">{texts.region}</div>
                <div className="text-gray-700 truncate">
                  {(() => {
                    const adminReg = station.administrative_region || inferAdminRegion(station.region, station.latitude, station.longitude);
                    return adminReg && adminReg !== station.region ? `${adminReg} • ${station.region}` : station.region;
                  })()}
                </div>

                <div className="font-bold text-noor-purple">{texts.subRegion}</div>
                <div className="text-gray-700 truncate">{station.sub_region || '-'}</div>

                <div className="font-bold text-noor-purple">{texts.distance}</div>
                <div className="text-gray-700 flex items-center gap-1">
                  <MapPin size={14} className="text-noor-purple shrink-0" />
                  <span className="truncate">{distanceToUser !== null ? formatDistance(distanceToUser, language) : (station.distance_meters ? formatStationDistance() : 'Calculating...')}</span>
                </div>

                {station.fuel_types && (
                  <>
                    <div className="font-bold text-noor-purple">{texts.fuelTypes}</div>
                    <div className="text-gray-700 truncate">{station.fuel_types}</div>
                  </>
                )}
              </>
            )}
          </div>

          {/* Action buttons */}
          <div className="mt-2 sm:mt-3.5 flex flex-col gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* التوجه إلى المحطة */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="flex-1 py-2 sm:py-2.5 px-2.5 sm:px-3 bg-gradient-to-r from-noor-purple to-noor-orange text-white rounded-xl shadow-xs hover:opacity-95 transition-all font-bold text-[11px] sm:text-sm flex items-center justify-center gap-1.5"
                onClick={handleStartNavigation}
              >
                <Navigation className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span>{isRTL ? 'التوجه إلى المحطة (GPS)' : 'Navigate (GPS)'}</span>
              </motion.button>

              {/* تقييم أو إبلاغ */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="py-2 sm:py-2.5 px-2.5 sm:px-3 bg-purple-50 text-noor-purple hover:bg-purple-100 rounded-xl border border-purple-200 transition-colors font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1"
                onClick={() => setShowArrivalModal(true)}
              >
                <MessageSquarePlus className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-noor-purple" />
                <span>{isRTL ? 'تقييم / بلاغ' : 'Review'}</span>
              </motion.button>
            </div>

            <button
              className="w-full py-1 sm:py-1.5 text-center text-[11px] sm:text-xs text-slate-400 hover:text-slate-600 font-medium"
              onClick={() => onReset ? onReset() : onSelectStation(null)}
            >
              {texts.reset}
            </button>
          </div>
        </div>
        </motion.div>
        </div>
      )}

      {/* Arrival & Evaluation Modal */}
      {showArrivalModal && (
        <StationArrivalModal
          open={showArrivalModal}
          onClose={() => {
            setShowArrivalModal(false);
            onSelectStation(null);
          }}
          station={station}
          isVerifiedArrival={verifiedCheck.isVerified}
          distanceMeters={verifiedCheck.distanceMeters || distanceToUser}
          initialMode="rating"
        />
      )}
    </>
  );
};

export default StationPopup;
