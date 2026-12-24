
import React, { useEffect, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { GasStation, SaudiCity } from "@/types/station";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSaudiCities } from "@/components/map/useSaudiCities";
import { Plus } from "lucide-react";
import AddCityDialog from "./AddCityDialog";
import AddCityManually from "./AddCityManually";
import HeadingPicker from "./HeadingPicker";
import SmartLocationPicker from "./SmartLocationPicker";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  OPERATION_STATUS_OPTIONS,
  OPERATION_TYPE_OPTIONS,
  normalizeOperationStatus,
  normalizeOperationType,
} from "@/constants/stationConstants";
import {
  SAUDI_ADMINISTRATIVE_REGIONS,
  detectAdminRegionByCoords,
  getCitiesForAdminRegion,
  getDistrictsForCity,
  inferAdminRegion,
} from "@/constants/saudiHierarchy";


interface StationFormProps {
  station: Partial<GasStation>;
  onInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onSelectChange?: (name: string, value: string) => void;
  onCancel: () => void;
  onSubmit: () => void;
  submitLabel: string;
  title: string;
  description: string;
}

const StationForm = ({
  station,
  onInputChange,
  onSelectChange,
  onCancel,
  onSubmit,
  submitLabel,
  title,
  description,
}: StationFormProps) => {
  const { t, language } = useLanguage();
  // استخدام hook لجلب المدن من قاعدة البيانات
  const { cities, isLoading, refreshCities, addLocalCity } = useSaudiCities();
  // حالة لإظهار/إخفاء نوافذ إضافة منطقة جديدة
  const [isAddCityDialogOpen, setIsAddCityDialogOpen] = useState(false);
  const [isAddCityManuallyOpen, setIsAddCityManuallyOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [headingAutoTrigger, setHeadingAutoTrigger] = useState(0);

  const handleSmartCoordinatesChange = (lat: number, lng: number, triggerHeading = true) => {
    onInputChange({
      target: { name: "latitude", value: String(lat) },
    } as React.ChangeEvent<HTMLInputElement>);
    onInputChange({
      target: { name: "longitude", value: String(lng) },
    } as React.ChangeEvent<HTMLInputElement>);
    if (onSelectChange) {
      const detectedAdmin = detectAdminRegionByCoords(lat, lng);
      if (detectedAdmin) {
        onSelectChange("administrative_region", detectedAdmin);
      }
    }
    if (triggerHeading) {
      setHeadingAutoTrigger((prev) => prev + 1);
    }
  };

  // استنتاج المنطقة الإدارية تلقائياً عند فتح التعديل إن لم تكن محددة
  const effectiveAdminRegion =
    station.administrative_region ||
    inferAdminRegion(station.region, Number(station.latitude), Number(station.longitude)) ||
    "";

  const hierarchyCities = getCitiesForAdminRegion(effectiveAdminRegion || null);
  const combinedCityNames = Array.from(
    new Set([
      ...hierarchyCities.map((c) => c.nameAr),
      ...cities
        .filter((c) => {
          if (!effectiveAdminRegion) return true;
          const inferred = inferAdminRegion(c.nameAr, c.latitude, c.longitude);
          return !inferred || inferred === effectiveAdminRegion;
        })
        .map((c) => c.nameAr),
    ])
  );
  const suggestedDistricts = getDistrictsForCity(station.region);

  // التحقق من صلاحيات المستخدم عند تحميل المكون
  useEffect(() => {
    const checkAdmin = async () => {
      const { checkUserPermission } = await import("@/utils/securityUtils");
      const hasPermission = await checkUserPermission('admin');
      setIsAdmin(hasPermission);
    };
    checkAdmin();
  }, []);

  // دالة لفتح نافذة إضافة منطقة جديدة المناسبة
  const handleAddCityClick = () => {
    if (isAdmin) {
      setIsAddCityDialogOpen(true);
    } else {
      // إذا لم يكن المستخدم مشرفًا، نعرض نافذة الإضافة المحلية
      setIsAddCityManuallyOpen(true);
    }
  };

  // دالة لإضافة مدينة جديدة إلى القائمة وتحديد قيمة المنطقة
  const handleCityAdded = (newCity: SaudiCity) => {
    // تحديث قائمة المدن إذا كان المستخدم مشرفًا
    if (isAdmin) {
      refreshCities();
    } else {
      // إذا لم يكن المستخدم مشرفًا، نضيف المدينة محليًا
      addLocalCity(newCity);
    }

    // تحديث قيمة المنطقة في النموذج
    if (onSelectChange) {
      onSelectChange('region', newCity.nameAr);
    }
  };
  return (
    <div className="pb-1">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1 col-span-2">
          <label htmlFor="name" className="text-xs font-semibold text-slate-700">{t('dashboard', 'stationName')} *</label>
          <Input
            id="name"
            name="name"
            value={station.name || ""}
            onChange={onInputChange}
            placeholder="مثال: محطة نور الرياض"
            className="h-9 text-xs"
            required
          />
        </div>

        {/* المستوى 1: المنطقة الإدارية */}
        <div className="space-y-1 col-span-2">
          <label htmlFor="administrative_region" className="text-xs font-semibold text-slate-700 flex items-center justify-between">
            <span>{language === 'ar' ? 'المنطقة الإدارية (الإمارة)' : 'Administrative Region'}</span>
            {effectiveAdminRegion && !station.administrative_region && (
              <span className="text-[10px] text-purple-600 font-normal">
                {language === 'ar' ? 'تم الاستنتاج تلقائياً' : 'Auto-detected'}
              </span>
            )}
          </label>
          <Select
            value={effectiveAdminRegion}
            onValueChange={(value) => {
              if (onSelectChange) {
                onSelectChange('administrative_region', value);
                // إذا كانت المدينة الحالية لا تتبع المنطقة المختارة، اترك المستخدم يختار مدينة تابعة
                const citiesInNew = getCitiesForAdminRegion(value);
                if (station.region && citiesInNew.length > 0 && !citiesInNew.some((c) => c.nameAr === station.region)) {
                  onSelectChange('region', '');
                }
              }
            }}
          >
            <SelectTrigger id="administrative_region" className="w-full h-9 text-xs bg-purple-50/40 border-purple-200/80">
              <SelectValue placeholder={language === 'ar' ? 'اختر المنطقة الإدارية (مثل: منطقة عسير، منطقة الرياض...)' : 'Select Administrative Region'} />
            </SelectTrigger>
            <SelectContent className="max-h-[260px]">
              {SAUDI_ADMINISTRATIVE_REGIONS.map((reg) => (
                <SelectItem key={reg.id} value={reg.nameAr} className="text-xs">
                  {language === 'ar' ? reg.nameAr : reg.nameEn}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* المستوى 2: المدينة / المحافظة المركزية */}
        <div className="space-y-1">
          <label htmlFor="region" className="text-xs font-semibold text-slate-700">
            {language === 'ar' ? 'المدينة / المحافظة المركزية' : 'Central City / Governorate'} *
          </label>
          <div className="flex gap-1.5">
            <Select
              value={station.region || ""}
              onValueChange={(value) => {
                if (onSelectChange) {
                  onSelectChange('region', value);
                  const inferred = inferAdminRegion(value, Number(station.latitude), Number(station.longitude));
                  if (inferred && inferred !== station.administrative_region) {
                    onSelectChange('administrative_region', inferred);
                  }
                }
              }}
              disabled={isLoading}
            >
              <SelectTrigger id="region" className="w-full h-9 text-xs">
                <SelectValue placeholder={t('dashboard', 'selectRegion')} />
              </SelectTrigger>
              <SelectContent className="max-h-[260px]">
                {station.region &&
                  !combinedCityNames.includes(station.region) && (
                    <SelectItem value={station.region} className="text-xs">
                      {station.region}
                    </SelectItem>
                  )}
                {combinedCityNames.map((cityName, idx) => (
                  <SelectItem key={`${cityName}-${idx}`} value={cityName} className="text-xs">
                    {cityName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="flex-shrink-0 h-9 w-9"
              onClick={handleAddCityClick}
              title={t('dashboard', 'addRegionBtn')}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* المستوى 3: الحي / المنطقة التابعة */}
        <div className="space-y-1">
          <label htmlFor="sub_region" className="text-xs font-semibold text-slate-700">
            {language === 'ar' ? 'الحي / المنطقة التابعة' : 'District / Sub-Region'} *
          </label>
          <Input
            id="sub_region"
            name="sub_region"
            value={station.sub_region || ""}
            onChange={onInputChange}
            placeholder="مثال: حي النزهة / المنسك"
            className="h-9 text-xs"
            required
          />
          {suggestedDistricts.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {suggestedDistricts.slice(0, 6).map((dist) => (
                <button
                  key={dist}
                  type="button"
                  onClick={() =>
                    onInputChange({
                      target: { name: "sub_region", value: dist },
                    } as React.ChangeEvent<HTMLInputElement>)
                  }
                  className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                    station.sub_region === dist
                      ? "bg-noor-purple text-white border-noor-purple"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-purple-50 hover:text-noor-purple"
                  }`}
                >
                  {dist}
                </button>
              ))}
            </div>
          )}
        </div>

        <SmartLocationPicker
          latitude={station.latitude}
          longitude={station.longitude}
          onCoordinatesChange={handleSmartCoordinatesChange}
        />

        <div className="space-y-1">
          <label htmlFor="latitude" className="text-xs font-semibold text-slate-700">{t('dashboard', 'latitude')} *</label>
          <Input
            id="latitude"
            name="latitude"
            type="number"
            step="0.000001"
            value={station.latitude || ""}
            onChange={onInputChange}
            placeholder="مثال: 24.774265"
            className="h-9 text-xs font-mono"
            required
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="longitude" className="text-xs font-semibold text-slate-700">{t('dashboard', 'longitude')} *</label>
          <Input
            id="longitude"
            name="longitude"
            type="number"
            step="0.000001"
            value={station.longitude || ""}
            onChange={onInputChange}
            placeholder="مثال: 46.738586"
            className="h-9 text-xs font-mono"
            required
          />
        </div>

        <div className="space-y-1 col-span-2">
          <HeadingPicker
            value={station.heading}
            onChange={(newHeading) => {
              onInputChange({
                target: {
                  name: "heading",
                  value: String(newHeading),
                },
              } as any);
            }}
            latitude={station.latitude}
            longitude={station.longitude}
            autoDetectTrigger={headingAutoTrigger}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="operation_type" className="text-xs font-semibold text-slate-700">
            {language === "ar" ? "نوع التشغيل" : "Operation Type"}
          </label>
          <Select
            value={normalizeOperationType(station.operation_type, station.additional_info) || ""}
            onValueChange={(value) => onSelectChange && onSelectChange("operation_type", value)}
          >
            <SelectTrigger id="operation_type" className="w-full h-9 text-xs">
              <SelectValue placeholder={language === "ar" ? "اختر نوع التشغيل" : "Select Operation Type"} />
            </SelectTrigger>
            <SelectContent>
              {OPERATION_TYPE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-xs">
                  {language === "ar" ? opt.labelAr : opt.labelEn}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label htmlFor="status" className="text-xs font-semibold text-slate-700">
            {language === "ar" ? "حالة التشغيل" : "Operation Status"}
          </label>
          <Select
            value={normalizeOperationStatus(station.status, station.additional_info) || "Operated"}
            onValueChange={(value) => onSelectChange && onSelectChange("status", value)}
          >
            <SelectTrigger id="status" className="w-full h-9 text-xs">
              <SelectValue placeholder={language === "ar" ? "اختر حالة التشغيل" : "Select Status"} />
            </SelectTrigger>
            <SelectContent>
              {OPERATION_STATUS_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-xs">
                  {language === "ar" ? opt.labelAr : opt.labelEn}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1 col-span-2">
          <label htmlFor="fuel_types" className="text-xs font-semibold text-slate-700">{t('dashboard', 'fuelTypes')}</label>
          <Input
            id="fuel_types"
            name="fuel_types"
            value={station.fuel_types || ""}
            onChange={onInputChange}
            placeholder="مثال: بنزين 91، بنزين 95، ديزل"
            className="h-9 text-xs"
          />
        </div>

        <div className="space-y-1 col-span-2">
          <label htmlFor="additional_info" className="text-xs font-semibold text-slate-700">{t('dashboard', 'additionalInfo')}</label>
          <Textarea
            id="additional_info"
            name="additional_info"
            value={station.additional_info || ""}
            onChange={onInputChange}
            placeholder="أي معلومات إضافية عن المحطة"
            className="text-xs min-h-[50px]"
            rows={2}
          />
        </div>
      </div>

      <div className="flex gap-2 justify-end mt-4 pt-3 border-t border-slate-100 bg-white sticky bottom-0 z-10">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCancel}
          className="h-8 px-4 text-xs font-medium"
        >
          {t('common', 'cancel')}
        </Button>
        <Button
          type="button"
          size="sm"
          className="h-8 px-5 text-xs font-bold bg-noor-purple hover:bg-noor-purple/90 text-white shadow-xs"
          onClick={onSubmit}
        >
          {submitLabel}
        </Button>
      </div>

      {/* نافذة إضافة منطقة جديدة (للمشرفين) */}
      <AddCityDialog
        isOpen={isAddCityDialogOpen}
        onClose={() => setIsAddCityDialogOpen(false)}
        onCityAdded={handleCityAdded}
      />

      {/* نافذة إضافة منطقة جديدة محليًا (للمستخدمين العاديين) */}
      <AddCityManually
        isOpen={isAddCityManuallyOpen}
        onClose={() => setIsAddCityManuallyOpen(false)}
        onCityAdded={handleCityAdded}
      />
    </div>
  );
};

export default StationForm;
