import React, { useEffect, useMemo, useState } from "react";
import { GasStation, SaudiCity } from "@/types/station";
import { AnimatePresence, motion } from "framer-motion";
import { Globe, MapPin, Navigation, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface MapOverlaysProps {
  isLoadingLocation: boolean;
  isLoadingNearest: boolean;
  selectedCity: string;
  filteredStations: GasStation[];
  totalStationsCount: number;
  cities: SaudiCity[];
  language: "ar" | "en";
  isLoadingCity?: boolean;
  hasSearchTerm?: boolean;
  hasSelectedStation?: boolean;
  hasUserLocation?: boolean;
  hasMapInteraction?: boolean;
  onSelectCity: (cityName: string) => void;
  onRequestGps: () => void;
  onBrowseAll: () => void;
}

const MapOverlays: React.FC<MapOverlaysProps> = ({
  isLoadingLocation,
  isLoadingNearest,
  selectedCity,
  filteredStations,
  totalStationsCount,
  cities,
  language,
  isLoadingCity = false,
  hasSearchTerm = false,
  hasSelectedStation = false,
  hasUserLocation = false,
  hasMapInteraction = false,
  onSelectCity,
  onRequestGps,
  onBrowseAll,
}) => {
  const isAr = language === "ar";
  const [isDismissed, setIsDismissed] = useState(false);
  const [citySearch, setCitySearch] = useState("");
  const [showCityList, setShowCityList] = useState(false);
  const [welcomeSeen, setWelcomeSeen] = useState<boolean>(() =>
    typeof window !== "undefined" ? Boolean(localStorage.getItem("noor-welcome-seen")) : true
  );

  useEffect(() => {
    if (welcomeSeen) return;
    const handleWelcomeDismissed = () => setWelcomeSeen(true);
    window.addEventListener("noor-welcome-dismissed", handleWelcomeDismissed);
    return () => window.removeEventListener("noor-welcome-dismissed", handleWelcomeDismissed);
  }, [welcomeSeen]);

  const matchingCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return cities.slice(0, 12);
    return cities
      .filter(
        (c) =>
          (c.nameAr && c.nameAr.toLowerCase().includes(q)) ||
          (c.nameEn && c.nameEn.toLowerCase().includes(q))
      )
      .slice(0, 12);
  }, [cities, citySearch]);

  const shouldShowPrompt =
    welcomeSeen &&
    !isDismissed &&
    !selectedCity &&
    !hasSearchTerm &&
    !hasSelectedStation &&
    !hasUserLocation &&
    !hasMapInteraction &&
    !isLoadingNearest &&
    !isLoadingLocation &&
    !isLoadingCity;

  const handleBrowseAll = () => {
    setIsDismissed(true);
    onBrowseAll();
  };

  return (
    <>
      {/* Smart Quick-Start Glassmorphism Card */}
      <AnimatePresence>
        {shouldShowPrompt && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-4 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -12 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              dir={isAr ? "rtl" : "ltr"}
              className="pointer-events-auto relative w-full max-w-md rounded-3xl bg-white/90 backdrop-blur-md border border-purple-200/80 shadow-2xl p-5 sm:p-6"
            >
            <button
              type="button"
              onClick={handleBrowseAll}
              className="absolute top-3.5 left-3.5 text-slate-400 hover:text-slate-700 p-1.5 rounded-full hover:bg-white/80 transition-colors"
              title={isAr ? "إغلاق" : "Close"}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center mb-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#50266F] to-[#F17B21] text-white flex items-center justify-center mx-auto mb-3 shadow-lg">
                <MapPin className="w-6 h-6" />
              </div>
              <h3 className="text-lg sm:text-xl font-black text-[#50266F]">
                {isAr ? "اختر اسم المنطقة" : "Select Region Name"}
              </h3>
              <p className="text-slate-600 text-xs sm:text-sm mt-1">
                {isAr
                  ? "ابدأ باختيار مدينتك أو فعّل موقعك للوصول لأقرب محطة"
                  : "Pick a city or enable GPS to find the nearest station"}
              </p>
            </div>

            {/* Quick City/Region Search Dropdown */}
            <div className="relative mb-3">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3 pointer-events-none" />
              <Input
                type="text"
                value={citySearch}
                onFocus={() => setShowCityList(true)}
                onChange={(e) => {
                  setCitySearch(e.target.value);
                  setShowCityList(true);
                }}
                placeholder={isAr ? "ابحث واختر المدينة / المنطقة..." : "Search & select city..."}
                className="pr-9 h-10 rounded-xl bg-white/90 border-purple-200 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#50266F]/30"
              />

              {showCityList && matchingCities.length > 0 && (
                <div className="mt-1.5 max-h-40 overflow-y-auto rounded-xl bg-white/95 backdrop-blur-md border border-purple-100 shadow-xl divide-y divide-slate-100">
                  {matchingCities.map((city) => {
                    const label = isAr ? city.nameAr : city.nameEn;
                    return (
                      <button
                        key={`${city.nameEn}-${city.nameAr}`}
                        type="button"
                        onClick={() => {
                          setShowCityList(false);
                          setIsDismissed(true);
                          onSelectCity(city.nameAr);
                        }}
                        className="w-full text-start px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-purple-50 hover:text-[#50266F] flex items-center justify-between transition-colors"
                      >
                        <span>{label}</span>
                        <span className="text-[10px] text-slate-400">{isAr ? city.nameEn : city.nameAr}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Prominent GPS Button */}
            <Button
              type="button"
              onClick={() => {
                setIsDismissed(true);
                onRequestGps();
              }}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-[#50266F] to-[#F17B21] text-white font-bold text-xs sm:text-sm shadow-lg hover:opacity-95 gap-2 mb-3"
            >
              <Navigation className="w-4 h-4" />
              {isAr ? "تحديد موقعي وعرض أقرب المحطات" : "Locate Me & Show Nearest Stations"}
            </Button>

            {/* Secondary Link: Browse All Stations */}
            <div className="text-center">
              <button
                type="button"
                onClick={handleBrowseAll}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#50266F] hover:text-[#F17B21] underline-offset-4 hover:underline transition-colors"
              >
                <Globe className="w-3.5 h-3.5" />
                {isAr
                  ? `استعراض جميع المحطات على الخريطة (${totalStationsCount})`
                  : `Browse all stations on map (${totalStationsCount})`}
              </button>
            </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Loading indicator */}
      {(isLoadingLocation || isLoadingNearest || isLoadingCity) && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white/95 backdrop-blur-md px-6 py-5 rounded-2xl shadow-2xl border border-purple-100 z-[110]">
          <div className="flex flex-col items-center">
            <div className="animate-spin rounded-full h-10 w-10 border-3 border-[#50266F] border-t-transparent mb-3" />
            <p className="text-[#50266F] font-bold text-sm">
              {isLoadingLocation
                ? isAr
                  ? "جاري تحديد موقعك..."
                  : "Detecting your location..."
                : isLoadingNearest
                  ? isAr
                    ? "جاري البحث عن أقرب محطة..."
                    : "Finding nearest station..."
                  : isAr
                    ? "جاري تحميل المحطات..."
                    : "Loading stations..."}
            </p>
          </div>
        </div>
      )}
    </>
  );
};

export default MapOverlays;
