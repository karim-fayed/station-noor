import { useState, useMemo, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Clock,
  Compass,
  Fuel,
  Loader2,
  MapPin,
  Navigation,
  Route,
  Search,
} from "lucide-react";
import { GasStation } from "@/types/station";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/i18n/LanguageContext";
import { useLocation } from "@/contexts/LocationContext";
import { analyticsService } from "@/services/analyticsTrackingService";
import { isOppositeHeading } from "@/utils/headingUtils";
import { useToast } from "@/hooks/use-toast";
import { SAUDI_ADMINISTRATIVE_REGIONS, inferAdminRegion } from "@/constants/saudiHierarchy";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface GasStationListProps {
  stations: GasStation[];
  onSelectStation: (station: GasStation) => void;
  selectedStation: GasStation | null;
  language?: "ar" | "en";
}

type FuelFilter = "all" | "91" | "95" | "diesel";

interface EnrichedStation extends GasStation {
  distanceKm?: number;
  etaMinutes?: number;
}

const FUEL_FILTER_OPTIONS: { key: FuelFilter; labelAr: string; labelEn: string }[] = [
  { key: "all", labelAr: "الكل", labelEn: "All" },
  { key: "91", labelAr: "بنزين 91", labelEn: "Gasoline 91" },
  { key: "95", labelAr: "بنزين 95", labelEn: "Gasoline 95" },
  { key: "diesel", labelAr: "ديزل D", labelEn: "Diesel D" },
];

function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function estimateEtaMinutes(distanceKm: number): number {
  return Math.max(1, Math.round((distanceKm / 65) * 60));
}

function renderFuelBadges(fuelTypesRaw: string | undefined, isAr: boolean) {
  if (!fuelTypesRaw || !fuelTypesRaw.trim()) {
    return <span className="text-xs text-slate-400">-</span>;
  }

  const tokens = fuelTypesRaw
    .split(/[,،/|]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  return (
    <div className="flex flex-wrap gap-1">
      {tokens.map((token, idx) => {
        const lower = token.toLowerCase();
        let cls = "bg-slate-100 text-slate-700 border-slate-200";
        let label = token;

        if (lower.includes("91")) {
          cls = "bg-emerald-100 text-emerald-800 border-emerald-200";
          label = isAr ? "91 أخضر" : "91";
        } else if (lower.includes("95")) {
          cls = "bg-rose-100 text-rose-800 border-rose-200";
          label = isAr ? "95 أحمر" : "95";
        } else if (lower.includes("ديزل") || lower.includes("diesel") || lower === "d") {
          cls = "bg-amber-100 text-amber-800 border-amber-200";
          label = isAr ? "ديزل D" : "Diesel D";
        }

        return (
          <Badge
            key={`${token}-${idx}`}
            variant="outline"
            className={`text-[11px] font-bold px-2 py-0.5 ${cls}`}
          >
            {label}
          </Badge>
        );
      })}
    </div>
  );
}

const GasStationList: React.FC<GasStationListProps> = ({
  stations,
  onSelectStation,
  selectedStation,
  language: propLanguage,
}) => {
  const { language: contextLanguage } = useLanguage();
  const { userLocation, getUserLocation } = useLocation();
  const { toast } = useToast();

  const language = propLanguage || contextLanguage;
  const isAr = language === "ar";

  const [selectedAdminRegion, setSelectedAdminRegion] = useState<string>("all");
  const [selectedRegion, setSelectedRegion] = useState<string>("all");
  const [fuelFilter, setFuelFilter] = useState<FuelFilter>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 7;

  // Direct GPS & Heading state in the same page
  const [localCoords, setLocalCoords] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [userHeading, setUserHeading] = useState<number | null>(null);
  const [onRouteOnly, setOnRouteOnly] = useState<boolean>(false);
  const [isActivatingGps, setIsActivatingGps] = useState<boolean>(false);

  const activeCoords = localCoords || userLocation;

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
      if (searchTerm.trim().length > 0) {
        try {
          analyticsService.trackSearch(
            searchTerm,
            selectedRegion !== "all" ? selectedRegion : undefined
          );
        } catch {
          // non-blocking
        }
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm, selectedRegion]);

  // Safety isolation: ensure only Operated stations are ever shown to public visitors
  const publicSafeStations = useMemo(
    () =>
      stations.filter(
        (s) =>
          s.status !== "Under Construction" &&
          s.status !== "Under Licensing" &&
          s.status !== "Suspended" &&
          s.status !== "deleted"
      ),
    [stations]
  );

  const adminRegions = useMemo(() => {
    const present = new Set(
      publicSafeStations
        .map((s) => s.administrative_region || inferAdminRegion(s.region, s.latitude, s.longitude))
        .filter(Boolean) as string[]
    );
    return SAUDI_ADMINISTRATIVE_REGIONS.filter((r) => present.has(r.nameAr)).map((r) => r.nameAr);
  }, [publicSafeStations]);

  const regions = useMemo(() => {
    const source =
      selectedAdminRegion === "all"
        ? publicSafeStations
        : publicSafeStations.filter(
            (s) =>
              (s.administrative_region || inferAdminRegion(s.region, s.latitude, s.longitude)) ===
              selectedAdminRegion
          );
    const uniqueRegions = Array.from(new Set(source.map((s) => s.region)));
    return uniqueRegions.filter(Boolean).sort();
  }, [publicSafeStations, selectedAdminRegion]);

  const handleActivateGps = () => {
    if (!navigator.geolocation) {
      toast({
        title: isAr ? "المتصفح لا يدعم تحديد الموقع" : "Geolocation not supported",
        variant: "destructive",
      });
      return;
    }

    setIsActivatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        setLocalCoords(coords);
        if (
          pos.coords.heading !== null &&
          pos.coords.heading !== undefined &&
          Number.isFinite(pos.coords.heading)
        ) {
          setUserHeading(pos.coords.heading);
        }
        getUserLocation();
        setCurrentPage(1);
        setIsActivatingGps(false);

        toast({
          title: isAr ? "تم تفعيل موقعك بنجاح" : "Location Activated",
          description: isAr
            ? "تم ترتيب المحطات تلقائياً من الأقرب للأبعد"
            : "Stations are now sorted from nearest to farthest",
        });
      },
      () => {
        setIsActivatingGps(false);
        toast({
          title: isAr ? "تعذر الوصول للموقع" : "Location Access Denied",
          description: isAr
            ? "يرجى السماح للمتصفح بالوصول إلى موقعك الجغرافي"
            : "Please allow location access in your browser",
          variant: "destructive",
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  };

  // Enrich with distance & ETA, filter by region/fuel/search/on-route, and sort nearest first when GPS is active
  const filteredStations: EnrichedStation[] = useMemo(() => {
    let list: EnrichedStation[] = publicSafeStations.map((st) => {
      if (activeCoords && st.latitude && st.longitude) {
        const dist = calculateDistanceKm(
          activeCoords.latitude,
          activeCoords.longitude,
          st.latitude,
          st.longitude
        );
        return {
          ...st,
          distanceKm: dist,
          etaMinutes: estimateEtaMinutes(dist),
        };
      }
      return st;
    });

    if (selectedAdminRegion !== "all") {
      list = list.filter(
        (s) =>
          (s.administrative_region || inferAdminRegion(s.region, s.latitude, s.longitude)) ===
          selectedAdminRegion
      );
    }

    if (selectedRegion !== "all") {
      list = list.filter((s) => s.region === selectedRegion);
    }

    if (fuelFilter !== "all") {
      list = list.filter((s) => {
        const f = (s.fuel_types || "").toLowerCase();
        if (fuelFilter === "91") return f.includes("91");
        if (fuelFilter === "95") return f.includes("95");
        if (fuelFilter === "diesel") {
          return f.includes("ديزل") || f.includes("diesel") || /\bd\b/.test(f);
        }
        return true;
      });
    }

    if (onRouteOnly && userHeading !== null) {
      list = list.filter((s) => {
        if (s.heading === undefined || s.heading === null) return true;
        return !isOppositeHeading(userHeading, Number(s.heading));
      });
    }

    if (debouncedSearchTerm.trim()) {
      const q = debouncedSearchTerm.toLowerCase();
      list = list.filter(
        (s) =>
          s.name?.toLowerCase().includes(q) ||
          s.administrative_region?.toLowerCase().includes(q) ||
          s.region?.toLowerCase().includes(q) ||
          s.sub_region?.toLowerCase().includes(q) ||
          s.fuel_types?.toLowerCase().includes(q)
      );
    }

    if (activeCoords) {
      list.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    }

    return list;
  }, [
    publicSafeStations,
    activeCoords,
    selectedAdminRegion,
    selectedRegion,
    fuelFilter,
    onRouteOnly,
    userHeading,
    debouncedSearchTerm,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedRegion, fuelFilter, onRouteOnly, debouncedSearchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredStations.length / itemsPerPage));
  const currentStations = filteredStations.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const openGoogleMapsUrl = (st: GasStation) =>
    `https://www.google.com/maps/dir/?api=1&destination=${st.latitude},${st.longitude}`;

  const openWazeUrl = (st: GasStation) =>
    `https://waze.com/ul?ll=${st.latitude},${st.longitude}&navigate=yes`;

  return (
    <TooltipProvider>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4 }}
        className={`w-full space-y-4 ${isAr ? "rtl" : "ltr"}`}
      >
        {/* Smart Direct GPS Bar (replaces old blue alert) */}
        <div className="rounded-2xl border border-purple-200/80 bg-gradient-to-r from-purple-50 via-white to-orange-50 p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-center sm:text-start">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-noor-purple to-noor-orange text-white flex items-center justify-center shadow-sm shrink-0">
              <Navigation className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-800 text-sm">
                {activeCoords
                  ? isAr
                    ? "تم تفعيل موقعك — المحطات مرتبة من الأقرب للأبعد"
                    : "GPS Active — Sorted Nearest First"
                  : isAr
                    ? "اكتشف أقرب محطة إليك فوراً"
                    : "Find Nearest Stations Instantly"}
              </div>
              <div className="text-xs text-slate-500">
                {activeCoords
                  ? isAr
                    ? "يتم عرض المسافة الفعلية بالكيلومتر ووقت الوصول التقريبي"
                    : "Showing real-time distance (km) and estimated arrival time"
                  : isAr
                    ? "فعّل موقعك الجغرافي في نفس الصفحة لترتيب المحطات تلقائياً"
                    : "Enable your GPS on this page to sort stations by distance"}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              onClick={handleActivateGps}
              disabled={isActivatingGps}
              className="rounded-xl bg-gradient-to-r from-noor-purple to-noor-orange text-white hover:opacity-95 font-bold text-xs h-10 px-4 shadow-md gap-2"
            >
              {isActivatingGps ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MapPin className="w-4 h-4" />
              )}
              {activeCoords
                ? isAr
                  ? "تحديث موقعي"
                  : "Refresh Location"
                : isAr
                  ? "تفعيل موقعي لعرض أقرب المحطات"
                  : "Enable My Location"}
            </Button>

            {userHeading !== null && (
              <Button
                type="button"
                variant={onRouteOnly ? "default" : "outline"}
                onClick={() => setOnRouteOnly((p) => !p)}
                className={`rounded-xl font-bold text-xs h-10 px-4 gap-2 ${
                  onRouteOnly
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : "border-emerald-300 text-emerald-700 bg-white hover:bg-emerald-50"
                }`}
              >
                <Route className="w-4 h-4" />
                {isAr ? "محطات على مساري" : "On My Route"}
              </Button>
            )}
          </div>
        </div>

        {/* Fuel Quick Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-600 flex items-center gap-1 ml-1">
            <Fuel className="w-4 h-4 text-noor-purple" />
            {isAr ? "نوع الوقود:" : "Fuel Type:"}
          </span>
          {FUEL_FILTER_OPTIONS.map((opt) => {
            const active = fuelFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFuelFilter(opt.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                  active
                    ? "bg-gradient-to-r from-noor-purple to-noor-orange text-white border-transparent shadow-sm"
                    : "bg-white text-slate-700 border-slate-200 hover:border-purple-300"
                }`}
              >
                {isAr ? opt.labelAr : opt.labelEn}
              </button>
            );
          })}
        </div>

        {/* Region Hierarchy Filters & Search */}
        <div className="flex flex-col sm:flex-row gap-2">
          <Select
            value={selectedAdminRegion}
            onValueChange={(val) => {
              setSelectedAdminRegion(val);
              setSelectedRegion("all");
            }}
          >
            <SelectTrigger className="w-full sm:w-[210px] bg-white">
              <SelectValue placeholder={isAr ? "المنطقة الإدارية" : "Admin Region"} />
            </SelectTrigger>
            <SelectContent dir={isAr ? "rtl" : "ltr"}>
              <SelectGroup>
                <SelectItem value="all">{isAr ? "كل المناطق الإدارية" : "All Admin Regions"}</SelectItem>
                {adminRegions.map((reg) => (
                  <SelectItem key={reg} value={reg}>
                    {reg}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select value={selectedRegion} onValueChange={setSelectedRegion}>
            <SelectTrigger className="w-full sm:w-[210px] bg-white">
              <SelectValue placeholder={isAr ? "المدينة / المحافظة" : "City / Governorate"} />
            </SelectTrigger>
            <SelectContent dir={isAr ? "rtl" : "ltr"}>
              <SelectGroup>
                <SelectItem value="all">{isAr ? "كل المدن والمحافظات" : "All Cities"}</SelectItem>
                {regions.map((region) => (
                  <SelectItem key={region} value={region}>
                    {region}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <div className="relative flex-1">
            <Input
              className="w-full pl-10 bg-white"
              placeholder={isAr ? "ابحث باسم المحطة أو المدينة أو الوقود..." : "Search station, city, or fuel..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          </div>
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block rounded-xl border border-slate-200 shadow-xs overflow-hidden bg-white">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead>{isAr ? "اسم المحطة" : "Station Name"}</TableHead>
                <TableHead>{isAr ? "المدينة / المنطقة" : "City / Region"}</TableHead>
                <TableHead>{isAr ? "أنواع الوقود" : "Fuel Types"}</TableHead>
                <TableHead className="text-center">
                  {isAr ? "المسافة والوصول" : "Distance & ETA"}
                </TableHead>
                <TableHead className="text-center">{isAr ? "التوجيه المباشر" : "Navigate"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentStations.map((station, idx) => {
                const isNearest = Boolean(activeCoords && currentPage === 1 && idx === 0);
                return (
                  <TableRow
                    key={station.id}
                    onClick={() => onSelectStation(station)}
                    className={`cursor-pointer transition-colors ${
                      selectedStation?.id === station.id
                        ? "bg-purple-50/70"
                        : isNearest
                          ? "bg-emerald-50/50 hover:bg-emerald-50"
                          : "hover:bg-slate-50"
                    }`}
                  >
                    <TableCell className="font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <MapPin
                          className={`w-4 h-4 shrink-0 ${
                            isNearest ? "text-emerald-600" : "text-noor-purple"
                          }`}
                        />
                        <span>{station.name}</span>
                        {isNearest && (
                          <Badge className="bg-emerald-600 text-white text-[10px]">
                            {isAr ? "الأقرب" : "Nearest"}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-slate-600 text-sm">
                      {[station.region, station.sub_region].filter(Boolean).join(" — ") || "-"}
                    </TableCell>
                    <TableCell>{renderFuelBadges(station.fuel_types, isAr)}</TableCell>
                    <TableCell className="text-center">
                      {station.distanceKm !== undefined ? (
                        <div className="inline-flex flex-col items-center">
                          <span className="font-extrabold text-noor-purple text-xs">
                            {station.distanceKm.toFixed(1)} {isAr ? "كم" : "km"}
                          </span>
                          <span className="text-[11px] text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" />~{station.etaMinutes}{" "}
                            {isAr ? "دقيقة" : "min"}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1.5">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <a
                              href={openGoogleMapsUrl(station)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs inline-flex items-center gap-1 transition-colors"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              Google Maps
                            </a>
                          </TooltipTrigger>
                          <TooltipContent>{isAr ? "فتح في خرائط جوجل" : "Open in Google Maps"}</TooltipContent>
                        </Tooltip>

                        <Tooltip>
                          <TooltipTrigger asChild>
                            <a
                              href={openWazeUrl(station)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-700 font-bold text-xs inline-flex items-center gap-1 transition-colors"
                            >
                              <Compass className="w-3.5 h-3.5" />
                              Waze
                            </a>
                          </TooltipTrigger>
                          <TooltipContent>{isAr ? "فتح في Waze" : "Navigate with Waze"}</TooltipContent>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}

              {filteredStations.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                    {isAr ? "لا توجد محطات مطابقة" : "No matching stations found"}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Mobile Responsive Cards View */}
        <div className="md:hidden space-y-3">
          {currentStations.map((station, idx) => {
            const isNearest = Boolean(activeCoords && currentPage === 1 && idx === 0);
            return (
              <div
                key={station.id}
                onClick={() => onSelectStation(station)}
                className={`rounded-2xl border p-4 bg-white shadow-xs space-y-3 transition-all ${
                  isNearest ? "border-emerald-400 bg-emerald-50/30" : "border-slate-200"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-extrabold text-slate-900 text-sm">{station.name}</h4>
                      {isNearest && (
                        <Badge className="bg-emerald-600 text-white text-[10px]">
                          {isAr ? "الأقرب" : "Nearest"}
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {[station.region, station.sub_region].filter(Boolean).join(" — ")}
                    </div>
                  </div>
                  {station.distanceKm !== undefined && (
                    <div className="text-end shrink-0">
                      <div className="text-xs font-black text-noor-purple">
                        {station.distanceKm.toFixed(1)} {isAr ? "كم" : "km"}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        ~{station.etaMinutes} {isAr ? "د" : "m"}
                      </div>
                    </div>
                  )}
                </div>

                <div>{renderFuelBadges(station.fuel_types, isAr)}</div>

                <div className="grid grid-cols-2 gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                  <a
                    href={openGoogleMapsUrl(station)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 rounded-xl bg-blue-50 text-blue-700 font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Google Maps
                  </a>
                  <a
                    href={openWazeUrl(station)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 rounded-xl bg-cyan-50 text-cyan-700 font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    Waze
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pagination */}
        {filteredStations.length > 0 && (
          <div className="mt-4">
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  >
                    {isAr ? "السابق" : "Previous"}
                  </PaginationPrevious>
                </PaginationItem>

                {Array.from({ length: Math.min(totalPages, 5) }).map((_, index) => {
                  let pageNumber: number;
                  if (totalPages <= 5) {
                    pageNumber = index + 1;
                  } else if (currentPage <= 3) {
                    pageNumber = index + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNumber = totalPages - 4 + index;
                  } else {
                    pageNumber = currentPage - 2 + index;
                  }

                  return (
                    <PaginationItem key={pageNumber}>
                      <PaginationLink
                        isActive={currentPage === pageNumber}
                        onClick={() => setCurrentPage(pageNumber)}
                        className="cursor-pointer"
                      >
                        {pageNumber}
                      </PaginationLink>
                    </PaginationItem>
                  );
                })}

                <PaginationItem>
                  <PaginationNext
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className={
                      currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"
                    }
                  >
                    {isAr ? "التالي" : "Next"}
                  </PaginationNext>
                </PaginationItem>
              </PaginationContent>
            </Pagination>

            <div className="text-center text-xs text-muted-foreground mt-2">
              {isAr ? "صفحة" : "Page"} {currentPage} {isAr ? "من" : "of"} {totalPages}
            </div>
          </div>
        )}
      </motion.div>
    </TooltipProvider>
  );
};

export default GasStationList;
