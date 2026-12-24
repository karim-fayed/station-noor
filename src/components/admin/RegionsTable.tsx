import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Edit,
  Trash2,
  AlertCircle,
  AlertTriangle,
  Copy,
  ArrowRightLeft,
  Search,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  MapPin,
  RefreshCw,
  Eye,
  Filter,
} from "lucide-react";
import { SaudiCity } from "@/types/station";
import EditCityDialog from "./EditCityDialog";
import { DuplicateRegionComparisonModal } from "./DuplicateRegionComparisonModal";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";
import { useDebounce } from "@/hooks/useDebounce";
import { calculateDistance, formatDistance } from "@/utils/distanceUtils";
import { normalizeArabicText, normalizeText, textContains } from "@/utils/textUtils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SAUDI_ADMINISTRATIVE_REGIONS,
  getDistrictsForCity,
  inferAdminRegion,
} from "@/constants/saudiHierarchy";

interface DuplicateClusterInfo {
  groupId: number;
  totalInGroup: number;
  orderInGroup: number; // 1 = الأساسية/الأقدم, 2+ = توأم مكرر
  twinKeys: string[];
  matchReason?: string;
}

interface RegionsTableProps {
  regions: SaudiCity[];
  onRegionUpdated: () => void;
  onRegionDeleted: () => void;
  userRole?: string | null;
  userPermissions?: string[];
  initialFilterType?: "all" | "duplicates";
  onDuplicateCountChange?: (count: number) => void;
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

export const getRegionKey = (r: SaudiCity, index = 0): string => {
  if (r.id !== undefined && r.id !== null) return String(r.id);
  return `reg_${r.nameAr}_${r.nameEn || ""}_${index}`;
};

const RegionsTable: React.FC<RegionsTableProps> = ({
  regions,
  onRegionUpdated,
  onRegionDeleted,
  userRole,
  userPermissions = [],
  initialFilterType = "all",
  onDuplicateCountChange,
}) => {
  const [filterType, setFilterType] = useState<"all" | "duplicates">(initialFilterType);
  const [editingRegion, setEditingRegion] = useState<SaudiCity | null>(null);
  const [deletingRegion, setDeletingRegion] = useState<SaudiCity | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isScanning, setIsScanning] = useState(false);

  useEffect(() => {
    if (initialFilterType) {
      setFilterType(initialFilterType);
    }
  }, [initialFilterType]);
  const [expandedRegionKey, setExpandedRegionKey] = useState<string | null>(null);
  const [highlightedRegionKey, setHighlightedRegionKey] = useState<string | null>(null);

  // حالة نافذة المقارنة التفصيلية جنبًا إلى جنب
  const [comparisonPair, setComparisonPair] = useState<{
    regionA: SaudiCity;
    regionB: SaudiCity;
  } | null>(null);

  // البحث وفلتر المنطقة الإدارية
  const [adminRegionFilter, setAdminRegionFilter] = useState<string>("all");
  const [searchInput, setSearchInput] = useState<string>("");
  const debouncedSearchTerm = useDebounce(searchInput, 250);

  const { toast } = useToast();
  const { t, language } = useLanguage();

  // 1. خوارزمية ذكية لاكتشاف التكرار في المناطق
  // تفحص تطابق الاسم العربي الموحد (normalizeArabicText) أو الاسم الإنجليزي أو التقارب الجغرافي (< 5 كم)
  const duplicateAnalysis = useMemo(() => {
    if (!Array.isArray(regions) || regions.length === 0) {
      return {
        duplicatePairs: new Map<string, string[]>(),
        groupedDuplicateList: [] as SaudiCity[],
        duplicateGroupInfo: new Map<string, DuplicateClusterInfo>(),
        totalDuplicateRegions: 0,
        duplicateGroupsCount: 0,
        regionByKey: new Map<string, SaudiCity>(),
      };
    }

    const regionByKey = new Map<string, SaudiCity>();
    const keyByIndex: string[] = [];

    regions.forEach((r, idx) => {
      const key = getRegionKey(r, idx);
      regionByKey.set(key, r);
      keyByIndex.push(key);
    });

    // بناء شبكة التجاور (Adjacency Graph) وخريطة أسباب التكرار
    const adjacency = new Map<string, Set<string>>();
    const matchReasons = new Map<string, string>();
    keyByIndex.forEach((k) => adjacency.set(k, new Set<string>()));

    for (let i = 0; i < regions.length; i++) {
      const rA = regions[i];
      const keyA = keyByIndex[i];
      const normArA = normalizeArabicText(rA.nameAr);
      const normEnA = rA.nameEn ? normalizeText(rA.nameEn) : "";

      for (let j = i + 1; j < regions.length; j++) {
        const rB = regions[j];
        const keyB = keyByIndex[j];
        const normArB = normalizeArabicText(rB.nameAr);
        const normEnB = rB.nameEn ? normalizeText(rB.nameEn) : "";

        // حساب المسافة الجغرافية الدقيقة بين المنطقتين
        const distKm = calculateDistance(rA.latitude, rA.longitude, rB.latitude, rB.longitude);
        const exactCoords = distKm < 0.2 || (Math.abs(rA.latitude - rB.latitude) < 0.001 && Math.abs(rA.longitude - rB.longitude) < 0.001);

        // معيار 1: الموقع الجغرافي التقريبي المشترك (أقل من أو يساوي 15 كم)
        const approxGeoMatch = distKm <= 15.0;

        // معيار 2: تطابق الاسم العربي (بعد إزالة التشكيل وتوحيد الألف والياء والهمزات)
        const arabicMatch = normArA.length > 0 && normArA === normArB;

        // معيار 3: تطابق الاسم الإنجليزي
        const englishMatch = normEnA.length > 0 && normEnB.length > 0 && normEnA === normEnB;

        // معيار 4: تشابه جزئي في الاسم مع مسافة إقليمية قريبة (< 35 كم)
        const nameSimilarity = (normArA.length >= 3 && normArB.length >= 3 && (normArA.includes(normArB) || normArB.includes(normArA))) ||
                               (normEnA.length >= 3 && normEnB.length >= 3 && (normEnA.includes(normEnB) || normEnB.includes(normArB)));
        const regionalNameMatch = distKm <= 35.0 && nameSimilarity;

        let detectedReason = "";
        if (exactCoords) {
          detectedReason = "تطابق تام في الموقع والإحداثيات الجغرافية";
        } else if (approxGeoMatch) {
          detectedReason = `نفس الموقع الجغرافي التقريبي (${formatDistance(distKm, "ar")})`;
        } else if (arabicMatch) {
          detectedReason = "تطابق كامل في الاسم العربي";
        } else if (englishMatch) {
          detectedReason = "تطابق كامل في الاسم الإنجليزي";
        } else if (regionalNameMatch) {
          detectedReason = `تشابه في الاسم ونطاق جغرافي متقارب (${formatDistance(distKm, "ar")})`;
        }

        if (detectedReason) {
          adjacency.get(keyA)?.add(keyB);
          adjacency.get(keyB)?.add(keyA);
          matchReasons.set(`${keyA}_${keyB}`, detectedReason);
          matchReasons.set(`${keyB}_${keyA}`, detectedReason);
        }
      }
    }

    // تجميع الكتل (Clusters) بواسطة BFS لضمان فرز المحطات/المناطق المتطابقة أسفل بعضها مباشرة
    const visited = new Set<string>();
    const groupedList: SaudiCity[] = [];
    const infoMap = new Map<string, DuplicateClusterInfo>();
    const pairsMap = new Map<string, string[]>();
    let currentGroupId = 1;

    for (const startKey of keyByIndex) {
      if (visited.has(startKey)) continue;

      const neighbors = Array.from(adjacency.get(startKey) || []);
      if (neighbors.length === 0) continue;

      // كتلة مكررة مكتشفة
      const clusterKeys = new Set<string>([startKey]);
      const queue = [startKey];

      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const n of adjacency.get(cur) || []) {
          if (!clusterKeys.has(n)) {
            clusterKeys.add(n);
            queue.push(n);
          }
        }
      }

      // فرز أعضاء الكتلة: الأقدم/الأصغر ID أولاً، ثم الأحدث
      const clusterRegions = Array.from(clusterKeys)
        .map((k) => regionByKey.get(k)!)
        .filter(Boolean)
        .sort((a, b) => {
          const idA = Number(a.id) || 0;
          const idB = Number(b.id) || 0;
          if (idA && idB && idA !== idB) return idA - idB;
          const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
          const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
          return timeA - timeB;
        });

      // تحديد السبب الرئيسي لتكرار هذه المجموعة
      let primaryClusterReason = "";
      for (const k1 of clusterKeys) {
        for (const k2 of clusterKeys) {
          const r = matchReasons.get(`${k1}_${k2}`);
          if (r) {
            primaryClusterReason = r;
            break;
          }
        }
        if (primaryClusterReason) break;
      }

      // إضافة أعضاء الكتلة متتاليين مباشرة "أسفل بعضهم"
      clusterRegions.forEach((reg, orderIdx) => {
        const key = getRegionKey(reg);
        visited.add(key);
        groupedList.push(reg);

        const otherTwinKeys = clusterRegions
          .filter((o) => getRegionKey(o) !== key)
          .map((o) => getRegionKey(o));

        pairsMap.set(key, otherTwinKeys);

        // السبب المحدد لهذه المنطقة مقارنة مع التوأم
        const specificReason = otherTwinKeys.length > 0
          ? matchReasons.get(`${key}_${otherTwinKeys[0]}`) || primaryClusterReason
          : primaryClusterReason;

        infoMap.set(key, {
          groupId: currentGroupId,
          totalInGroup: clusterRegions.length,
          orderInGroup: orderIdx + 1,
          twinKeys: otherTwinKeys,
          matchReason: specificReason,
        });
      });

      currentGroupId++;
    }

    return {
      duplicatePairs: pairsMap,
      groupedDuplicateList: groupedList,
      duplicateGroupInfo: infoMap,
      totalDuplicateRegions: groupedList.length,
      duplicateGroupsCount: currentGroupId - 1,
      regionByKey,
    };
  }, [regions]);

  const {
    duplicatePairs,
    groupedDuplicateList,
    duplicateGroupInfo,
    totalDuplicateRegions,
    duplicateGroupsCount,
    regionByKey,
  } = duplicateAnalysis;

  // إشعار المكون الأب بعدد المكررات
  useEffect(() => {
    if (onDuplicateCountChange) {
      onDuplicateCountChange(totalDuplicateRegions);
    }
  }, [totalDuplicateRegions, onDuplicateCountChange]);

  // دالة فحص وتدقيق التكرار مع إشعار للمستخدم
  const handleDeepScan = () => {
    setIsScanning(true);
    setTimeout(() => {
      setIsScanning(false);
      if (totalDuplicateRegions > 0) {
        toast({
          title: "نتيجة فحص المناطق",
          description: `تم اكتشاف ${totalDuplicateRegions} منطقة مكررة ضمن ${duplicateGroupsCount} مجموعة. يمكنك مراجعتها وحذف التكرارات الآن.`,
          variant: "default",
        });
        setFilterType("duplicates");
      } else {
        toast({
          title: "نتيجة فحص المناطق",
          description: `تم فحص جميع المناطق (${regions.length} منطقة): لا توجد أي مناطق مكررة، قاعدة البيانات سليمة 100%.`,
          variant: "default",
        });
      }
    }, 450);
  };

  // فلترة وبحث المناطق المعروضة
  const displayedRegions = useMemo(() => {
    let baseList = filterType === "duplicates" ? groupedDuplicateList : regions;

    if (adminRegionFilter !== "all") {
      baseList = baseList.filter((r) => {
        const adminReg =
          r.administrative_region || inferAdminRegion(r.nameAr, r.latitude, r.longitude);
        return adminReg === adminRegionFilter;
      });
    }

    if (!debouncedSearchTerm.trim()) {
      return baseList;
    }

    const term = debouncedSearchTerm.trim();
    return baseList.filter((r) => {
      const adminReg =
        r.administrative_region || inferAdminRegion(r.nameAr, r.latitude, r.longitude) || "";
      return (
        textContains(r.nameAr, term) ||
        textContains(adminReg, term) ||
        (r.nameEn && textContains(r.nameEn, term)) ||
        textContains(String(r.latitude), term) ||
        textContains(String(r.longitude), term)
      );
    });
  }, [filterType, groupedDuplicateList, regions, adminRegionFilter, debouncedSearchTerm]);

  // فتح نافذة المقارنة التفصيلية
  const handleOpenComparison = (regionA: SaudiCity, twinKey: string) => {
    const regionB = regionByKey.get(twinKey);
    if (!regionB) return;
    setComparisonPair({ regionA, regionB });
  };

  // دالة حذف المنطقة
  const confirmDeleteRegion = async () => {
    if (!deletingRegion) return;

    try {
      setIsLoading(true);

      let deleteQuery = supabase.from("cities").delete();

      if (deletingRegion.id !== undefined && deletingRegion.id !== null) {
        deleteQuery = deleteQuery.eq("id", deletingRegion.id);
      } else {
        deleteQuery = deleteQuery
          .eq("name_ar", deletingRegion.nameAr)
          .eq("name_en", deletingRegion.nameEn || "");
      }

      const { error } = await deleteQuery;

      if (error) {
        console.error("خطأ في حذف المنطقة:", error);
        throw error;
      }

      setDeletingRegion(null);
      if (comparisonPair) setComparisonPair(null);

      toast({
        title: t("dashboard", "regionDeletedSuccess"),
        description: t("dashboard", "regionDeletedDesc", { name: deletingRegion.nameAr }),
      });

      onRegionDeleted();
    } catch (error: any) {
      console.error("خطأ في حذف المنطقة:", error);
      toast({
        title: "خطأ في حذف المنطقة",
        description: error.message || "حدث خطأ أثناء حذف المنطقة",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // دالة حذف جماعي لمجموعة مكررة
  const handleRemoveGroupDuplicates = async (groupInfo: DuplicateClusterInfo) => {
    try {
      setIsLoading(true);
      const twinKeys = groupInfo.twinKeys;
      let deleted = 0;

      for (const k of twinKeys) {
        const twin = regionByKey.get(k);
        if (!twin) continue;

        let query = supabase.from("cities").delete();
        if (twin.id !== undefined && twin.id !== null) {
          query = query.eq("id", twin.id);
        } else {
          query = query.eq("name_ar", twin.nameAr).eq("name_en", twin.nameEn || "");
        }

        const { error } = await query;
        if (!error) deleted++;
      }

      toast({
        title: t("dashboard", "duplicatesDeletedSuccess"),
        description: `تم حذف ${deleted} نسخة مكررة بنجاح والاحتفاظ بالمنطقة الأساسية.`,
      });

      onRegionDeleted();
    } catch (error: any) {
      console.error("خطأ في إزالة التكرارات:", error);
      toast({
        title: t("dashboard", "error"),
        description: error.message || "فشل في إزالة التكرارات",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* شريط الأدوات والتحكم بالفرز والتكرار */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
        {/* حقل البحث */}
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="بحث بالاسم العربي أو الإنجليزي أو الإحداثيات..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pr-9 h-9 text-xs"
          />
        </div>

        {/* أزرار الفلترة: المنطقة الإدارية + جميع المناطق vs المكررة فقط */}
        <div className="flex flex-wrap items-center gap-2">
          <Select value={adminRegionFilter} onValueChange={setAdminRegionFilter}>
            <SelectTrigger className="w-[185px] h-8 text-xs bg-white border-purple-200 font-medium">
              <SelectValue placeholder="المنطقة الإدارية" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs font-semibold">
                كل المناطق الإدارية (13)
              </SelectItem>
              {SAUDI_ADMINISTRATIVE_REGIONS.map((reg) => (
                <SelectItem key={reg.id} value={reg.nameAr} className="text-xs">
                  {reg.nameAr}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="inline-flex rounded-md border border-slate-200 p-0.5 bg-slate-100 text-xs">
            <button
              type="button"
              onClick={() => setFilterType("all")}
              className={`px-3 py-1.5 rounded-sm font-medium transition-all ${
                filterType === "all"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              جميع المناطق ({regions.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType("duplicates")}
              className={`px-3 py-1.5 rounded-sm font-medium transition-all flex items-center gap-1.5 ${
                filterType === "duplicates"
                  ? "bg-amber-500 text-white shadow-xs font-bold"
                  : totalDuplicateRegions > 0
                  ? "text-amber-700 hover:bg-amber-100/60 font-semibold"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              المكررة فقط
              {totalDuplicateRegions > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-600 text-white font-mono">
                  {totalDuplicateRegions}
                </span>
              )}
            </button>
          </div>

          {/* زر الفحص الذكي والتدقيق */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleDeepScan}
            disabled={isScanning || isLoading}
            className="h-8 text-xs border-orange-200 text-orange-700 hover:bg-orange-50 font-medium flex items-center gap-1.5"
            title="فحص فوري لقاعدة بيانات المناطق لاكتشاف أي تشابه أو تكرار"
          >
            <Sparkles className={`h-3.5 w-3.5 ${isScanning ? "animate-spin text-orange-500" : ""}`} />
            فحص وتدقيق التكرار
          </Button>
        </div>
      </div>

      {/* بنر إحصائي عند وجود مناطق مكررة */}
      {totalDuplicateRegions > 0 && filterType === "duplicates" && (
        <div className="p-4 bg-gradient-to-r from-amber-50 via-orange-50 to-yellow-50 border border-amber-200 rounded-lg shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-500 text-white rounded-lg shadow-xs">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-amber-900">
                  تم اكتشاف {totalDuplicateRegions} منطقة مكررة موزعة على {duplicateGroupsCount} مجموعة
                </h3>
                <p className="text-xs text-amber-700 mt-0.5">
                  تُعرض المناطق المكررة أسفل بعضها مباشرة لتسهيل المقارنة واتخاذ القرار بحذف النسخة الزائدة أو دمجها.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-white/80 text-amber-800 border-amber-300 text-xs">
                {duplicateGroupsCount} مجموعات تكرار
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFilterType("all")}
                className="h-7 text-xs text-slate-600 hover:bg-white"
              >
                عرض كل المناطق
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* الجدول الرئيسي للمناطق */}
      <div className="rounded-md border border-slate-200 overflow-hidden bg-white shadow-xs">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50 hover:bg-slate-50">
              <TableHead className="text-right font-bold text-slate-700">{t("dashboard", "regionNameAr")}</TableHead>
              <TableHead className="text-right font-bold text-slate-700">المنطقة الإدارية والأحياء التابعة</TableHead>
              <TableHead className="text-right font-bold text-slate-700">{t("dashboard", "regionNameEn")}</TableHead>
              <TableHead className="text-right font-bold text-slate-700">{t("dashboard", "latitude")}</TableHead>
              <TableHead className="text-right font-bold text-slate-700">{t("dashboard", "longitude")}</TableHead>
              <TableHead className="text-center font-bold text-slate-700 w-[180px]">{t("common", "actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {displayedRegions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12">
                  <div className="flex flex-col items-center justify-center text-slate-500">
                    <CheckCircle2 className="h-10 w-10 text-emerald-500 mb-2" />
                    <p className="font-semibold text-slate-700">
                      {filterType === "duplicates"
                        ? "سجل المناطق نظيف تماماً! لا توجد أي مناطق مكررة."
                        : t("dashboard", "noRegionsToShow")}
                    </p>
                    {filterType === "duplicates" && (
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => setFilterType("all")}
                        className="text-noor-purple text-xs mt-1"
                      >
                        العودة لعرض جميع المناطق
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              displayedRegions.map((region, idx) => {
                const regKey = getRegionKey(region, idx);
                const groupInfo = duplicateGroupInfo?.get(regKey);
                const isDuplicate = Boolean(groupInfo);
                const isExpanded = expandedRegionKey === regKey;

                // سمة المجموعة في وضع التكرار
                const clusterTheme = groupInfo
                  ? CLUSTER_THEMES[(groupInfo.groupId - 1) % CLUSTER_THEMES.length]
                  : null;

                // المنطقة التوأم المقابلة
                const twinKey = groupInfo?.twinKeys?.[0];
                const twinRegion = twinKey ? regionByKey.get(twinKey) : null;

                // هل هذه بداية مجموعة تكرار جديدة في وضع التكرار؟
                const isGroupLeader = filterType === "duplicates" && groupInfo?.orderInGroup === 1;

                // حساب المسافة عن التوأم إن وجد
                let distToTwin = "";
                if (twinRegion) {
                  const d = calculateDistance(
                    region.latitude,
                    region.longitude,
                    twinRegion.latitude,
                    twinRegion.longitude
                  );
                  distToTwin = d < 0.1 ? "تطابق تام (0 متر)" : formatDistance(d, "ar");
                }

                return (
                  <React.Fragment key={regKey}>
                    {/* رأس مجموعة التكرار عند فلترة المكررات */}
                    {isGroupLeader && groupInfo && (
                      <tr className="bg-slate-100/90 border-t-2 border-slate-300 text-xs">
                        <td colSpan={6} className="py-2.5 px-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2.5 py-0.5 rounded-full font-bold text-xs border shadow-xs ${clusterTheme?.badge}`}
                              >
                                مجموعة التكرار #{groupInfo.groupId}
                              </span>
                              <span className="font-bold text-slate-800 text-sm">{region.nameAr}</span>
                              <span className="text-slate-500 text-xs">
                                ({groupInfo.totalInGroup} مناطق مكررة معروضتان أسفل بعضهما)
                              </span>
                              {groupInfo.matchReason && (
                                <span className="bg-white/90 text-amber-800 px-2.5 py-0.5 rounded-full border border-amber-300 text-[11px] font-semibold shadow-2xs">
                                  {groupInfo.matchReason}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {twinRegion && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenComparison(region, twinKey);
                                  }}
                                  className="h-7 text-xs bg-white text-orange-700 border-orange-300 hover:bg-orange-50 font-bold flex items-center gap-1 shadow-xs"
                                >
                                  <ArrowRightLeft className="w-3 h-3 text-orange-500" />
                                  مقارنة وفرز هذه المجموعة جنبًا إلى جنب
                                </Button>
                              )}

                              {(userRole === "owner" || userPermissions.includes("delete_region")) && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRemoveGroupDuplicates(groupInfo);
                                  }}
                                  disabled={isLoading}
                                  className="h-7 text-xs bg-white text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                                  title="الاحتفاظ بالمنطقة الأساسية وحذف النسخ المكررة الأخرى"
                                >
                                  <Trash2 className="w-3 h-3 ml-1" />
                                  حذف التكرارات الزائدة
                                </Button>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}

                    {/* سطر المنطقة */}
                    <TableRow
                      onClick={() => isDuplicate && setExpandedRegionKey(isExpanded ? null : regKey)}
                      className={`
                        cursor-pointer transition-colors duration-150
                        ${filterType === "duplicates" && clusterTheme ? clusterTheme.bg : isDuplicate ? "bg-amber-50/40" : ""}
                        ${highlightedRegionKey === regKey ? "ring-2 ring-orange-500 ring-inset bg-orange-100/40" : ""}
                        ${isExpanded ? "border-b-0 bg-amber-100/30" : ""}
                        hover:bg-slate-50
                      `}
                    >
                      <TableCell className="font-medium">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-slate-900 font-semibold">{region.nameAr}</span>
                          {isDuplicate && groupInfo && (
                            <Badge
                              variant="outline"
                              className={`text-[10px] py-0 px-2 font-medium ${
                                groupInfo.orderInGroup === 1
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                  : "bg-amber-100 text-amber-800 border-amber-300"
                              }`}
                            >
                              {groupInfo.orderInGroup === 1 ? "الأساسية (الأقدم)" : "نسخة مكررة"}
                            </Badge>
                          )}
                          {isDuplicate && groupInfo?.matchReason && (
                            <span className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-normal hidden md:inline-block">
                              {groupInfo.matchReason}
                            </span>
                          )}
                          {isDuplicate && (
                            <span className="text-slate-400 text-xs">
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="align-top">
                        {(() => {
                          const adminReg =
                            region.administrative_region ||
                            inferAdminRegion(region.nameAr, region.latitude, region.longitude);
                          const districts = getDistrictsForCity(region.nameAr);
                          return (
                            <div className="space-y-1">
                              {adminReg ? (
                                <Badge
                                  variant="outline"
                                  className="text-[11px] bg-purple-50 text-noor-purple border-purple-200 font-semibold"
                                >
                                  {adminReg}
                                </Badge>
                              ) : (
                                <span className="text-xs text-slate-400">غير مصنف</span>
                              )}
                              {districts.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {districts.slice(0, 3).map((d) => (
                                    <span
                                      key={d}
                                      className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600"
                                    >
                                      {d}
                                    </span>
                                  ))}
                                  {districts.length > 3 && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium">
                                      +{districts.length - 3}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </TableCell>

                      <TableCell className="text-slate-600">{region.nameEn || "-"}</TableCell>

                      <TableCell className="font-mono text-xs text-slate-600">{region.latitude}</TableCell>

                      <TableCell className="font-mono text-xs text-slate-600">{region.longitude}</TableCell>

                      <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-center items-center gap-1.5">
                          {/* زر المقارنة جنبًا إلى جنب عند وجود توأم */}
                          {isDuplicate && twinRegion && (
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => handleOpenComparison(region, twinKey!)}
                              title="مقارنة تفصيلية جنبًا إلى جنب مع المنطقة المكررة"
                              className="h-8 w-8 text-orange-600 border-orange-200 hover:bg-orange-50 hover:text-orange-700"
                            >
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                            </Button>
                          )}

                          {/* زر تعديل المنطقة */}
                          {(userRole === "owner" || userPermissions.includes("edit_region")) && (
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => setEditingRegion(region)}
                              title={t("dashboard", "editRegion")}
                              className="h-8 w-8 text-slate-600 hover:text-noor-purple hover:bg-purple-50"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                          )}

                          {/* زر حذف المنطقة */}
                          {(userRole === "owner" || userPermissions.includes("delete_region")) && (
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => setDeletingRegion(region)}
                              title={t("dashboard", "deleteRegion")}
                              className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>

                    {/* سطر فرعي ممتد يظهر عند النقر على السطر لعرض المنطقة التوأم وتفاصيلها */}
                    {isExpanded && twinRegion && (
                      <tr className="bg-amber-100/25 border-b-2 border-amber-300/60 text-xs">
                        <td colSpan={5} className="py-3 px-6">
                          <div className="bg-white rounded-lg p-3.5 border border-amber-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-amber-100 text-amber-800 rounded-lg">
                                <ArrowRightLeft className="w-4 h-4" />
                              </div>
                              <div>
                                <span className="font-bold text-slate-800 text-xs block">
                                  المنطقة المطابقة المقابلة: {twinRegion.nameAr} ({twinRegion.nameEn || "-"})
                                </span>
                                <div className="flex items-center gap-3 text-slate-500 text-[11px] mt-0.5">
                                  <span className="flex items-center gap-1">
                                    <MapPin className="w-3 h-3 text-amber-600" />
                                    المسافة الجغرافية: <b>{distToTwin}</b>
                                  </span>
                                  <span>
                                    الإحداثيات: {twinRegion.latitude}, {twinRegion.longitude}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleOpenComparison(region, twinKey!)}
                                className="h-7 text-xs text-orange-700 border-orange-300 hover:bg-orange-50 font-medium"
                              >
                                <ArrowRightLeft className="w-3 h-3 ml-1" />
                                فتح المقارنة التفصيلية
                              </Button>

                              {(userRole === "owner" || userPermissions.includes("delete_region")) && (
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => setDeletingRegion(region)}
                                  className="h-7 text-xs"
                                >
                                  <Trash2 className="w-3 h-3 ml-1" />
                                  حذف هذه النسخة
                                </Button>
                              )}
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
      </div>

      {/* نافذة تعديل المنطقة */}
      {editingRegion && (
        <EditCityDialog
          isOpen={!!editingRegion}
          onClose={() => setEditingRegion(null)}
          onCityUpdated={() => {
            setEditingRegion(null);
            onRegionUpdated();
          }}
          city={editingRegion}
        />
      )}

      {/* نافذة المقارنة جنبًا إلى جنب للمناطق المكررة */}
      {comparisonPair && (
        <DuplicateRegionComparisonModal
          isOpen={!!comparisonPair}
          onClose={() => setComparisonPair(null)}
          regionA={comparisonPair.regionA}
          regionB={comparisonPair.regionB}
          onDeleteRegion={(reg) => {
            setDeletingRegion(reg);
          }}
          onEditRegion={(reg) => {
            setEditingRegion(reg);
          }}
          userRole={userRole}
          userPermissions={userPermissions}
        />
      )}

      {/* نافذة تأكيد حذف المنطقة الفردية */}
      <AlertDialog open={!!deletingRegion} onOpenChange={() => !isLoading && setDeletingRegion(null)}>
        <AlertDialogContent className={language === "ar" ? "rtl" : "ltr"}>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <Trash2 className="h-5 w-5" />
              {t("dashboard", "deleteRegionConfirmTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-600 text-sm mt-2">
              {t("dashboard", "deleteRegionConfirmDesc").replace("{name}", deletingRegion?.nameAr || "")}
              <span className="block mt-2 text-xs text-amber-700 bg-amber-50 p-2 rounded border border-amber-200">
                تنبيه: سيتم إزالة المنطقة من قاعدة بيانات المناطق. إذا كانت هناك محطات مسجلة بهذه المنطقة فقد تحتاج لتحديث منطقتها.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading}>{t("common", "cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteRegion}
              disabled={isLoading}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isLoading ? t("common", "loading") : t("common", "delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default RegionsTable;
