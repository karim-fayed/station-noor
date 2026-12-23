import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MapPin, Shield, CheckCircle, XCircle } from 'lucide-react';
import { useLocation } from '@/contexts/LocationContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { motion } from 'framer-motion';

const LocationPermissionDialog: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasShownDialog, setHasShownDialog] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { userLocation, hasLocationPermission, getUserLocation, requestLocationPermission, isLoadingLocation } = useLocation();
  const { language } = useLanguage();

  // التحقق من عرض الحوار عند تحميل التطبيق مع دعم Safari
  useEffect(() => {
    const hasShown = localStorage.getItem('location_permission_dialog_shown');
    const hasSeenWelcome = localStorage.getItem('noor-welcome-seen');
    const isSecureContext = window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost';

    // إذا لم يتم عرض الحوار من قبل ولا يوجد موقع محفوظ وكان الاتصال آمن
    // وتم عرض رسالة الترحيب أولاً
    if (!hasShown && !userLocation && !hasLocationPermission && isSecureContext && hasSeenWelcome) {
      const timer = setTimeout(() => {
        setIsOpen(true);
        setHasShownDialog(true);
        localStorage.setItem('location_permission_dialog_shown', 'true');
      }, 2000); // تأخير أكبر لضمان عدم التداخل مع رسالة الترحيب

      return () => clearTimeout(timer);
    } else if (!isSecureContext) {
      // إذا لم يكن الاتصال آمن، لا تعرض الحوار
      localStorage.setItem('location_permission_dialog_shown', 'true');
    }
  }, [userLocation, hasLocationPermission]);

  const handleAllowLocation = async () => {
    setIsLoading(true);
    try {
      await getUserLocation();
      // لا نغلق الحوار هنا، سيتم إغلاقه تلقائياً عند الحصول على الموقع
    } catch (error) {
      // سيتم التعامل مع الخطأ في Context
      console.log('Location request failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // مراقبة تغيير الموقع لإغلاق الحوار تلقائياً
  useEffect(() => {
    if (userLocation && isOpen) {
      setIsOpen(false);
    }
  }, [userLocation, isOpen]);

  const handleDenyLocation = () => {
    setIsOpen(false);
    localStorage.setItem('location_permission_denied', 'true');
  };

  const benefits = [
    {
      icon: <MapPin className="w-5 h-5 text-blue-500" />,
      titleAr: 'العثور على أقرب محطة',
      titleEn: 'Find nearest station',
      descAr: 'سنساعدك في العثور على أقرب محطة وقود إلى موقعك',
      descEn: 'We\'ll help you find the closest gas station to your location'
    },
    {
      icon: <CheckCircle className="w-5 h-5 text-green-500" />,
      titleAr: 'توجيهات دقيقة',
      titleEn: 'Accurate directions',
      descAr: 'احصل على توجيهات دقيقة للوصول إلى المحطة المختارة',
      descEn: 'Get precise directions to reach your selected station'
    },
    {
      icon: <Shield className="w-5 h-5 text-purple-500" />,
      titleAr: 'خصوصية محمية',
      titleEn: 'Protected privacy',
      descAr: 'موقعك آمن ولن يتم مشاركته مع أطراف ثالثة',
      descEn: 'Your location is secure and won\'t be shared with third parties'
    }
  ];

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-w-md mx-auto">
        <DialogHeader className="text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.5 }}
            className="mx-auto w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center mb-4"
          >
            <MapPin className="w-8 h-8 text-white" />
          </motion.div>
          
          <DialogTitle className="text-xl font-bold">
            {language === 'ar' ? 'السماح بتحديد الموقع' : 'Allow Location Access'}
          </DialogTitle>
          
          <DialogDescription className="text-gray-600 mt-2">
            {language === 'ar' 
              ? 'نحتاج إلى موقعك لتقديم أفضل خدمة لك في العثور على محطات الوقود القريبة'
              : 'We need your location to provide the best service in finding nearby gas stations'
            }
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 my-6">
          {benefits.map((benefit, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg"
            >
              <div className="flex-shrink-0 mt-1">
                {benefit.icon}
              </div>
              <div>
                <h4 className="font-semibold text-sm">
                  {language === 'ar' ? benefit.titleAr : benefit.titleEn}
                </h4>
                <p className="text-xs text-gray-600 mt-1">
                  {language === 'ar' ? benefit.descAr : benefit.descEn}
                </p>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="flex flex-col gap-3">
          <Button
            onClick={handleAllowLocation}
            disabled={isLoading || isLoadingLocation}
            className="w-full bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white disabled:opacity-50"
          >
            {(isLoading || isLoadingLocation) ? (
              <>
                <div className="w-4 h-4 mr-2 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                {language === 'ar' ? 'جاري تحديد الموقع...' : 'Getting location...'}
              </>
            ) : (
              <>
                <MapPin className="w-4 h-4 mr-2" />
                {language === 'ar' ? 'السماح بالموقع' : 'Allow Location'}
              </>
            )}
          </Button>
          
          <Button
            onClick={handleDenyLocation}
            variant="outline"
            className="w-full"
          >
            <XCircle className="w-4 h-4 mr-2" />
            {language === 'ar' ? 'ليس الآن' : 'Not Now'}
          </Button>
        </div>

        <p className="text-xs text-gray-500 text-center mt-4">
          {language === 'ar'
            ? 'يمكنك تغيير هذا الإعداد لاحقاً من إعدادات المتصفح'
            : 'You can change this setting later in your browser settings'
          }
        </p>

        {/* تحذير للاتصال غير الآمن */}
        {!(window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost') && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center gap-2 text-yellow-800">
              <Shield className="w-4 h-4" />
              <span className="text-sm font-medium">
                {language === 'ar' ? 'تحذير: اتصال غير آمن' : 'Warning: Insecure Connection'}
              </span>
            </div>
            <p className="text-xs text-yellow-700 mt-1">
              {language === 'ar'
                ? 'تحديد الموقع يتطلب اتصال آمن (HTTPS). يرجى استخدام رابط آمن للوصول إلى هذه الميزة.'
                : 'Location services require a secure connection (HTTPS). Please use a secure link to access this feature.'
              }
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default LocationPermissionDialog;
