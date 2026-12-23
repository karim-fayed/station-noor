import React, { memo, useMemo } from 'react';
import { motion } from 'framer-motion';
import { MapPin, List, Zap } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

interface PerformanceOptimizedHomeProps {
  onTabChange: (tab: string) => void;
  activeTab: string;
  stationsCount: number;
}

// مكون محسن للأداء للصفحة الرئيسية
const PerformanceOptimizedHome: React.FC<PerformanceOptimizedHomeProps> = memo(({
  onTabChange,
  activeTab,
  stationsCount
}) => {
  const { t, language } = useLanguage();

  // تحسين الأداء بحفظ القيم المحسوبة
  const tabsData = useMemo(() => [
    {
      id: 'map',
      label: t('home', 'map'),
      icon: MapPin,
      description: 'استكشف المحطات على الخريطة'
    },
    {
      id: 'list',
      label: t('home', 'stationsList'),
      icon: List,
      description: 'تصفح قائمة المحطات'
    }
  ], [t]);

  const statsData = useMemo(() => [
    {
      label: 'المحطات المتاحة',
      value: stationsCount,
      icon: MapPin,
      color: 'from-blue-500 to-blue-600'
    },
    {
      label: 'التحديث الفوري',
      value: '24/7',
      icon: Zap,
      color: 'from-green-500 to-green-600'
    }
  ], [stationsCount]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-1"
    >
      {/* إحصائيات سريعة */}
      <div className="grid grid-cols-2 gap-1 mb-2">
        {statsData.map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
            className={`bg-gradient-to-r ${stat.color} rounded-lg p-2 text-white`}
          >
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <stat.icon className="w-4 h-4" />
              <div className="text-xs opacity-90">{stat.label}</div>
              <div className="text-lg font-bold ml-10 rtl:mr-10 rtl:ml-0">{stat.value}</div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* أزرار التبديل المحسنة */}
      <div className="grid grid-cols-2 gap-4 mb-2">
        {tabsData.map((tab, index) => (
          <motion.button
            key={tab.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.2 + index * 0.1 }}
            onClick={() => onTabChange(tab.id)}
            className={`
              relative p-6 rounded-xl border-2 transition-all duration-300 text-center
              ${activeTab === tab.id
                ? 'border-noor-purple bg-gradient-to-r from-noor-purple to-noor-orange text-white shadow-lg'
                : 'border-gray-200 bg-white text-gray-700 hover:border-noor-purple hover:shadow-md'
              }
            `}
          >
            <div className="flex items-center justify-center space-x-4 rtl:space-x-reverse">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                activeTab === tab.id
                  ? 'bg-white/20'
                  : 'bg-gradient-to-r from-noor-purple to-noor-orange'
              }`}>
                <tab.icon className={`w-6 h-6 ${
                  activeTab === tab.id ? 'text-white' : 'text-white'
                }`} />
              </div>
              <div className="text-center">
                <div className="text-lg font-bold mb-1">{tab.label}</div>
                <div className={`text-sm ${
                  activeTab === tab.id ? 'text-white/80' : 'text-gray-500'
                }`}>
                  {tab.description}
                </div>
              </div>
            </div>

            {activeTab === tab.id && (
              <motion.div
                layoutId="activeTab"
                className="absolute inset-0 bg-gradient-to-r from-noor-purple to-noor-orange rounded-xl"
                style={{ zIndex: -1 }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
              />
            )}
          </motion.button>
        ))}
      </div>


    </motion.div>
  );
});

PerformanceOptimizedHome.displayName = 'PerformanceOptimizedHome';

export default PerformanceOptimizedHome;
