import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Bell, Cookie, CheckCircle, AlertCircle } from 'lucide-react';
import { requestNotificationPermission, initForegroundMessagingListener } from '@/lib/firebase';
import { useLanguage } from '@/i18n/LanguageContext';

const NotificationPermissionModal: React.FC = () => {
  const { language } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermission | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState<'permissions' | 'success' | 'error'>('permissions');
  const [isSafariOrIOS, setIsSafariOrIOS] = useState(false);

  useEffect(() => {
    // Detect Safari / iOS once on mount
    if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
      const ua = navigator.userAgent || '';
      const iOS = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
      const safari = /^((?!chrome|android).)*safari/i.test(ua);
      setIsSafariOrIOS(iOS || safari);
    }

    // Check if user has already seen this modal
    const hasSeenModal = localStorage.getItem('notification-modal-seen');
    const hasGrantedPermission = localStorage.getItem('notification-permission-granted');
    const hasSeenWelcome = localStorage.getItem('noor-welcome-seen');

    let timer: ReturnType<typeof setTimeout> | undefined;
    const scheduleOpen = (delayMs: number) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setIsOpen(true);
      }, delayMs);
    };

    const handleWelcomeDismissed = () => {
      if (!localStorage.getItem('notification-modal-seen') && !localStorage.getItem('notification-permission-granted')) {
        scheduleOpen(500);
      }
    };

    if (!hasSeenModal && !hasGrantedPermission) {
      if (hasSeenWelcome) {
        // Welcome already seen earlier -> show after a brief delay
        scheduleOpen(1500);
      } else {
        // Wait for WelcomeMessage to close first so modals NEVER overlap
        window.addEventListener('noor-welcome-dismissed', handleWelcomeDismissed);
      }
    }

    // Check current permission status
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermissionStatus(Notification.permission);
    }

    // Initialize foreground messaging listener
    const unsubscribe = initForegroundMessagingListener((payload) => {
      console.log('📩 Foreground message received in modal:', payload);
    });

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('noor-welcome-dismissed', handleWelcomeDismissed);
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const handleRequestPermission = async () => {
    setIsRequesting(true);
    setError(null);

    try {
      const token = await requestNotificationPermission();

      if (token) {
        console.log('✅ Token generated and saved:', token);
        setPermissionStatus('granted');
        localStorage.setItem('notification-permission-granted', 'true');
        setCurrentStep('success');

        // Auto close after success
        setTimeout(() => {
          setIsOpen(false);
          localStorage.setItem('notification-modal-seen', 'true');
        }, 3000);
      } else {
        setPermissionStatus('denied');
        setCurrentStep('error');
      }
    } catch (err: any) {
      console.error('❌ Error requesting permission:', err);
      setError(`خطأ في طلب الإذن: ${err.message}`);
      setPermissionStatus('denied');
      setCurrentStep('error');
    } finally {
      setIsRequesting(false);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    localStorage.setItem('notification-modal-seen', 'true');
  };

  const handleLater = () => {
    setIsOpen(false);
    // Don't set the 'seen' flag so it can show again later
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        onClick={handleClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header with brand gradient background */}
          <div className="relative bg-gradient-to-r from-[#50266F] to-[#F17B21] p-5 sm:p-6 text-white">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-16 translate-x-16"></div>
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full translate-y-12 -translate-x-12"></div>

            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <motion.div
                  animate={{ rotate: [0, 10, -10, 0] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center"
                >
                  <Bell className="w-6 h-6" />
                </motion.div>
                <div>
                  <h2 className="text-xl font-bold">
                    {language === 'ar' ? 'تحسين تجربتك' : 'Enhance Your Experience'}
                  </h2>
                  <p className="text-white/90 text-sm">
                    {language === 'ar' ? 'فعل الإشعارات والملفات المؤقتة' : 'Enable notifications & cookies'}
                  </p>
                </div>
              </div>
              <button
                onClick={handleClose}
                className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center hover:bg-white/30 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="p-6">
            {currentStep === 'permissions' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Permission Items */}
                <div className="space-y-4">
                  <div className="flex items-start gap-3 p-4 bg-blue-50 rounded-xl border border-blue-100">
                    <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                      <Bell className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 mb-1">
                        {language === 'ar' ? 'إشعارات فورية' : 'Instant Notifications'}
                      </h3>
                      <p className="text-sm text-gray-600">
                        {language === 'ar'
                          ? 'احصل على إشعارات فورية عن التحديثات والعروض الجديدة'
                          : 'Get instant notifications about updates and new offers'
                        }
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-4 bg-green-50 rounded-xl border border-green-100">
                    <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                      <Cookie className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 mb-1">
                        {language === 'ar' ? 'تجربة مخصصة' : 'Personalized Experience'}
                      </h3>
                      <p className="text-sm text-gray-600">
                        {language === 'ar'
                          ? 'تخصيص المحتوى وتحسين الأداء باستخدام ملفات تعريف الارتباط'
                          : 'Personalized content and improved performance with cookies'
                        }
                      </p>
                    </div>
                  </div>
                </div>

                {/* Error Message */}
                {error && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl"
                  >
                    <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
                    <p className="text-red-700 text-sm">{error}</p>
                  </motion.div>
                )}

                {/* Safari / iOS info */}
                {isSafariOrIOS && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-yellow-50 border border-yellow-200 rounded-xl text-right text-sm text-yellow-800"
                  >
                    <p>
                      {language === 'ar'
                        ? 'على أجهزة iPhone و iPad سيتم طلب إذن الإشعارات من Safari.'
                        : 'On iPhone and iPad, Safari will handle the notification permission directly.'}
                    </p>
                    <p className="mt-1">
                      {language === 'ar'
                        ? 'يمكنك إضافة التطبيق إلى الشاشة الرئيسية مستقبلاً للحصول على دعم أوسع.'
                        : 'you can later add the app to your home screen for broader support.'}
                    </p>
                  </motion.div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-3">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleRequestPermission}
                    disabled={isRequesting}
                    className="flex-1 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 disabled:from-gray-400 disabled:to-gray-500 text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 flex items-center justify-center gap-2"
                  >
                    {isRequesting ? (
                      <>
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                        />
                        {language === 'ar' ? 'جاري التفعيل...' : 'Activating...'}
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        {language === 'ar' ? 'تفعيل الكل' : 'Enable All'}
                      </>
                    )}
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleLater}
                    className="px-6 py-3 border border-gray-300 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
                  >
                    {language === 'ar' ? 'لاحقاً' : 'Later'}
                  </motion.button>
                </div>
              </motion.div>
            )}

            {currentStep === 'success' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center space-y-4"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                  className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto"
                >
                  <CheckCircle className="w-8 h-8 text-white" />
                </motion.div>

                <div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">
                    {language === 'ar' ? 'تم التفعيل بنجاح!' : 'Successfully Activated!'}
                  </h3>
                  <p className="text-gray-600">
                    {language === 'ar'
                      ? 'ستتلقى الآن إشعارات فورية وتتمتع بتجربة مخصصة'
                      : 'You will now receive instant notifications and enjoy a personalized experience'
                    }
                  </p>
                </div>

                <div className="text-sm text-gray-500">
                  {language === 'ar' ? 'سيتم إغلاق هذه النافذة تلقائياً...' : 'This window will close automatically...'}
                </div>
              </motion.div>
            )}

            {currentStep === 'error' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center space-y-4"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                  className="w-16 h-16 bg-red-500 rounded-full flex items-center justify-center mx-auto"
                >
                  <AlertCircle className="w-8 h-8 text-white" />
                </motion.div>

                <div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">
                    {language === 'ar' ? 'حدث خطأ' : 'An Error Occurred'}
                  </h3>
                  <p className="text-gray-600 mb-4">
                    {language === 'ar'
                      ? 'لم نتمكن من تفعيل الإشعارات. يرجى المحاولة مرة أخرى أو التحقق من إعدادات المتصفح.'
                      : 'We couldn\'t activate notifications. Please try again or check your browser settings.'
                    }
                  </p>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setCurrentStep('permissions')}
                    className="flex-1 bg-blue-500 hover:bg-blue-600 text-white font-semibold py-2 px-4 rounded-xl transition-colors"
                  >
                    {language === 'ar' ? 'إعادة المحاولة' : 'Try Again'}
                  </button>
                  <button
                    onClick={handleClose}
                    className="px-6 py-2 border border-gray-300 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
                  >
                    {language === 'ar' ? 'إغلاق' : 'Close'}
                  </button>
                </div>
              </motion.div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default NotificationPermissionModal;
