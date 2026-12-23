import React, { memo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lightbulb, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

interface UsageTipsProps {
  activeTab: string;
}

const UsageTips: React.FC<UsageTipsProps> = memo(({ activeTab }) => {
  const { language } = useLanguage();
  const [currentTip, setCurrentTip] = useState(0);
  const [isVisible, setIsVisible] = useState(true);

  const tips = {
    map: [
      {
        ar: 'انقر على أي محطة في الخريطة لعرض تفاصيلها والحصول على الاتجاهات',
        en: 'Click on any station on the map to view details and get directions'
      },
      {
        ar: 'استخدم أزرار التكبير والتصغير للتنقل في الخريطة بسهولة',
        en: 'Use zoom buttons to navigate the map easily'
      },
      {
        ar: 'يمكنك البحث عن محطة معينة باستخدام شريط البحث في الأعلى',
        en: 'You can search for a specific station using the search bar at the top'
      }
    ],
    list: [
      {
        ar: 'استخدم البحث لإيجاد المحطات بسرعة حسب الاسم أو المنطقة',
        en: 'Use search to quickly find stations by name or region'
      },
      {
        ar: 'انقر على أي محطة في القائمة لعرضها على الخريطة',
        en: 'Click on any station in the list to view it on the map'
      },
      {
        ar: 'يمكنك ترتيب المحطات حسب المسافة أو الاسم',
        en: 'You can sort stations by distance or name'
      }
    ]
  };

  const currentTips = tips[activeTab as keyof typeof tips] || tips.map;

  // تغيير النصيحة تلقائياً كل 5 ثوانٍ
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTip((prev) => (prev + 1) % currentTips.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [currentTips.length]);

  // إعادة تعيين النصيحة عند تغيير التبويب
  useEffect(() => {
    setCurrentTip(0);
  }, [activeTab]);

  const nextTip = () => {
    setCurrentTip((prev) => (prev + 1) % currentTips.length);
  };

  const prevTip = () => {
    setCurrentTip((prev) => (prev - 1 + currentTips.length) % currentTips.length);
  };

  if (!isVisible) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.3 }}
      className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl p-4 border border-blue-100 mb-6 relative overflow-hidden"
    >
      {/* خلفية متحركة */}
      <div className="absolute inset-0 bg-gradient-to-r from-blue-100/20 to-purple-100/20 animate-pulse"></div>
      
      <div className="relative z-10">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
              className="w-8 h-8 bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full flex items-center justify-center"
            >
              <Lightbulb className="w-4 h-4 text-white" />
            </motion.div>
            <h3 className="font-semibold text-blue-700">
              {language === 'ar' ? '💡 نصيحة سريعة' : '💡 Quick Tip'}
            </h3>
          </div>
          
          <button
            onClick={() => setIsVisible(false)}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <button
            onClick={prevTip}
            className="text-blue-600 hover:text-blue-800 transition-colors p-1"
            disabled={currentTips.length <= 1}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          
          <div className="flex-1 min-h-[2.5rem] flex items-center">
            <AnimatePresence mode="wait">
              <motion.p
                key={currentTip}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className="text-sm text-gray-700 leading-relaxed"
              >
                {currentTips[currentTip]?.[language] || currentTips[currentTip]?.ar}
              </motion.p>
            </AnimatePresence>
          </div>
          
          <button
            onClick={nextTip}
            className="text-blue-600 hover:text-blue-800 transition-colors p-1"
            disabled={currentTips.length <= 1}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* مؤشر النصائح */}
        {currentTips.length > 1 && (
          <div className="flex justify-center space-x-1 rtl:space-x-reverse mt-3">
            {currentTips.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentTip(index)}
                className={`w-2 h-2 rounded-full transition-all duration-300 ${
                  index === currentTip 
                    ? 'bg-blue-500 w-4' 
                    : 'bg-blue-200 hover:bg-blue-300'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
});

UsageTips.displayName = 'UsageTips';

export default UsageTips;
