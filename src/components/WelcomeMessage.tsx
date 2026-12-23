import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '@/i18n/LanguageContext';
import { Button } from '@/components/ui/button';
import { X, MapPin, Clock, Star, ArrowRight } from 'lucide-react';

const WelcomeMessage: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);
  const { language } = useLanguage();

  useEffect(() => {
    // التحقق من localStorage لمعرفة إذا كانت الرسالة ظهرت من قبل
    const hasSeenWelcome = localStorage.getItem('noor-welcome-seen');

    // إزالة جميع رسائل الترحيب القديمة والمكررة
    const oldWelcomeKeys = [
      'map-welcome-seen',
      'welcome-message-seen',
      'welcome_shown',
      'map_welcome_shown',
      'stations_welcome_shown',
      'first_visit_welcome',
      'app_welcome_message',
      'welcome-toast-shown',
      'map-intro-shown',
      'stations-intro-shown',
      'app-intro-message',
      'first-time-user',
      'welcome-dialog-shown',
      'intro-message-seen'
    ];

    oldWelcomeKeys.forEach(key => {
      localStorage.removeItem(key);
    });

    // إزالة أي toast أو notification قديمة
    try {
      // محاولة إزالة أي toasts نشطة
      const toastSelectors = [
        '[data-sonner-toast]',
        '[data-toast]',
        '.toast',
        '.notification',
        '.alert',
        '.snackbar'
      ];

      toastSelectors.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        elements.forEach(element => {
          const text = element.textContent || '';
          if (text.includes('مرحباً بك في خريطة المحطات') ||
            text.includes('Welcome to the Stations Map') ||
            text.includes('مرحباً بك') ||
            text.includes('Welcome to')) {
            element.remove();
          }
        });
      });

      // إزالة أي رسائل في الأسفل
      const bottomMessages = document.querySelectorAll('.fixed.bottom-0, .fixed.bottom-4, .fixed.bottom-6');
      bottomMessages.forEach(element => {
        const text = element.textContent || '';
        if (text.includes('مرحباً بك') || text.includes('Welcome')) {
          element.remove();
        }
      });

    } catch (error) {
      console.log('تم تنظيف الرسائل القديمة');
    }

    if (!hasSeenWelcome) {
      // إظهار الرسالة بعد تأخير قصير لتحسين التجربة
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 1000);

      return () => clearTimeout(timer);
    }
  }, []);

  // إضافة مستمع للوحة المفاتيح لإعادة تعيين الرسالة (للاختبار فقط)
  // اضغط Ctrl + Shift + W لإعادة إظهار رسالة الترحيب
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'W') {
        localStorage.removeItem('noor-welcome-seen');
        setIsVisible(true);
        console.log('🔄 تم إعادة تعيين رسالة الترحيب');
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, []);

  const handleClose = () => {
    setIsVisible(false);
    // حفظ في localStorage أن المستخدم رأى الرسالة
    localStorage.setItem('noor-welcome-seen', 'true');
    window.dispatchEvent(new CustomEvent('noor-welcome-dismissed'));
  };

  const handleGetStarted = () => {
    setIsVisible(false);
    localStorage.setItem('noor-welcome-seen', 'true');
    window.dispatchEvent(new CustomEvent('noor-welcome-dismissed'));
  };

  if (!isVisible) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-3 sm:p-4"
        onClick={handleClose}
        data-welcome-component="noor-welcome"
      >
        <motion.div
          initial={{ scale: 0.92, opacity: 0, y: 16 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.92, opacity: 0, y: 16 }}
          transition={{ type: "spring", duration: 0.45 }}
          className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-purple-100"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header with gradient */}
          <div className="bg-gradient-to-br from-[#50266F] via-purple-700 to-[#F17B21] p-6 sm:p-7 text-white relative overflow-hidden">
            {/* Background decoration */}
            <div className="absolute top-0 right-0 w-36 h-36 bg-white/10 rounded-full -translate-y-16 translate-x-16"></div>
            <div className="absolute bottom-0 left-0 w-28 h-28 bg-white/10 rounded-full translate-y-14 -translate-x-14"></div>

            {/* Close button */}
            <button
              type="button"
              onClick={handleClose}
              title={language === 'ar' ? 'إغلاق' : 'Close'}
              aria-label={language === 'ar' ? 'إغلاق رسالة الترحيب' : 'Close welcome message'}
              className="absolute top-3.5 right-3.5 z-20 w-8 h-8 bg-white/20 rounded-full flex items-center justify-center hover:bg-white/30 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Logo and title */}
            <div className="relative z-10 text-center">
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.15, type: "spring", duration: 0.6 }}
                className="w-16 h-16 mx-auto mb-4 bg-white/95 rounded-2xl flex items-center justify-center shadow-lg p-2"
              >
                <img
                  src="/lovable-uploads/7d04d515-ba22-4ed7-9bba-9b93a0f1eba3.png"
                  alt="Noor Khoy Logo"
                  className="w-full h-full object-contain"
                />
              </motion.div>

              <motion.h2
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25, duration: 0.4 }}
                className="text-xl sm:text-2xl font-extrabold mb-2 text-center leading-snug"
              >
                {language === 'ar' ? 'أهلاً وسهلاً بك في محطات نور خوي' : 'Welcome to Noor Khoy Stations'}
              </motion.h2>

              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35 }}
                className="text-white/90 text-xs sm:text-sm leading-relaxed"
              >
                {language === 'ar'
                  ? 'منصتك الذكية للعثور على أقرب محطات الوقود بتقنية متطورة وخدمات استثنائية'
                  : 'Your smart platform for finding the nearest gas stations with advanced technology and exceptional services'}
              </motion.p>
            </div>
          </div>

          {/* Content */}
          <div className="p-5 sm:p-6">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.4 }}
              className="space-y-2.5 mb-5"
            >
              {/* Features */}
              <div className="flex items-center gap-4 text-gray-700 p-3 rounded-xl bg-green-50 border border-green-100">
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center shadow-sm">
                  <MapPin className="w-5 h-5 text-green-600" />
                </div>
                <span className="text-sm font-medium leading-relaxed">
                  {language === 'ar' ? 'تحديد الموقع الذكي وإيجاد أقرب المحطات بدقة متناهية' : 'Smart location detection and precise nearest station finding'}
                </span>
              </div>

              <div className="flex items-center gap-4 text-gray-700 p-3 rounded-xl bg-blue-50 border border-blue-100">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center shadow-sm">
                  <Clock className="w-5 h-5 text-blue-600" />
                </div>
                <span className="text-sm font-medium leading-relaxed">
                  {language === 'ar' ? 'معلومات محدثة لحظياً عن حالة وتوفر المحطات' : 'Real-time updates on station status and availability'}
                </span>
              </div>

              <div className="flex items-center gap-4 text-gray-700 p-3 rounded-xl bg-purple-50 border border-purple-100">
                <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center shadow-sm">
                  <Star className="w-5 h-5 text-purple-600" />
                </div>
                <span className="text-sm font-medium leading-relaxed">
                  {language === 'ar' ? 'تجربة مستخدم متطورة مع دعم فني على مدار الساعة' : 'Advanced user experience with 24/7 technical support'}
                </span>
              </div>
            </motion.div>

            {/* Action buttons */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, duration: 0.6 }}
              className="flex gap-4"
            >
              <Button
                onClick={handleGetStarted}
                className="flex-1 bg-gradient-to-r from-noor-purple to-noor-orange hover:from-noor-purple/90 hover:to-noor-orange/90 text-white font-semibold py-4 px-6 rounded-xl transition-all duration-300 flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transform hover:scale-105"
              >
                {language === 'ar' ? 'ابدأ رحلتك معنا' : 'Begin Your Journey'}
                <ArrowRight className={`w-4 h-4 ${language === 'ar' ? 'rotate-180' : ''}`} />
              </Button>

              {/*<Button
                onClick={handleClose}
                variant="outline"
                className="px-6 py-4 rounded-xl border-gray-300 text-gray-600 hover:bg-gray-50 hover:border-gray-400 transition-all duration-300 font-medium"
              >
                {language === 'ar' ? 'تخطي' : 'Skip'}
              </Button> */}
            </motion.div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default WelcomeMessage;
