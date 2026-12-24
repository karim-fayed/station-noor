import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  Edit,
  Trash2,
  AlertTriangle,
  Search,
  X,
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  MapPin,
  Calendar,
  Fuel,
  Compass,
  CheckCircle2,
  Sparkles,
  Layers,
  Navigation,
  Loader2,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { GasStation } from "@/types/station";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { checkDuplicateStationsInList, clearStationsCache, updateStationFieldInline } from "@/services/stationService";
import { supabase, adminSupabase } from "@/integrations/supabase/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  OPERATION_STATUS_OPTIONS,
  OPERATION_TYPE_OPTIONS,
  getOperationStatusMeta,
  getOperationTypeMeta,
  normalizeOperationStatus,
  normalizeOperationType,
} from "@/constants/stationConstants";
import { SAUDI_ADMINISTRATIVE_REGIONS, inferAdminRegion } from "@/constants/saudiHierarchy";
import { hasPermission, isReadOnlyRole } from "@/constants/permissions";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLanguage } from "@/i18n/LanguageContext";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useDebounce } from "@/hooks/useDebounce";
import { textContains } from "@/utils/textUtils";
import { calculateDistance, formatDistance } from "@/utils/distanceUtils";
import { autoDetectRoadHeading, getHeadingCardinal } from "@/utils/headingUtils";
import DuplicateComparisonModal from "./DuplicateComparisonModal";

interface DuplicateClusterInfo {
  groupId: number;
  totalInGroup: number;
  orderInGroup: number; // 1 = oldest/primary, 2+ = twin
  twinIds: string[];
}

interface StationsTableProps {
  stations: GasStation[];
  onEdit: (station: GasStation) => void;
  onDelete: (station: GasStation) => void;
  filterType?: "all" | "duplicates";
  userRole?: string | null;
  userPermissions?: string[];
}

// ألوان متناسقة وفخمة لتمييز مجموعات التكرار المتعاقبة
const CLUSTER_THEMES = [
  { border: "border-amber-400", bg: "bg-amber-50/50", badge: "bg-amber-100 text-amber-800 border-amber-300", accent: "text-amber-700" },
  { border: "border-orange-400", bg: "bg-orange-50/50", badge: "bg-orange-100 text-orange-800 border-orange-300", accent: "text-orange-700" },
  { border: "border-purple-400", bg: "bg-purple-50/50", badge: "bg-purple-100 text-purple-800 border-purple-300", accent: "text-purple-700" },
  { border: "border-blue-400", bg: "bg-blue-50/50", badge: "bg-blue-100 text-blue-800 border-blue-300", accent: "text-blue-700" },
  { border: "border-emerald-400", bg: "bg-emerald-50/50", badge: "bg-emerald-100 text-emerald-800 border-emerald-300", accent: "text-emerald-700" },
  { border: "border-rose-400", bg: "bg-rose-50/50", badge: "bg-rose-100 text-rose-800 border-rose-300", accent: "text-rose-700" },
];

const StationsTable = ({
  stations,
  onEdit,
  onDelete,
  filterType = "all",
  userRole,
  userPermissions = [],
}: StationsTableProps) => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(filterType === "duplicates" ? 20 : 10);
  const [paginatedStations, setPaginatedStations] = useState<GasStation[]>([]);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [duplicateStations, setDuplicateStations] = useState<Map<string, string[]>>(new Map());
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [filteredStations, setFilteredStations] = useState<GasStation[]>([]);
  const [highlightedStationId, setHighlightedStationId] = useState<string | null>(null);

  // حالة عرض المحطة التوأم مباشرة أسفل المحطة
  const [expandedStationId, setExpandedStationId] = useState<string | null>(null);

  // حالة نافذة المقارنة التفصيلية جنبًا إلى جنب
  const [comparisonPair, setComparisonPair] = useState<{
    stationA: GasStation;
    stationB: GasStation;
  } | null>(null);

  const { t, language } = useLanguage();
  const { toast } = useToast();
  const canEditStations =
    !isReadOnlyRole(userRole) && hasPermission(userRole, userPermissions, "edit_station");
  const [adminRegionFilter, setAdminRegionFilter] = useState<string>("ALL");
  const [opTypeFilter, setOpTypeFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [inlineOverrides, setInlineOverrides] = useState<Record<string, Partial<GasStation>>>({});
  const [savingCell, setSavingCell] = useState<string | null>(null);
  const [isBulkUpdatingHeadings, setIsBulkUpdatingHeadings] = useState(false);
  const [bulkHeadingProgress, setBulkHeadingProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });

  // استخدام debounce للبحث لتحسين الأداء
  const [searchInputTerm, setSearchInputTerm] = useState<string>("");
  const debouncedSearchTerm = useDebounce(searchInputTerm, 300);

  // تحديث عدد العناصر الافتراضي عند تغيير وضع الفلترة
  useEffect(() => {
    if (filterType === "duplicates") {
      setItemsPerPage(20);
    } else {
      setItemsPerPage(10);
    }
  }, [filterType]);

  // خوارزمية تجميع المحطات المكررة وترتيبها أسفل بعضها مباشرة في مجموعات متصلة
  const groupDuplicateStations = useCallback(
    (stationsList: GasStation[], dupMap: Map<string, string[]>) => {
      if (!Array.isArray(stationsList) || !(dupMap instanceof Map)) {
        return {
          groupedDuplicateList: [] as GasStation[],
          duplicateGroupInfo: new Map<string, DuplicateClusterInfo>(),
        };
      }

      const stationById = new Map<string, GasStation>();
      stationsList.forEach((s) => stationById.set(s.id, s));

      const visited = new Set<string>();
      const groupedList: GasStation[] = [];
      const infoMap = new Map<string, DuplicateClusterInfo>();
      let currentGroupId = 1;

      for (const station of stationsList) {
        if (visited.has(station.id)) continue;
        const twins = dupMap.get(station.id);
        if (!twins || twins.length === 0) continue;

        // تجميع كافة المحطات في هذا العنقود باستخدام BFS
        const clusterIds = new Set<string>();
        const queue = [station.id];
        clusterIds.add(station.id);

        while (queue.length > 0) {
          const curId = queue.shift()!;
          const neighbors = dupMap.get(curId) || [];
          for (const nId of neighbors) {
            if (!clusterIds.has(nId) && stationById.has(nId)) {
              clusterIds.add(nId);
              queue.push(nId);
            }
          }
        }

        // تحويل المعرفات إلى كائنات وترتيبها: الأقدم أولاً (الأصلية) ثم الأحدث (المكررة)
        const clusterStations = Array.from(clusterIds)
          .map((id) => stationById.get(id)!)
          .filter(Boolean)
          .sort((a, b) => {
            const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
            if (timeA !== timeB) return timeA - timeB;
            return a.id.localeCompare(b.id);
          });

        // إضافة المحطات مرتبة أسفل بعضها مباشرة
        clusterStations.forEach((s, idx) => {
          visited.add(s.id);
          groupedList.push(s);
          const otherTwinIds = clusterStations
            .filter((o) => o.id !== s.id)
            .map((o) => o.id);

          infoMap.set(s.id, {
            groupId: currentGroupId,
            totalInGroup: clusterStations.length,
            orderInGroup: idx + 1,
            twinIds: otherTwinIds,
          });
        });

        currentGroupId++;
      }

      return {
        groupedDuplicateList: groupedList,
        duplicateGroupInfo: infoMap,
      };
    },
    []
  );

  // حساب المجموعات المرتبة للمكررات مع ضمان تهيئة الخريطة دائماً
  const { groupedDuplicateList = [], duplicateGroupInfo = new Map<string, DuplicateClusterInfo>() } = useMemo(() => {
    if (!Array.isArray(stations) || !(duplicateStations instanceof Map)) {
      return {
        groupedDuplicateList: [],
        duplicateGroupInfo: new Map<string, DuplicateClusterInfo>(),
      };
    }
    return groupDuplicateStations(stations, duplicateStations);
  }, [stations, duplicateStations, groupDuplicateStations]);

  // فلترة وتطبيق البحث على المحطات
  const filterStations = useCallback(
    (stationsList: GasStation[], term: string) => {
      const applyDropdownFilters = (list: GasStation[]) =>
        list.filter((rawStation) => {
          const override = inlineOverrides[rawStation.id];
          const station = override ? { ...rawStation, ...override } : rawStation;
          const opType = normalizeOperationType(station.operation_type, station.additional_info);
          const opStatus = normalizeOperationStatus(station.status, station.additional_info);
          const adminReg =
            station.administrative_region ||
            inferAdminRegion(station.region, Number(station.latitude), Number(station.longitude));

          if (adminRegionFilter !== "ALL" && adminReg !== adminRegionFilter) {
            return false;
          }
          if (opTypeFilter !== "ALL") {
            if (opTypeFilter === "UNASSIGNED" ? opType !== null : opType !== opTypeFilter) {
              return false;
            }
          }
          if (statusFilter !== "ALL") {
            if (statusFilter === "UNASSIGNED" ? opStatus !== null : opStatus !== statusFilter) {
              return false;
            }
          }
          return true;
        });

      const dropdownFiltered = applyDropdownFilters(stationsList);
      if (!term.trim()) return dropdownFiltered;

      const directMatches = dropdownFiltered.filter((rawStation) => {
        const override = inlineOverrides[rawStation.id];
        const station = override ? { ...rawStation, ...override } : rawStation;
        const opMeta = getOperationTypeMeta(station.operation_type, station.additional_info);
        const stMeta = getOperationStatusMeta(station.status, station.additional_info);

        return (
          textContains(station.name, term) ||
          textContains(station.administrative_region, term) ||
          textContains(station.region, term) ||
          textContains(station.sub_region, term) ||
          textContains(station.fuel_types, term) ||
          textContains(opMeta?.labelAr || station.operation_type || "", term) ||
          textContains(opMeta?.labelEn || "", term) ||
          textContains(stMeta?.labelAr || station.status || "", term) ||
          textContains(stMeta?.labelEn || "", term) ||
          textContains(String(station.latitude), term) ||
          textContains(String(station.longitude), term) ||
          textContains(station.additional_info, term)
        );
      });

      const directMatchIds = new Set(directMatches.map((s) => s.id));

      const twinIds = new Set<string>();
      directMatchIds.forEach((id) => {
        const twins = duplicateStations?.get?.(id);
        if (twins) twins.forEach((twinId) => twinIds.add(twinId));
      });

      const result = dropdownFiltered.filter(
        (station) => directMatchIds.has(station.id) || twinIds.has(station.id)
      );

      if (/^[\d\.,\s-]+$/.test(term)) {
        return result.sort((a, b) => {
          const aDup = duplicateStations?.get?.(a.id)?.length || 0;
          const bDup = duplicateStations?.get?.(b.id)?.length || 0;
          return bDup - aDup;
        });
      }

      return result;
    },
    [duplicateStations, inlineOverrides, adminRegionFilter, opTypeFilter, statusFilter]
  );

  const handleBulkAutoCalculateHeadings = async () => {
    const targets = stations.filter((raw) => {
      const merged = inlineOverrides[raw.id] ? { ...raw, ...inlineOverrides[raw.id] } : raw;
      const h = merged.heading;
      return (h === undefined || h === null || Number(h) === 0) && merged.latitude && merged.longitude;
    });

    if (targets.length === 0) {
      toast({
        title: language === "ar" ? "لا توجد محطات تحتاج لتحديث" : "No stations need heading update",
        description:
          language === "ar"
            ? "جميع المحطات لديها اتجاه مسجل بالفعل"
            : "All stations already have a non-zero heading",
      });
      return;
    }

    setIsBulkUpdatingHeadings(true);
    setBulkHeadingProgress({ done: 0, total: targets.length });
    const client = adminSupabase || supabase;
    let updatedCount = 0;

    for (let i = 0; i < targets.length; i++) {
      const st = targets[i];
      try {
        const res = await autoDetectRoadHeading(Number(st.latitude), Number(st.longitude));
        if (res && Number.isFinite(res.bearing)) {
          const { error } = await client
            .from("stations")
            .update({ heading: res.bearing, updated_at: new Date().toISOString() })
            .eq("id", st.id);

          if (!error) {
            updatedCount += 1;
            setInlineOverrides((prev) => ({
              ...prev,
              [st.id]: { ...prev[st.id], heading: res.bearing },
            }));
          }
        }
      } catch {
        // continue to next station
      }

      setBulkHeadingProgress({ done: i + 1, total: targets.length });
      // 150ms delay between OSRM requests to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, 150));
    }

    clearStationsCache();
    setIsBulkUpdatingHeadings(false);
    toast({
      title: language === "ar" ? "اكتمل احتساب الاتجاهات" : "Bulk Heading Calculation Complete",
      description:
        language === "ar"
          ? `تم تحديث اتجاه ${updatedCount} من أصل ${targets.length} محطة بنجاح`
          : `Updated heading for ${updatedCount} of ${targets.length} stations`,
    });
  };

  const handleInlineFieldUpdate = async (
    station: GasStation,
    field: "operation_type" | "status",
    newValue: string
  ) => {
    const cellKey = `${station.id}:${field}`;
    setSavingCell(cellKey);
    try {
      const updatedFields = await updateStationFieldInline(
        station.id,
        field,
        newValue,
        station.additional_info
      );
      setInlineOverrides((prev) => ({
        ...prev,
        [station.id]: {
          ...prev[station.id],
          ...updatedFields,
        },
      }));
      toast({
        title: language === "ar" ? "تم الحفظ الفوري" : "Saved",
        description:
          language === "ar"
            ? `تم تحديث ${field === "operation_type" ? "نوع التشغيل" : "حالة التشغيل"} للمحطة "${station.name}"`
            : `Updated ${field === "operation_type" ? "Operation Type" : "Status"} for "${station.name}"`,
      });
    } catch (error) {
      console.error("Inline update failed:", error);
      toast({
        title: language === "ar" ? "فشل التحديث" : "Update failed",
        description:
          language === "ar"
            ? "تعذر حفظ التعديل في قاعدة البيانات"
            : "Could not save change to database",
        variant: "destructive",
      });
    } finally {
      setSavingCell(null);
    }
  };

  // تحسين أداء البحث والفلترة باستخدام useMemo
  const filteredResults = useMemo(() => {
    // في حالة فلترة المكررات، نستخدم القائمة المجمعة والمرتبة أسفل بعضها مباشرة
    const baseList = filterType === "duplicates" ? groupedDuplicateList : stations;
    return filterStations(baseList, debouncedSearchTerm);
  }, [filterType, groupedDuplicateList, stations, filterStations, debouncedSearchTerm]);

  // تطبيق البحث والفلترة عند تغيير أي من المتغيرات
  useEffect(() => {
    setSearchTerm(debouncedSearchTerm);
    setFilteredStations(filteredResults);
    setCurrentPage(1);
  }, [debouncedSearchTerm, filteredResults]);

  // تحديث المحطات المعروضة عند تغيير الصفحة أو قائمة المحطات المفلترة
  useEffect(() => {
    const stationsToShow = filteredStations;
    const totalPagesCount = Math.max(1, Math.ceil(stationsToShow.length / itemsPerPage));

    const validCurrentPage = Math.min(currentPage, totalPagesCount);
    if (validCurrentPage !== currentPage) {
      setCurrentPage(validCurrentPage);
    }

    const indexOfLastItem = validCurrentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;

    setPaginatedStations(stationsToShow.slice(indexOfFirstItem, indexOfLastItem));
    setTotalPages(totalPagesCount);
  }, [currentPage, filteredStations, itemsPerPage]);

  // التحقق من المحطات المكررة وتحديث الخريطة
  useEffect(() => {
    const checkDuplicates = async () => {
      try {
        if (stations.length > 0) {
          const duplicates = await checkDuplicateStationsInList(stations);
          setDuplicateStations(duplicates);
        }
      } catch (error) {
        console.error("Error checking for duplicate stations:", error);
      }
    };

    checkDuplicates();
  }, [stations]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  // فتح نافذة المقارنة التفصيلية لمحطة وتوأمها
  const handleOpenComparison = (station: GasStation, twinId?: string) => {
    const targetTwinId =
      twinId ||
      duplicateGroupInfo?.get?.(station.id)?.twinIds?.[0] ||
      duplicateStations?.get?.(station.id)?.[0];

    if (!targetTwinId) return;

    const twinStation = stations.find((s) => s.id === targetTwinId);
    if (!twinStation) return;

    setComparisonPair({
      stationA: station,
      stationB: twinStation,
    });
  };

  // تبديل عرض المحطة التوأم مباشرة أسفل المحطة
  const toggleExpandStation = (stationId: string) => {
    setExpandedStationId((prev) => (prev === stationId ? null : stationId));
  };

  return (
    <TooltipProvider>
      <div className="space-y-4">
        {/* مؤشر حالة الفلترة المحدث وتوجيهات الفرز */}
        {filterType === "duplicates" && (
          <div className="bg-gradient-to-r from-orange-50 via-amber-50 to-orange-50 border-2 border-orange-200 rounded-xl p-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-orange-500 text-white rounded-lg shrink-0 mt-0.5">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-orange-900 font-bold text-base">
                      {language === "ar"
                        ? "فرز ومطابقة المحطات المكررة (مرتبة أسفل بعضها)"
                        : "Duplicate Stations Sorting (Grouped Consecutively)"}
                    </h3>
                    <Badge variant="secondary" className="bg-orange-200 text-orange-800 font-bold">
                      {language === "ar"
                        ? `${Math.floor(filteredStations.length / 2)} مجموعة (${filteredStations.length} محطة)`
                        : `${Math.floor(filteredStations.length / 2)} groups (${filteredStations.length} stations)`}
                    </Badge>
                  </div>
                  <p className="text-orange-700 text-xs mt-1 leading-relaxed">
                    {language === "ar"
                      ? "تم تجميع المحطات المكررة تلقائياً بحيث تظهر كل محطة وأسفلها مباشرة توأمها المطابق لسهولة المقارنة. اضغط على أي محطة لعرض توأمها فوراً، أو انقر على زر \"مقارنة\" لاتخاذ قرار الفرز بضغطة واحدة."
                      : "Duplicate stations are automatically grouped consecutively for easy comparison. Click on any station to view its twin, or click 'Compare' to make a sorting decision in one click."}
                  </p>
                </div>
              </div>

              {/* أزرار سريعة لاختيار حجم العرض */}
              <div className="flex items-center gap-1.5 self-end sm:self-center bg-white p-1 rounded-lg border border-orange-200 shadow-sm shrink-0">
                <span className="text-[11px] text-gray-500 px-1 font-medium">
                  {language === "ar" ? "عرض:" : "Show:"}
                </span>
                {[10, 20, "ALL"].map((sizeKey) => {
                  const label = sizeKey === "ALL" ? (language === "ar" ? "الكل" : "All") : sizeKey;
                  const isAllActive = sizeKey === "ALL" && itemsPerPage >= filteredStations.length;
                  const isActive = isAllActive || itemsPerPage === sizeKey;
                  return (
                    <button
                      key={String(sizeKey)}
                      type="button"
                      onClick={() => {
                        if (sizeKey === "ALL") {
                          setItemsPerPage(Math.max(50, filteredStations.length));
                        } else {
                          setItemsPerPage(Number(sizeKey));
                        }
                        setCurrentPage(1);
                      }}
                      className={`px-2.5 py-1 rounded text-xs font-bold transition-all ${
                        isActive
                          ? "bg-orange-500 text-white shadow-sm"
                          : "hover:bg-orange-50 text-gray-700"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* حقل البحث وفلاتر نوع التشغيل والحالة */}
        <div className="space-y-2">
          <div className="flex flex-col md:flex-row gap-2">
            <div className="relative flex-1">
              <Input
                placeholder={
                  filterType === "duplicates"
                    ? (language === "ar"
                        ? "البحث في المحطات المكررة (الاسم، المنطقة، الإحداثيات...)"
                        : "Search duplicate stations (Name, Region, Coordinates...)")
                    : language === "ar"
                      ? "ابحث بالاسم، المنطقة، نوع التشغيل، أو الحالة..."
                      : "Search by name, region, operation type, or status..."
                }
                value={searchInputTerm}
                onChange={(e) => setSearchInputTerm(e.target.value)}
                className="pl-10 pr-10 transition-all duration-200 border-noor-purple/30 focus:border-noor-purple bg-white"
                autoComplete="off"
              />
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />

              {searchInputTerm && (
                <button
                  type="button"
                  onClick={() => setSearchInputTerm("")}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 rounded-full bg-gray-200 flex items-center justify-center hover:bg-gray-300 transition-colors"
                  aria-label={language === "ar" ? "مسح البحث" : "Clear search"}
                >
                  <X className="h-3 w-3 text-gray-600" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <Select value={adminRegionFilter} onValueChange={setAdminRegionFilter}>
                <SelectTrigger className="w-full sm:w-[175px] bg-white border-noor-purple/30 text-xs font-semibold">
                  <SelectValue placeholder={language === "ar" ? "المنطقة الإدارية" : "Admin Region"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs font-semibold">
                    {language === "ar" ? "كل المناطق الإدارية" : "All Admin Regions"}
                  </SelectItem>
                  {SAUDI_ADMINISTRATIVE_REGIONS.map((reg) => (
                    <SelectItem key={reg.id} value={reg.nameAr} className="text-xs">
                      {language === "ar" ? reg.nameAr : reg.nameEn}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={opTypeFilter} onValueChange={setOpTypeFilter}>
                <SelectTrigger className="w-full sm:w-[175px] bg-white border-noor-purple/30 text-xs font-semibold">
                  <SelectValue placeholder={language === "ar" ? "نوع التشغيل" : "Operation Type"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs font-semibold">
                    {language === "ar" ? "كل أنواع التشغيل" : "All Operation Types"}
                  </SelectItem>
                  {OPERATION_TYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                      {language === "ar" ? opt.labelAr : opt.labelEn}
                    </SelectItem>
                  ))}
                  <SelectItem value="UNASSIGNED" className="text-xs text-slate-500">
                    {language === "ar" ? "غير محدد" : "Unassigned"}
                  </SelectItem>
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[185px] bg-white border-noor-purple/30 text-xs font-semibold">
                  <SelectValue placeholder={language === "ar" ? "حالة التشغيل" : "Status"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs font-semibold">
                    {language === "ar" ? "كل الحالات" : "All Statuses"}
                  </SelectItem>
                  {OPERATION_STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                      {language === "ar" ? opt.labelAr : opt.labelEn}
                    </SelectItem>
                  ))}
                  <SelectItem value="UNASSIGNED" className="text-xs text-slate-500">
                    {language === "ar" ? "غير محدد" : "Unassigned"}
                  </SelectItem>
                </SelectContent>
              </Select>

              {canEditStations && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBulkAutoCalculateHeadings}
                  disabled={isBulkUpdatingHeadings}
                  className="bg-purple-50 hover:bg-purple-100 text-noor-purple border-purple-200 font-bold text-xs gap-1.5 shrink-0"
                >
                  {isBulkUpdatingHeadings ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>
                        {bulkHeadingProgress.done}/{bulkHeadingProgress.total}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5 text-noor-orange" />
                      <span>
                        {language === "ar" ? "احتساب الاتجاهات تلقائياً" : "Auto-Calc Headings"}
                      </span>
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* عدد النتائج */}
          {(searchTerm || filterType === "duplicates" || opTypeFilter !== "ALL" || statusFilter !== "ALL") && (
            <div className="mt-2 flex items-center gap-2">
              <Badge variant="outline" className="bg-noor-purple/10 text-noor-purple border-noor-purple/20">
                {filteredStations.length} {language === "ar" ? "نتيجة معروضة" : "results shown"}
              </Badge>
              {filterType === "duplicates" && (
                <Badge variant="outline" className="bg-orange-100 text-orange-700 border-orange-200">
                  {language === "ar"
                    ? `${Math.floor(filteredStations.length / 2)} مجموعة تكرار جاهزة للفرز`
                    : `${Math.floor(filteredStations.length / 2)} duplicate groups ready for sorting`}
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* جدول المحطات */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <Table>
            <TableHeader className="bg-slate-50 border-b border-gray-200">
              <TableRow>
                <TableHead className="w-[60px] text-center">#</TableHead>
                <TableHead>{t("dashboard", "stationName")}</TableHead>
                <TableHead>{t("dashboard", "region")}</TableHead>
                <TableHead>{t("dashboard", "subRegion")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("dashboard", "fuelTypes")}</TableHead>
                <TableHead className="text-center">{language === "ar" ? "نوع التشغيل" : "Operation Type"}</TableHead>
                <TableHead className="text-center">{language === "ar" ? "حالة التشغيل" : "Status"}</TableHead>
                <TableHead className="text-center">{t("dashboard", "location")}</TableHead>
                <TableHead className="text-right">{t("dashboard", "heading")}</TableHead>
                <TableHead className="text-center w-[160px]">{t("common", "actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center py-12 text-gray-500">
                    {t("dashboard", "noStations")}
                  </TableCell>
                </TableRow>
              ) : paginatedStations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center py-12 text-gray-500">
                    {t("dashboard", "noResults")}
                  </TableCell>
                </TableRow>
              ) : (
                paginatedStations.map((station, index) => {
                  const globalIndex = (currentPage - 1) * itemsPerPage + index;
                  const groupInfo = duplicateGroupInfo?.get?.(station.id);
                  const isDuplicate = Boolean(
                    groupInfo || (duplicateStations?.get?.(station.id)?.length || 0) > 0
                  );
                  const isExpanded = expandedStationId === station.id;

                  // تحديد سمة المجموعة في وضع التكرار
                  const clusterTheme = groupInfo
                    ? CLUSTER_THEMES[(groupInfo.groupId - 1) % CLUSTER_THEMES.length]
                    : null;

                  // المحطة التوأم المقابلة
                  const twinId =
                    groupInfo?.twinIds?.[0] || duplicateStations?.get?.(station.id)?.[0];
                  const twinStation = twinId ? stations.find((s) => s.id === twinId) : null;

                  // هل هذه بداية مجموعة تكرار جديدة؟
                  const isGroupLeader = filterType === "duplicates" && groupInfo?.orderInGroup === 1;

                  return (
                    <React.Fragment key={station.id}>
                      {/* رأس مجموعة التكرار عند فلترة المكررات */}
                      {isGroupLeader && (
                        <tr className="bg-slate-100/90 border-t-2 border-slate-300 text-xs">
                          <td colSpan={8} className="py-2.5 px-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-3 py-1 rounded-full font-bold text-xs border shadow-xs ${clusterTheme?.badge}`}
                                >
                                  {language === "ar"
                                    ? `مجموعة التكرار #${groupInfo.groupId}`
                                    : `Duplicate Group #${groupInfo.groupId}`}
                                </span>
                                <span className="font-bold text-slate-800 text-sm">{station.name}</span>
                                <span className="text-slate-500 text-xs">
                                  {language === "ar"
                                    ? `(${groupInfo.totalInGroup} محطات مكررة متطابقة معروضتان أسفل بعضهما)`
                                    : `(${groupInfo.totalInGroup} duplicate twin stations displayed consecutively)`}
                                </span>
                              </div>

                              {twinStation && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenComparison(station, twinStation.id);
                                  }}
                                  className="h-7 text-xs bg-white text-orange-700 border-orange-300 hover:bg-orange-50 font-bold flex items-center gap-1.5 shadow-sm"
                                >
                                  <ArrowRightLeft className="w-3.5 h-3.5 text-orange-500" />
                                  {language === "ar"
                                    ? "مقارنة وفرز هذه المجموعة جنبًا إلى جنب"
                                    : "Compare & Sort This Group Side-by-Side"}
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}

                      {/* سطر المحطة */}
                      <TableRow
                        className={`
                          cursor-pointer transition-colors duration-150
                          ${filterType === "duplicates" && clusterTheme ? clusterTheme.bg : isDuplicate ? "bg-amber-50/40" : ""}
                          ${highlightedStationId === station.id ? "ring-2 ring-orange-500 ring-inset bg-orange-100/40" : ""}
                          ${highlightedStationId && twinId === highlightedStationId ? "ring-2 ring-purple-500 ring-inset bg-purple-50/50" : ""}
                          ${isExpanded ? "border-b-0 bg-amber-100/30" : ""}
                          hover:bg-slate-50
                        `}
                        onClick={() => {
                          if (isDuplicate) {
                            toggleExpandStation(station.id);
                          }
                        }}
                        onMouseEnter={() => {
                          if (twinId) setHighlightedStationId(station.id);
                        }}
                        onMouseLeave={() => setHighlightedStationId(null)}
                      >
                        {/* عمود الترقيم */}
                        <TableCell className="text-center font-medium text-xs text-gray-500">
                          {filterType === "duplicates" && groupInfo ? (
                            <div className="flex flex-col items-center">
                              <span className="font-bold text-gray-800">#{groupInfo.groupId}</span>
                              <span className="text-[10px] text-gray-400">
                                {groupInfo.orderInGroup === 1
                                  ? (language === "ar" ? "أصلية" : "Primary")
                                  : (language === "ar" ? "مكررة" : "Duplicate")}
                              </span>
                            </div>
                          ) : (
                            globalIndex + 1
                          )}
                        </TableCell>

                        {/* اسم المحطة */}
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-gray-900">{station.name}</span>

                            {isDuplicate && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenComparison(station, twinId);
                                    }}
                                    className="cursor-pointer inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200 transition-colors"
                                  >
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                    {groupInfo
                                      ? groupInfo.orderInGroup === 1
                                        ? (language === "ar" ? "الأصلية (الأقدم)" : "Original (Primary)")
                                        : (language === "ar" ? "توأم مكرر" : "Duplicate Twin")
                                      : (language === "ar" ? "مكررة" : "Duplicate")}
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="bg-slate-900 text-white text-xs p-2">
                                  {language === "ar"
                                    ? "انقر لفتح مقارنة المحطتين وفرزهما"
                                    : "Click to compare and sort the two stations"}
                                </TooltipContent>
                              </Tooltip>
                            )}

                            {isDuplicate && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleExpandStation(station.id);
                                }}
                                className="p-1 hover:bg-gray-200/60 rounded text-gray-500 hover:text-gray-900 transition-colors"
                                title={
                                  isExpanded
                                    ? (language === "ar" ? "طي المحطة التوأم" : "Collapse twin station")
                                    : (language === "ar" ? "إظهار المحطة التوأم أسفلها" : "Show twin station below")
                                }
                              >
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4 text-orange-600" />
                                ) : (
                                  <ChevronDown className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </div>
                        </TableCell>

                        {/* المنطقة / المحافظة + المنطقة الإدارية */}
                        <TableCell className="text-gray-700">
                          <div className="font-medium text-gray-800">{station.region || "-"}</div>
                          {(station.administrative_region || inferAdminRegion(station.region, Number(station.latitude), Number(station.longitude))) && (
                            <div className="text-[10px] text-purple-600/80 font-medium">
                              {station.administrative_region || inferAdminRegion(station.region, Number(station.latitude), Number(station.longitude))}
                            </div>
                          )}
                        </TableCell>

                        {/* الحي / الموقع الفرعي */}
                        <TableCell className="text-gray-700">{station.sub_region || "-"}</TableCell>

                        {/* أنواع الوقود */}
                        <TableCell className="hidden md:table-cell">
                          {station.fuel_types ? (
                            <span className="text-xs bg-slate-100 text-slate-800 px-2 py-0.5 rounded">
                              {station.fuel_types}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">-</span>
                          )}
                        </TableCell>

                        {/* نوع التشغيل (Inline Quick Edit) */}
                        <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                          {(() => {
                            const mergedStation = inlineOverrides[station.id]
                              ? { ...station, ...inlineOverrides[station.id] }
                              : station;
                            const opMeta = getOperationTypeMeta(
                              mergedStation.operation_type,
                              mergedStation.additional_info
                            );
                            const currentVal = opMeta?.value ?? "";
                            const isSaving = savingCell === `${station.id}:operation_type`;

                            if (!canEditStations) {
                              return (
                                <Badge
                                  variant="outline"
                                  className={`text-[11px] font-bold px-2.5 py-0.5 ${
                                    opMeta
                                      ? opMeta.badgeClass
                                      : "bg-slate-100 text-slate-500 border-slate-200"
                                  }`}
                                >
                                  {opMeta
                                    ? language === "ar"
                                      ? opMeta.labelAr
                                      : opMeta.labelEn
                                    : "-"}
                                </Badge>
                              );
                            }

                            return (
                              <Select
                                value={currentVal}
                                disabled={isSaving}
                                onValueChange={(val) =>
                                  handleInlineFieldUpdate(mergedStation, "operation_type", val)
                                }
                              >
                                <SelectTrigger className="h-7 w-auto min-w-[125px] mx-auto border-0 bg-transparent p-0 shadow-none focus:ring-0 justify-center [&>svg]:hidden">
                                  <Badge
                                    variant="outline"
                                    className={`cursor-pointer text-[11px] font-bold px-2.5 py-0.5 transition-all ${
                                      opMeta
                                        ? opMeta.badgeClass
                                        : "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200/70"
                                    } ${isSaving ? "opacity-60" : ""}`}
                                  >
                                    {opMeta
                                      ? language === "ar"
                                        ? opMeta.labelAr
                                        : opMeta.labelEn
                                      : language === "ar"
                                        ? "تحديد النوع"
                                        : "Set Type"}
                                  </Badge>
                                </SelectTrigger>
                                <SelectContent>
                                  {OPERATION_TYPE_OPTIONS.map((opt) => (
                                    <SelectItem key={opt.value} value={opt.value} className="text-xs font-semibold">
                                      <span className="inline-flex items-center gap-2">
                                        <span className={`w-2 h-2 rounded-full ${opt.dotClass}`} />
                                        {language === "ar" ? opt.labelAr : opt.labelEn}
                                      </span>
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            );
                          })()}
                        </TableCell>

                        {/* حالة التشغيل (Inline Quick Edit) */}
                        <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                          {(() => {
                            const mergedStation = inlineOverrides[station.id]
                              ? { ...station, ...inlineOverrides[station.id] }
                              : station;
                            const stMeta = getOperationStatusMeta(
                              mergedStation.status,
                              mergedStation.additional_info
                            );
                            const currentVal = stMeta?.value ?? "";
                            const isSaving = savingCell === `${station.id}:status`;

                            if (!canEditStations) {
                              return (
                                <Badge
                                  variant="outline"
                                  className={`text-[11px] font-bold px-2.5 py-0.5 ${
                                    stMeta
                                      ? stMeta.badgeClass
                                      : "bg-slate-100 text-slate-500 border-slate-200"
                                  }`}
                                >
                                  {stMeta
                                    ? language === "ar"
                                      ? stMeta.labelAr
                                      : stMeta.labelEn
                                    : "-"}
                                </Badge>
                              );
                            }

                            return (
                              <Select
                                value={currentVal}
                                disabled={isSaving}
                                onValueChange={(val) =>
                                  handleInlineFieldUpdate(mergedStation, "status", val)
                                }
                              >
                                <SelectTrigger className="h-7 w-auto min-w-[135px] mx-auto border-0 bg-transparent p-0 shadow-none focus:ring-0 justify-center [&>svg]:hidden">
                                  <Badge
                                    variant="outline"
                                    className={`cursor-pointer text-[11px] font-bold px-2.5 py-0.5 transition-all ${
                                      stMeta
                                        ? stMeta.badgeClass
                                        : "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200/70"
                                    } ${isSaving ? "opacity-60" : ""}`}
                                  >
                                    {stMeta
                                      ? language === "ar"
                                        ? stMeta.labelAr
                                        : stMeta.labelEn
                                      : language === "ar"
                                        ? "تحديد الحالة"
                                        : "Set Status"}
                                  </Badge>
                                </SelectTrigger>
                                <SelectContent>
                                  {OPERATION_STATUS_OPTIONS.map((opt) => (
                                    <SelectItem key={opt.value} value={opt.value} className="text-xs font-semibold">
                                      <span className="inline-flex items-center gap-2">
                                        <span className={`w-2 h-2 rounded-full ${opt.dotClass}`} />
                                        {language === "ar" ? opt.labelAr : opt.labelEn}
                                      </span>
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            );
                          })()}
                        </TableCell>

                        {/* الإحداثيات */}
                        <TableCell className="text-center text-xs font-mono dir-ltr text-gray-600">
                          <div>{station.latitude?.toFixed(5)}</div>
                          <div>{station.longitude?.toFixed(5)}</div>
                        </TableCell>

                        {/* زاوية الاتجاه */}
                        <TableCell className="text-right font-mono text-xs">
                          {(() => {
                            const effectiveHeading =
                              inlineOverrides[station.id]?.heading !== undefined
                                ? inlineOverrides[station.id]?.heading
                                : station.heading;

                            if (effectiveHeading === undefined || effectiveHeading === null) {
                              return <span className="text-slate-400">-</span>;
                            }

                            const deg = Math.round(Number(effectiveHeading));
                            return (
                              <span className="inline-flex items-center gap-1.5">
                                <Navigation
                                  className="w-3.5 h-3.5 text-noor-purple shrink-0 transition-transform"
                                  style={{ transform: `rotate(${deg}deg)` }}
                                />
                                <span>{deg}°</span>
                                <span className="text-[10px] text-slate-500 font-sans">
                                  ({language === "ar"
                                    ? getHeadingCardinal(deg).ar
                                    : (getHeadingCardinal(deg).abbr || getHeadingCardinal(deg).en)})
                                </span>
                              </span>
                            );
                          })()}
                        </TableCell>

                        {/* الإجراءات */}
                        <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1">
                            {/* زر مقارنة التوأم المباشر للمحطات المكررة */}
                            {isDuplicate && twinStation && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleOpenComparison(station, twinStation.id)}
                                    className="h-8 px-2 text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 font-bold text-xs"
                                  >
                                    <ArrowRightLeft className="w-3.5 h-3.5 ml-1 text-orange-600" />
                                    {language === "ar" ? "مقارنة" : "Compare"}
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent side="top">
                                  {language === "ar"
                                    ? "مقارنة تفصيلية مع المحطة التوأم لاتخاذ القرار"
                                    : "Detailed side-by-side comparison with twin station"}
                                </TooltipContent>
                              </Tooltip>
                            )}

                            {(userRole === "owner" || userPermissions.includes("edit_station")) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onEdit(station)}
                                className="h-8 w-8 p-0 text-blue-600 hover:bg-blue-50"
                                title={language === "ar" ? "تعديل المحطة" : "Edit Station"}
                              >
                                <Edit size={15} />
                              </Button>
                            )}

                            {(userRole === "owner" || userPermissions.includes("delete_station")) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onDelete(station)}
                                className="h-8 w-8 p-0 text-red-600 hover:bg-red-50"
                                title={language === "ar" ? "حذف المحطة" : "Delete Station"}
                              >
                                <Trash2 size={15} />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>

                      {/* عرض المحطة التوأم المقابلة مباشرة أسفل المحطة عند الضغط عليها */}
                      {isExpanded && twinStation && (
                        <tr className="bg-amber-50/70 border-b-2 border-amber-300">
                          <td colSpan={8} className="p-4">
                            <div className="bg-white rounded-xl border border-amber-200 p-4 shadow-sm space-y-3">
                              {/* عنوان التوأم */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-100">
                                <div className="flex items-center gap-2">
                                  <div className="p-1.5 bg-amber-500 text-white rounded-lg">
                                    <Sparkles className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <h5 className="font-bold text-gray-900 text-sm flex items-center gap-2">
                                      {language === "ar" ? "المحطة التوأم المطابقة:" : "Matching Twin Station:"} {twinStation.name}
                                      <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-300 text-[10px]">
                                        {language === "ar" ? "توأم مطابق" : "Matching Twin"}
                                      </Badge>
                                    </h5>
                                    <span className="text-[11px] text-gray-500 font-mono">
                                      {language === "ar" ? "المعرف:" : "ID:"} {twinStation.id}
                                    </span>
                                  </div>
                                </div>

                                {/* المسافة بينهما */}
                                {station.latitude && station.longitude && twinStation.latitude && twinStation.longitude && (
                                  <Badge className="bg-orange-100 text-orange-800 border-orange-300 font-bold text-xs">
                                    {language === "ar" ? "المسافة بينهما:" : "Distance:"}{" "}
                                    {formatDistance(
                                      calculateDistance(
                                        station.latitude,
                                        station.longitude,
                                        twinStation.latitude,
                                        twinStation.longitude
                                      ),
                                      language
                                    )}
                                  </Badge>
                                )}
                              </div>

                              {/* شبكة تفاصيل التوأم المقابل */}
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                                <div className="bg-slate-50 p-2.5 rounded-lg border border-gray-100">
                                  <span className="text-gray-500 block text-[10px] mb-1">
                                    {language === "ar" ? "المنطقة والحي:" : "Region & Sub-location:"}
                                  </span>
                                  <span className="font-semibold text-gray-800">
                                    {twinStation.region} - {twinStation.sub_region || (language === "ar" ? "غير محدد" : "Not specified")}
                                  </span>
                                </div>

                                <div className="bg-slate-50 p-2.5 rounded-lg border border-gray-100">
                                  <span className="text-gray-500 block text-[10px] mb-1">
                                    {language === "ar" ? "أنواع الوقود:" : "Fuel Types:"}
                                  </span>
                                  <span className="font-semibold text-gray-800">
                                    {twinStation.fuel_types || (language === "ar" ? "غير مسجلة" : "Not recorded")}
                                  </span>
                                </div>

                                <div className="bg-slate-50 p-2.5 rounded-lg border border-gray-100">
                                  <span className="text-gray-500 block text-[10px] mb-1">
                                    {language === "ar" ? "الإحداثيات والاتجاه:" : "Coordinates & Heading:"}
                                  </span>
                                  <span className="font-mono text-gray-800 dir-ltr text-[11px]">
                                    {twinStation.latitude?.toFixed(4)}, {twinStation.longitude?.toFixed(4)} ({twinStation.heading || 0}°)
                                  </span>
                                </div>

                                <div className="bg-slate-50 p-2.5 rounded-lg border border-gray-100">
                                  <span className="text-gray-500 block text-[10px] mb-1">
                                    {language === "ar" ? "تاريخ الإنشاء:" : "Created At:"}
                                  </span>
                                  <span className="text-gray-800">
                                    {twinStation.created_at
                                      ? new Date(twinStation.created_at).toLocaleDateString(language === "ar" ? "ar-SA" : "en-US")
                                      : (language === "ar" ? "غير محدد" : "Not specified")}
                                  </span>
                                </div>
                              </div>

                              {/* أزرار القرار السريعة للتوأم */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleOpenComparison(station, twinStation.id)}
                                  className="text-xs bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold h-8 flex items-center gap-1.5 shadow-sm border-0"
                                >
                                  <ArrowRightLeft className="w-3.5 h-3.5" />
                                  {language === "ar"
                                    ? "فتح المقارنة الشاملة جنبًا إلى جنب"
                                    : "Open Full Side-by-Side Comparison"}
                                </Button>

                                <div className="flex items-center gap-2">
                                  {(userRole === "owner" || userPermissions.includes("delete_station")) && (
                                    <>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => onDelete(twinStation)}
                                        className="text-xs text-red-600 border-red-200 hover:bg-red-50 h-8"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 ml-1" />
                                        {language === "ar"
                                          ? `حذف المحطة التوأم المقابلة (${twinStation.name})`
                                          : `Delete Twin Station (${twinStation.name})`}
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => onDelete(station)}
                                        className="text-xs text-gray-700 border-gray-300 hover:bg-gray-100 h-8"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 ml-1" />
                                        {language === "ar"
                                          ? `حذف هذه المحطة (${station.name})`
                                          : `Delete This Station (${station.name})`}
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </TableBody>
          </Table>

          {/* التنقل بين الصفحات */}
          {filteredStations.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 border-t border-gray-200 bg-white gap-3">
              <div className="text-xs text-gray-500">
                {t("dashboard", "page")} {currentPage} {t("dashboard", "of")} {totalPages}
                <span className="mx-2">|</span>
                {language === "ar"
                  ? `إجمالي النتائج: ${filteredStations.length} محطة`
                  : `Total results: ${filteredStations.length} stations`}
                {filterType === "duplicates" &&
                  (language === "ar"
                    ? ` (${Math.floor(filteredStations.length / 2)} مجموعة تكرار)`
                    : ` (${Math.floor(filteredStations.length / 2)} duplicate groups)`)}
              </div>

              <Pagination className="justify-center sm:justify-end">
                <PaginationContent className="gap-1">
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                      className={`${
                        currentPage === 1 ? "pointer-events-none opacity-40" : ""
                      } bg-slate-50 hover:bg-slate-100 text-xs h-8`}
                    >
                      {t("common", "previous")}
                    </PaginationPrevious>
                  </PaginationItem>

                  {Array.from({ length: totalPages }).map((_, index) => {
                    const pageNumber = index + 1;
                    if (
                      pageNumber === 1 ||
                      pageNumber === totalPages ||
                      (pageNumber >= currentPage - 1 && pageNumber <= currentPage + 1)
                    ) {
                      return (
                        <PaginationItem key={pageNumber}>
                          <PaginationLink
                            isActive={currentPage === pageNumber}
                            onClick={() => handlePageChange(pageNumber)}
                            className={`h-8 w-8 text-xs ${
                              currentPage === pageNumber
                                ? "bg-orange-500 text-white hover:bg-orange-600"
                                : "hover:bg-slate-100"
                            }`}
                          >
                            {pageNumber}
                          </PaginationLink>
                        </PaginationItem>
                      );
                    }
                    if (
                      (pageNumber === currentPage - 2 && pageNumber > 1) ||
                      (pageNumber === currentPage + 2 && pageNumber < totalPages)
                    ) {
                      return (
                        <PaginationItem key={`ellipsis-${pageNumber}`}>
                          <span className="px-1 text-gray-400 text-xs">...</span>
                        </PaginationItem>
                      );
                    }
                    return null;
                  })}

                  <PaginationItem>
                    <PaginationNext
                      onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                      className={`${
                        currentPage === totalPages ? "pointer-events-none opacity-40" : ""
                      } bg-slate-50 hover:bg-slate-100 text-xs h-8`}
                    >
                      {t("common", "next")}
                    </PaginationNext>
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </div>
      </div>

      {/* نافذة المقارنة التفصيلية جنبًا إلى جنب */}
      <DuplicateComparisonModal
        isOpen={Boolean(comparisonPair)}
        onClose={() => setComparisonPair(null)}
        stationA={comparisonPair?.stationA || null}
        stationB={comparisonPair?.stationB || null}
        onDeleteStation={(station) => {
          setComparisonPair(null);
          onDelete(station);
        }}
        onEditStation={(station) => {
          setComparisonPair(null);
          onEdit(station);
        }}
        userRole={userRole}
        userPermissions={userPermissions}
      />
    </TooltipProvider>
  );
};

export default StationsTable;
