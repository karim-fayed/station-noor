import React from "react";
import { motion } from "framer-motion";
import { MapPin, Globe, Database, TrendingUp, AlertTriangle } from "lucide-react";
import { SaudiCity } from "@/types/station";
import { useLanguage } from "@/i18n/LanguageContext";
import { SAUDI_ADMINISTRATIVE_REGIONS, inferAdminRegion } from "@/constants/saudiHierarchy";

interface RegionsStatsProps {
  regions: SaudiCity[];
  duplicateCount?: number;
  onFilterDuplicates?: () => void;
  isDuplicatesFiltered?: boolean;
}

const RegionsStats: React.FC<RegionsStatsProps> = ({
  regions,
  duplicateCount = 0,
  onFilterDuplicates,
  isDuplicatesFiltered = false,
}) => {
  const { t } = useLanguage();
  // حساب الإحصائيات
  const totalRegions = regions.length;
  const arabicRegions = regions.filter(region => /[\u0600-\u06FF]/.test(region.nameAr)).length;
  const englishRegions = regions.filter(region => region.nameEn && region.nameEn.trim().length > 0).length;
  const coveredAdminRegions = new Set(
    regions
      .map((r) => r.administrative_region || inferAdminRegion(r.nameAr, r.latitude, r.longitude))
      .filter(Boolean)
  ).size;

  // حساب متوسط الإحداثيات (مركز المملكة التقريبي)
  const avgLat = regions.length > 0 ?
    regions.reduce((sum, region) => sum + region.latitude, 0) / regions.length : 0;
  const avgLng = regions.length > 0 ?
    regions.reduce((sum, region) => sum + region.longitude, 0) / regions.length : 0;

  const stats = [
    {
      title: t('dashboard', 'totalRegions'),
      value: totalRegions,
      icon: MapPin,
      color: "bg-blue-500",
      description: t('dashboard', 'totalRegionsDesc'),
      isClickable: false,
    },
    {
      title: "المناطق المكررة",
      value: duplicateCount,
      icon: AlertTriangle,
      color: duplicateCount > 0 ? "bg-amber-500" : "bg-emerald-500",
      description: duplicateCount > 0 ? "مناطق متطابقة أو متقاربة بحاجة للمراجعة (انقر للتصفية)" : "لا توجد مناطق مكررة - قاعدة البيانات سليمة",
      isClickable: !!onFilterDuplicates && duplicateCount > 0,
      onClick: onFilterDuplicates,
      isActive: isDuplicatesFiltered,
    },
    {
      title: t('dashboard', 'arabicNames'),
      value: arabicRegions,
      icon: Globe,
      color: "bg-green-500",
      description: t('dashboard', 'arabicNamesDesc'),
      isClickable: false,
    },
    {
      title: t('dashboard', 'englishNames'),
      value: englishRegions,
      icon: Database,
      color: "bg-purple-500",
      description: t('dashboard', 'englishNamesDesc'),
      isClickable: false,
    },
    {
      title: t('dashboard', 'coverageRate'),
      value: coveredAdminRegions,
      icon: TrendingUp,
      color: "bg-orange-500",
      description: `المناطق الإدارية المغطاة من أصل ${SAUDI_ADMINISTRATIVE_REGIONS.length} منطقة`,
      suffix: ` / ${SAUDI_ADMINISTRATIVE_REGIONS.length}`,
      isClickable: false,
    }
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        duration: 0.5
      }
    }
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6"
    >
      {stats.map((stat, index) => (
        <motion.div
          key={index}
          variants={itemVariants}
          whileHover={{ scale: 1.02 }}
          onClick={() => stat.isClickable && stat.onClick && stat.onClick()}
          className={`bg-white rounded-lg shadow-md border p-4 hover:shadow-lg transition-all ${
            stat.isClickable ? "cursor-pointer hover:border-amber-400" : "border-gray-100"
          } ${stat.isActive ? "ring-2 ring-amber-500 bg-amber-50/40 border-amber-300" : ""}`}
        >
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <div className={`p-2 rounded-lg ${stat.color} text-white`}>
                  <stat.icon className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-medium text-gray-600">{stat.title}</h3>
              </div>

              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold text-gray-900">
                  {stat.value.toLocaleString()}
                </span>
                {stat.suffix && (
                  <span className="text-lg font-medium text-gray-600">
                    {stat.suffix}
                  </span>
                )}
              </div>

              <p className="text-xs text-gray-500 mt-1">
                {stat.description}
              </p>
            </div>
          </div>
        </motion.div>
      ))}

      {/* معلومات إضافية عن المركز الجغرافي */}
      {totalRegions > 0 && (
        <motion.div
          variants={itemVariants}
          className="sm:col-span-2 lg:col-span-5 bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg border border-purple-100 p-4"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg bg-gradient-to-r from-purple-500 to-blue-500 text-white">
              <MapPin className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-medium text-gray-700">{t('dashboard', 'geoCenter')}</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">{t('dashboard', 'latitude')}: </span>
              <span className="font-mono font-medium text-gray-900">
                {avgLat.toFixed(4)}°
              </span>
            </div>
            <div>
              <span className="text-gray-600">{t('dashboard', 'longitude')}: </span>
              <span className="font-mono font-medium text-gray-900">
                {avgLng.toFixed(4)}°
              </span>
            </div>
          </div>

          <p className="text-xs text-gray-500 mt-2">
            {t('dashboard', 'geoCenterDesc')}
          </p>
        </motion.div>
      )}
    </motion.div>
  );
};

export default RegionsStats;
