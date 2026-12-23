import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Smartphone, Wifi, Copy, CheckCircle, AlertTriangle } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const SecureAccessGuide: React.FC = () => {
  const { language } = useLanguage();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // التحقق من الأمان
  const isSecureContext = typeof window !== 'undefined' && 
    (window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost');

  // عرض الدليل إذا لم يكن الاتصال آمناً وكان المستخدم على جهاز خارجي
  useEffect(() => {
    const isExternalDevice = !location.hostname.includes('localhost') && !location.hostname.includes('127.0.0.1');
    if (!isSecureContext && isExternalDevice) {
      setShowGuide(true);
    }
  }, [isSecureContext]);

  // نسخ الرابط
  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 2000);
    } catch (error) {
      console.error('Failed to copy URL:', error);
    }
  };

  // الحصول على عنوان IP المحلي
  const getLocalIP = () => {
    return window.location.hostname;
  };

  const urls = {
    https: `https://${getLocalIP()}:4173`,
    localhost: 'http://localhost:4173',
    current: window.location.href
  };

  if (!showGuide || isSecureContext) {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto"
        >
          <Card className="border-0 shadow-none">
            <CardHeader className="text-center pb-4">
              <div className="mx-auto mb-4 p-3 bg-orange-100 dark:bg-orange-900/30 rounded-full">
                <Shield className="w-8 h-8 text-orange-600 dark:text-orange-400" />
              </div>
              <CardTitle className="text-xl font-bold text-gray-900 dark:text-white">
                {language === 'ar' ? 'اتصال آمن مطلوب' : 'Secure Connection Required'}
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-6">
              {/* تفسير المشكلة */}
              <div className="flex items-start gap-3 p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-gray-700 dark:text-gray-300">
                  {language === 'ar' 
                    ? 'تحديد الموقع الجغرافي يتطلب اتصالاً آمناً (HTTPS) عند الوصول من جهاز خارجي'
                    : 'Geolocation requires a secure connection (HTTPS) when accessing from an external device'
                  }
                </div>
              </div>

              {/* الحلول */}
              <div className="space-y-4">
                <h3 className="font-semibold text-gray-900 dark:text-white">
                  {language === 'ar' ? 'الحلول المتاحة:' : 'Available Solutions:'}
                </h3>

                {/* الحل الأول: HTTPS */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-green-600" />
                    <span className="font-medium text-gray-900 dark:text-white">
                      {language === 'ar' ? 'استخدام HTTPS' : 'Use HTTPS'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
                    <code className="flex-1 text-sm text-gray-700 dark:text-gray-300">
                      {urls.https}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => copyUrl(urls.https)}
                      className="h-8 px-2"
                    >
                      {copiedUrl === urls.https ? (
                        <CheckCircle className="w-4 h-4 text-green-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </div>

                {/* الحل الثاني: Localhost */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-blue-600" />
                    <span className="font-medium text-gray-900 dark:text-white">
                      {language === 'ar' ? 'من نفس الجهاز' : 'From Same Device'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
                    <code className="flex-1 text-sm text-gray-700 dark:text-gray-300">
                      {urls.localhost}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => copyUrl(urls.localhost)}
                      className="h-8 px-2"
                    >
                      {copiedUrl === urls.localhost ? (
                        <CheckCircle className="w-4 h-4 text-green-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>

              {/* ملاحظة */}
              <div className="text-xs text-gray-500 dark:text-gray-400 text-center">
                {language === 'ar' 
                  ? 'هذا قيد أمني من المتصفح لحماية خصوصيتك'
                  : 'This is a browser security requirement to protect your privacy'
                }
              </div>

              {/* أزرار الإجراء */}
              <div className="flex flex-col gap-2">
                <Button
                  onClick={() => copyUrl(urls.https)}
                  className="w-full bg-green-600 hover:bg-green-700"
                >
                  {copiedUrl === urls.https ? (
                    <>
                      <CheckCircle className="w-4 h-4 mr-2" />
                      {language === 'ar' ? 'تم النسخ!' : 'Copied!'}
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 mr-2" />
                      {language === 'ar' ? 'نسخ الرابط الآمن' : 'Copy HTTPS Link'}
                    </>
                  )}
                </Button>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowGuide(false)}
                    className="flex-1"
                  >
                    {language === 'ar' ? 'إغلاق' : 'Close'}
                  </Button>
                  <Button
                    onClick={() => window.location.href = urls.localhost}
                    className="flex-1 bg-blue-600 hover:bg-blue-700"
                  >
                    {language === 'ar' ? 'localhost' : 'localhost'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default SecureAccessGuide;
