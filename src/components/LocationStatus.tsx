import React from 'react';
import { MapPin, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { useLocation } from '@/contexts/LocationContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { motion } from 'framer-motion';

const LocationStatus: React.FC = () => {
  const { userLocation, isLoadingLocation, hasLocationPermission, getUserLocation, locationError } = useLocation();
  const { language } = useLanguage();

  // التحقق من الاتصال الآمن
  const isSecureContext = typeof window !== 'undefined' &&
    (window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost');

  // إذا كان يتم تحميل الموقع
  if (isLoadingLocation) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex items-center gap-2 bg-blue-500/20 text-blue-700 px-3 py-1 rounded-full text-sm"
      >
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>{language === 'ar' ? 'جاري تحديد الموقع...' : 'Getting location...'}</span>
      </motion.div>
    );
  }

  // إذا تم تحديد الموقع بنجاح
  if (userLocation) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex items-center gap-2 bg-green-500/20 text-green-700 px-3 py-1 rounded-full text-sm cursor-pointer hover:bg-green-500/30 transition-colors"
        onClick={() => {
          if (confirm(language === 'ar' ? 'هل تريد تحديث موقعك؟' : 'Do you want to update your location?')) {
            getUserLocation();
          }
        }}
        title={language === 'ar' ? 'انقر لتحديث الموقع' : 'Click to update location'}
      >
        <CheckCircle className="w-4 h-4" />
        <span>{language === 'ar' ? 'تم تحديد الموقع' : 'Location detected'}</span>
      </motion.div>
    );
  }

  // إذا لم يكن الاتصال آمن
  if (!isSecureContext) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex items-center gap-2 bg-yellow-500/20 text-yellow-700 px-3 py-1 rounded-full text-sm"
        title={language === 'ar' ? 'يتطلب اتصال آمن (HTTPS)' : 'Requires secure connection (HTTPS)'}
      >
        <XCircle className="w-4 h-4" />
        <span>{language === 'ar' ? 'يتطلب HTTPS' : 'Requires HTTPS'}</span>
      </motion.div>
    );
  }

  // إذا لم يتم منح الإذن أو لم يتم تحديد الموقع
  if (!hasLocationPermission) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex items-center gap-2 bg-red-500/20 text-red-700 px-3 py-1 rounded-full text-sm cursor-pointer hover:bg-red-500/30 transition-colors"
        onClick={getUserLocation}
        title={language === 'ar' ? 'انقر للسماح بتحديد الموقع' : 'Click to allow location access'}
      >
        <XCircle className="w-4 h-4" />
        <span>{language === 'ar' ? 'السماح بالموقع' : 'Allow location'}</span>
      </motion.div>
    );
  }

  // الحالة الافتراضية - طلب تحديد الموقع
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex items-center gap-2 bg-yellow-500/20 text-yellow-700 px-3 py-1 rounded-full text-sm cursor-pointer hover:bg-yellow-500/30 transition-colors"
      onClick={getUserLocation}
      title={language === 'ar' ? 'انقر لتحديد موقعك' : 'Click to get your location'}
    >
      <MapPin className="w-4 h-4" />
      <span>{language === 'ar' ? 'تحديد الموقع' : 'Get location'}</span>
    </motion.div>
  );
};

export default LocationStatus;
