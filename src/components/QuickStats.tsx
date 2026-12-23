import React, { memo, useMemo } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Clock, Zap, Users } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

interface QuickStatsProps {
  stationsCount: number;
  isLoading?: boolean;
}

const QuickStats: React.FC<QuickStatsProps> = memo(({ stationsCount, isLoading = false }) => {
  const { language } = useLanguage();

  const stats = useMemo(() => [
    {
      id: 'stations',
      label: language === 'ar' ? 'المحطات المتاحة' : 'Available Stations',
      value: isLoading ? '...' : stationsCount.toLocaleString(),
      icon: MapPin,
      color: 'from-blue-500 to-blue-600',
      bgColor: 'bg-blue-50',
      textColor: 'text-blue-600'
    },
    {
      id: 'updates',
      label: language === 'ar' ? 'التحديث المستمر' : 'Live Updates',
      value: '24/7',
      icon: Clock,
      color: 'from-green-500 to-green-600',
      bgColor: 'bg-green-50',
      textColor: 'text-green-600'
    },
    {
      id: 'speed',
      label: language === 'ar' ? 'استجابة سريعة' : 'Fast Response',
      value: '<1s',
      icon: Zap,
      color: 'from-yellow-500 to-orange-500',
      bgColor: 'bg-yellow-50',
      textColor: 'text-yellow-600'
    },
    {
      id: 'users',
      label: language === 'ar' ? 'المستخدمون النشطون' : 'Active Users',
      value: '1K+',
      icon: Users,
      color: 'from-purple-500 to-pink-500',
      bgColor: 'bg-purple-50',
      textColor: 'text-purple-600'
    }
  ], [stationsCount, isLoading, language]);

  return (
    <div className="grid grid-cols-1 gap-3 mb-2">
      {stats.map((stat, index) => (
        <motion.div
          key={stat.id}
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ 
            duration: 0.4, 
            delay: index * 0.1,
            type: "spring",
            stiffness: 100
          }}
          whileHover={{ 
            scale: 1.05,
            transition: { duration: 0.2 }
          }}
          className={`
            ${stat.bgColor} rounded-xl p-4 border border-gray-100
            hover:shadow-lg transition-all duration-300 cursor-pointer
            card-optimized
          `}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <div className={`
                w-10 h-10 rounded-lg bg-gradient-to-r ${stat.color}
                flex items-center justify-center shadow-sm
              `}>
                <stat.icon className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <div className="text-sm text-gray-600 font-medium mb-1">
                  {stat.label}
                </div>
                <div className={`text-2xl font-bold ${stat.textColor}`}>
                  {stat.value}
                </div>
              </div>
            </div>
            {isLoading && stat.id === 'stations' && (
              <div className="w-4 h-4 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin"></div>
            )}
          </div>
          
          {/* مؤشر التحديث */}
          {stat.id === 'updates' && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.5 + index * 0.1 }}
              className="mt-1 flex items-center space-x-1 rtl:space-x-reverse"
            >
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-xs text-green-600 font-medium">
                {language === 'ar' ? 'متصل' : 'Live'}
              </span>
            </motion.div>
          )}
          
          {/* مؤشر السرعة */}
          {stat.id === 'speed' && (
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: '100%' }}
              transition={{ delay: 0.7 + index * 0.1, duration: 1 }}
              className="mt-1 h-1 bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full"
            />
          )}
        </motion.div>
      ))}
    </div>
  );
});

QuickStats.displayName = 'QuickStats';

export default QuickStats;
