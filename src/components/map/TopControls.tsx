import React, { useMemo } from 'react';
import CitySelector from './CitySelector';
import MapSearchBar from './MapSearchBar';
import { SaudiCity } from '@/types/station';
import { useLanguage } from '@/i18n/LanguageContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  SAUDI_ADMINISTRATIVE_REGIONS,
  getCitiesForAdminRegion,
  inferAdminRegion,
} from '@/constants/saudiHierarchy';

interface TopControlsProps {
  cities: SaudiCity[];
  selectedAdminRegion?: string;
  onAdminRegionChange?: (adminRegion: string) => void;
  selectedCity: string;
  onCityChange: (cityName: string) => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  debouncedSearchTerm: string;
  filteredStations: any[];
  texts: any;
  language?: 'ar' | 'en';
  isSearching: boolean;
  refreshCities?: () => void;
}

const TopControls: React.FC<TopControlsProps> = ({
  cities,
  selectedAdminRegion = 'all',
  onAdminRegionChange,
  selectedCity,
  onCityChange,
  searchTerm,
  setSearchTerm,
  debouncedSearchTerm,
  filteredStations,
  texts,
  language: propLanguage,
  isSearching,
  refreshCities
}) => {
  const { language: contextLanguage } = useLanguage();
  const language = propLanguage || contextLanguage;

  // ربط قائمة المدن/المناطق بالمحافظة/المنطقة الإدارية المحددة مع منع التكرار وتوحيد الهمزات
  const linkedCities = useMemo(() => {
    const norm = (s: string) =>
      (s || "")
        .trim()
        .replace(/[أإآ]/g, "ا")
        .replace(/ة/g, "ه")
        .replace(/ى/g, "ي")
        .toLowerCase();

    const dedupeByNorm = (list: SaudiCity[]) => {
      const seen = new Set<string>();
      const out: SaudiCity[] = [];
      for (const item of list) {
        const key = norm(item.nameAr || item.nameEn || "");
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push(item);
      }
      return out;
    };

    if (!selectedAdminRegion || selectedAdminRegion === 'all') {
      return dedupeByNorm(cities);
    }

    const dbMatched = dedupeByNorm(
      cities.filter((c) => {
        const inferred = c.administrative_region || inferAdminRegion(c.nameAr, c.latitude, c.longitude);
        return inferred === selectedAdminRegion;
      })
    );

    const hierarchyCities = getCitiesForAdminRegion(selectedAdminRegion);
    const seen = new Set(dbMatched.map((c) => norm(c.nameAr)));
    const extras: SaudiCity[] = hierarchyCities
      .filter((hc) => !seen.has(norm(hc.nameAr)))
      .map((hc) => ({
        nameAr: hc.nameAr,
        nameEn: hc.nameEn,
        administrative_region: selectedAdminRegion,
        latitude: 0,
        longitude: 0,
      }));

    return [...dbMatched, ...extras];
  }, [cities, selectedAdminRegion]);

  return (
    <div className="mb-2.5 sm:mb-4 grid grid-cols-2 lg:grid-cols-3 gap-2">
      {/* 1. المحافظة / المنطقة الإدارية */}
      {onAdminRegionChange && (
        <div className="min-w-0">
          <Select
            value={selectedAdminRegion}
            onValueChange={onAdminRegionChange}
            dir={language === 'ar' ? 'rtl' : 'ltr'}
          >
            <SelectTrigger className="w-full">
              <SelectValue
                placeholder={language === 'ar' ? 'اختر المحافظة / المنطقة الإدارية' : 'Select Province'}
              />
            </SelectTrigger>
            <SelectContent dir={language === 'ar' ? 'rtl' : 'ltr'} className="max-h-[300px]">
              <SelectItem value="all" className="font-semibold">
                {language === 'ar' ? 'كل المحافظات والمناطق' : 'All Provinces'}
              </SelectItem>
              {SAUDI_ADMINISTRATIVE_REGIONS.map((reg) => (
                <SelectItem key={reg.id} value={reg.nameAr}>
                  {language === 'ar' ? reg.nameAr : reg.nameEn}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* 2. المدينة / المنطقة التابعة (مترابطة مع المحافظة) */}
      <div className="min-w-0">
        <CitySelector
          cities={linkedCities}
          selectedCity={selectedCity}
          onCityChange={onCityChange}
          language={language}
          refreshCities={refreshCities}
        />
      </div>

      {/* 3. البحث عن محطة */}
      <div className={onAdminRegionChange ? 'col-span-2 lg:col-span-1 min-w-0' : 'min-w-0'}>
        <MapSearchBar
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          debouncedSearchTerm={debouncedSearchTerm}
          filteredStations={filteredStations}
          texts={texts}
          language={language}
          isSearching={isSearching}
        />
      </div>
    </div>
  );
};

export default TopControls;
