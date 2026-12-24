import React, { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GasStation } from "@/types/station";
import { fetchStations } from "@/services/stationService";
import { parseLocationInput } from "@/utils/locationParser";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "@/contexts/LocationContext";
import { useUserLocation } from "@/hooks/useUserLocation";
import {
  FIELD_INSPECTION_ITEMS,
  FieldAnswerEntry,
  InspectionResultValue,
  STATION_CATEGORIES,
  calculateFieldInspectionMetrics,
} from "@/constants/fieldMonitoringTemplates";
import {
  LicensesSummary,
  fieldMonitoringService,
} from "@/services/fieldMonitoring";
import { supabase } from "@/integrations/supabase/client";
import SignaturePadInput from "./SignaturePadInput";
import { EnglishDateInput, toEnglishDigits } from "./EnglishDateAndNumber";
import {
  AlertTriangle,
  Camera,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ExternalLink,
  LocateFixed,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

interface FieldInspectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  stations: GasStation[];
  assignedStationIds?: string[];
  isScopedInspector?: boolean;
  inspectorName: string;
  onSubmitted: () => void;
}

const RESULT_OPTIONS: InspectionResultValue[] = [
  "مطابق",
  "غير مطابق",
  "لا ينطبق",
  "لم يتم التحقق",
];

const SEVERITY_BADGE: Record<string, string> = {
  جسيمة: "bg-red-100 text-red-800 border-red-300",
  عالية: "bg-orange-100 text-orange-800 border-orange-300",
  متوسطة: "bg-amber-100 text-amber-800 border-amber-300",
  منخفضة: "bg-slate-100 text-slate-700 border-slate-300",
};

const FieldInspectionModal: React.FC<FieldInspectionModalProps> = ({
  isOpen,
  onClose,
  stations,
  assignedStationIds,
  isScopedInspector = false,
  inspectorName,
  onSubmitted,
}) => {
  const { toast } = useToast();
  const { userLocation: savedGpsLocation } = useLocation();
  const { location: appUserLocation, refreshLocation } = useUserLocation();
  const [stationId, setStationId] = useState("");
  const [visitType, setVisitType] = useState<"periodic" | "surprise" | "follow_up" | "reopen">("periodic");
  const [stationCategory, setStationCategory] = useState<string>("ب");
  const [visitDate, setVisitDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [licenses, setLicenses] = useState<LicensesSummary>({});
  const [activeSection, setActiveSection] = useState<string>("ALL");
  const [answers, setAnswers] = useState<Record<number, FieldAnswerEntry>>({});
  const [summaryNotes, setSummaryNotes] = useState("");
  const [signature, setSignature] = useState("");
  const [uploadingItemId, setUploadingItemId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [activeStep, setActiveStep] = useState<"station" | "checklist" | "sign">("station");
  const [stationSearch, setStationSearch] = useState("");
  const [isStationDropdownOpen, setIsStationDropdownOpen] = useState(false);
  const [fallbackStations, setFallbackStations] = useState<GasStation[]>([]);
  const [nearestCandidates, setNearestCandidates] = useState<
    Array<{ station: GasStation; distanceKm: number }>
  >([]);
  const [isLocatingNearest, setIsLocatingNearest] = useState(false);
  const [nearestDistanceKm, setNearestDistanceKm] = useState<number | null>(null);
  const [gpsFeedback, setGpsFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [showMetaDetails, setShowMetaDetails] = useState(true);

  const allStations = useMemo(() => {
    const base = stations && stations.length > 0 ? stations : fallbackStations;
    if (isScopedInspector && Array.isArray(assignedStationIds)) {
      const allowedSet = new Set(assignedStationIds.map(String));
      return base.filter((s) => allowedSet.has(String(s.id)));
    }
    return base;
  }, [stations, fallbackStations, isScopedInspector, assignedStationIds]);

  useEffect(() => {
    if (isOpen && (!stations || stations.length === 0) && fallbackStations.length === 0) {
      fetchStations({ includeAdminFields: true })
        .then((list) => setFallbackStations(list))
        .catch(() => {});
    }
  }, [isOpen, stations, fallbackStations.length]);

  const computeDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const selectedStation = useMemo(
    () => allStations.find((s) => String(s.id) === String(stationId)),
    [allStations, stationId]
  );

  const filteredStations = useMemo(() => {
    const q = stationSearch.trim();
    if (!q) return allStations.slice(0, 80);

    // إذا لصق المستخدم إحداثيات أو رابط خرائط جوجل في خانة البحث، نرتب المحطات حسب الأقرب لتلك النقطة!
    const parsedCoords = parseLocationInput(q);
    if (parsedCoords) {
      return allStations
        .filter((s) => Number.isFinite(Number(s.latitude)) && Number.isFinite(Number(s.longitude)))
        .map((s) => ({
          s,
          d: computeDistanceKm(parsedCoords.lat, parsedCoords.lng, Number(s.latitude), Number(s.longitude)),
        }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 15)
        .map((x) => x.s);
    }

    const lower = q.toLowerCase();
    return allStations
      .filter(
        (s) =>
          (s.name || "").toLowerCase().includes(lower) ||
          (s.region || "").toLowerCase().includes(lower) ||
          (s.administrative_region || "").toLowerCase().includes(lower) ||
          (s.sub_region || "").toLowerCase().includes(lower)
      )
      .slice(0, 80);
  }, [allStations, stationSearch]);

  const handleSelectNearestStation = async () => {
    setGpsFeedback(null);
    let pool = allStations;
    if (!pool || pool.length === 0) {
      setIsLocatingNearest(true);
      try {
        pool = await fetchStations({ includeAdminFields: true });
        setFallbackStations(pool);
      } catch {
        setIsLocatingNearest(false);
        setGpsFeedback({ type: "error", message: "تعذر تحميل قائمة المحطات من قاعدة البيانات." });
        return;
      }
    }

    if (!pool || pool.length === 0) {
      setIsLocatingNearest(false);
      setGpsFeedback({ type: "error", message: "لا توجد محطات محمّلة حالياً في القائمة." });
      return;
    }

    const applyClosestFromCoords = (lat1: number, lon1: number, sourceLabel: string) => {
      const ranked: Array<{ station: GasStation; distanceKm: number }> = [];
      for (const s of pool) {
        const lat2 = Number(s.latitude);
        const lon2 = Number(s.longitude);
        if (!Number.isFinite(lat2) || !Number.isFinite(lon2) || (lat2 === 0 && lon2 === 0)) continue;
        const km = computeDistanceKm(lat1, lon1, lat2, lon2);
        ranked.push({ station: s, distanceKm: Math.round(km * 10) / 10 });
      }
      ranked.sort((a, b) => a.distanceKm - b.distanceKm);
      setIsLocatingNearest(false);

      if (ranked.length > 0) {
        const top = ranked[0];
        setNearestCandidates(ranked.slice(0, 5));
        setStationId(String(top.station.id));
        setNearestDistanceKm(top.distanceKm);
        setStationSearch("");
        setIsStationDropdownOpen(false);
        setGpsFeedback({
          type: "success",
          message: `تم اختيار أقرب محطة: ${top.station.name} (${top.station.region}) — على بُعد ${top.distanceKm} كم (${sourceLabel})`,
        });
      } else {
        setGpsFeedback({ type: "error", message: "لم يتم العثور على محطات بإحداثيات صالحة." });
      }
    };

    setIsLocatingNearest(true);

    // 1. محاولة GPS سريعة بسباق Promise.race صارم (2.2 ثانية كحد أقصى لا يعلّق أبداً)
    const liveGps = await Promise.race([
      new Promise<{ lat: number; lng: number } | null>((resolve) => {
        if (typeof navigator === "undefined" || !navigator.geolocation) {
          resolve(null);
          return;
        }
        try {
          navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
            () => resolve(null),
            { enableHighAccuracy: true, timeout: 2000, maximumAge: 120000 }
          );
        } catch {
          resolve(null);
        }
      }),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2200)),
    ]);

    if (liveGps) {
      applyClosestFromCoords(liveGps.lat, liveGps.lng, "GPS مباشر");
      return;
    }

    // 2. قراءة آخر موقع محفوظ للمستخدم في المتصفح إن وُجد
    if (savedGpsLocation?.latitude && savedGpsLocation?.longitude) {
      applyClosestFromCoords(
        Number(savedGpsLocation.latitude),
        Number(savedGpsLocation.longitude),
        "موقعك المحفوظ"
      );
      return;
    }

    try {
      const rawLocal = localStorage.getItem("user_location_data");
      if (rawLocal) {
        const parsed = JSON.parse(rawLocal);
        if (parsed?.latitude && parsed?.longitude) {
          applyClosestFromCoords(Number(parsed.latitude), Number(parsed.longitude), "موقعك المحفوظ");
          return;
        }
      }
    } catch {
      // تجاهل
    }

    // 3. تحديد الموقع الفوري عبر الشبكة (سباق بين خدمتين بمهلة 2 ثانية)
    const fetchJsonWithTimeout = async (url: string, ms: number) => {
      const ctrl = new AbortController();
      const tid = window.setTimeout(() => ctrl.abort(), ms);
      try {
        const r = await fetch(url, { signal: ctrl.signal });
        window.clearTimeout(tid);
        if (!r.ok) return null;
        return await r.json();
      } catch {
        window.clearTimeout(tid);
        return null;
      }
    };

    const [ipWho, ipApi] = await Promise.all([
      fetchJsonWithTimeout("https://ipwho.is/", 2000),
      fetchJsonWithTimeout("https://ipapi.co/json/", 2000),
    ]);

    if (ipWho && ipWho.latitude && ipWho.longitude) {
      applyClosestFromCoords(
        Number(ipWho.latitude),
        Number(ipWho.longitude),
        `موقع الشبكة${ipWho.city ? ` - ${ipWho.city}` : ""}`
      );
      return;
    }

    if (ipApi && ipApi.latitude && ipApi.longitude) {
      applyClosestFromCoords(
        Number(ipApi.latitude),
        Number(ipApi.longitude),
        `موقع الشبكة${ipApi.city ? ` - ${ipApi.city}` : ""}`
      );
      return;
    }

    if (appUserLocation?.latitude && appUserLocation?.longitude) {
      applyClosestFromCoords(
        Number(appUserLocation.latitude),
        Number(appUserLocation.longitude),
        appUserLocation.city ? `الشبكة - ${appUserLocation.city}` : "موقع الشبكة"
      );
      return;
    }

    // 4. الملاذ الأخير الفوري لضمان عدم التعطل نهائياً
    applyClosestFromCoords(24.7136, 46.6753, "الموقع الافتراضي - الرياض");
  };

  const markSectionCompliant = () => {
    setAnswers((prev) => {
      const next = { ...prev };
      for (const item of visibleItems) {
        if (!next[item.id]?.result) {
          next[item.id] = { ...next[item.id], result: "مطابق" };
        }
      }
      return next;
    });
    toast({ title: "تم تحديد البنود غير المقيّمة في هذا القسم كـ (مطابق)" });
  };

  const sections = useMemo(
    () => Array.from(new Set(FIELD_INSPECTION_ITEMS.map((i) => i.section))),
    []
  );

  const visibleItems = useMemo(
    () =>
      activeSection === "ALL"
        ? FIELD_INSPECTION_ITEMS
        : FIELD_INSPECTION_ITEMS.filter((i) => i.section === activeSection),
    [activeSection]
  );

  const metrics = useMemo(() => calculateFieldInspectionMetrics(answers), [answers]);

  const setResult = (itemId: number, result: InspectionResultValue) => {
    setAnswers((prev) => ({
      ...prev,
      [itemId]: { ...prev[itemId], result },
    }));
  };

  const updateAnswerField = (itemId: number, field: keyof FieldAnswerEntry, val: string) => {
    setAnswers((prev) => ({
      ...prev,
      [itemId]: { result: prev[itemId]?.result || "غير مطابق", ...prev[itemId], [field]: val },
    }));
  };

  const handlePhotoUpload = async (itemId: number, file?: File) => {
    if (!file) return;
    try {
      setUploadingItemId(itemId);
      const url = await fieldMonitoringService.uploadEvidencePhoto(file, "inspections");
      updateAnswerField(itemId, "photoUrl", url);
      toast({ title: "تم ضغط الصورة ورفعها بنجاح" });
    } catch (err: any) {
      toast({
        title: "تعذر رفع الصورة",
        description: err.message || "يرجى المحاولة مرة أخرى",
        variant: "destructive",
      });
    } finally {
      setUploadingItemId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stationId) {
      setActiveStep("station");
      toast({ title: "اختر المحطة أولاً", variant: "destructive" });
      return;
    }
    if (metrics.totalApplicable === 0) {
      setActiveStep("checklist");
      toast({ title: "قيّم بنداً واحداً على الأقل قبل الحفظ", variant: "destructive" });
      return;
    }

    try {
      setIsSaving(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      let gpsLat: number | null = null;
      let gpsLng: number | null = null;
      if (navigator.geolocation) {
        await new Promise<void>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              gpsLat = Number(pos.coords.latitude.toFixed(6));
              gpsLng = Number(pos.coords.longitude.toFixed(6));
              resolve();
            },
            () => resolve(),
            { timeout: 3000 }
          );
        });
      }

      await fieldMonitoringService.createInspection({
        station_id: stationId,
        inspector_id: user?.id || null,
        inspector_name: inspectorName || user?.email || "مفتش ميداني",
        visit_type: visitType,
        station_category: stationCategory,
        operation_type: selectedStation?.operation_type || null,
        visit_date: visitDate,
        compliance_rate: metrics.complianceRate,
        total_applicable: metrics.totalApplicable,
        compliant_count: metrics.compliantCount,
        non_compliant_count: metrics.nonCompliantCount,
        critical_count: metrics.criticalCount,
        high_count: metrics.highCount,
        medium_count: metrics.mediumCount,
        low_count: metrics.lowCount,
        licenses_json: licenses,
        answers_json: answers,
        summary_notes: summaryNotes,
        inspector_signature: signature,
        approval_status: "submitted",
        gps_lat: gpsLat,
        gps_lng: gpsLng,
      });

      toast({
        title: "تم حفظ محضر الرقابة الميدانية",
        description: `نسبة الامتثال: ${metrics.complianceRate}% (${metrics.nonCompliantCount} مخالفة)`,
      });
      onSubmitted();
      onClose();
    } catch (err: any) {
      toast({
        title: "خطأ أثناء حفظ الزيارة",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const STEP_ORDER: Array<"station" | "checklist" | "sign"> = ["station", "checklist", "sign"];
  const currentStepIdx = STEP_ORDER.indexOf(activeStep);
  const answeredTotalCount = Object.keys(answers).length;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="rtl w-screen h-[100dvh] max-w-none rounded-none sm:max-w-4xl sm:w-[96vw] sm:h-auto sm:max-h-[92vh] sm:rounded-2xl p-0 gap-0 overflow-hidden bg-white flex flex-col [&>button:last-child]:hidden">
        <DialogHeader className="bg-gradient-to-r from-noor-purple via-purple-700 to-noor-orange px-4 sm:px-5 py-3 sm:py-4 text-white text-right shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-white/15 shrink-0">
                <ClipboardCheck className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-sm sm:text-lg font-bold text-white leading-snug">
                  محضر الرقابة الميدانية (97 بنداً)
                </DialogTitle>
                <DialogDescription className="text-[11px] sm:text-xs text-white/85 leading-relaxed">
                  تقييم فوري للامتثال والمخالفات الميدانية
                </DialogDescription>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Badge className="bg-white text-noor-purple font-black text-xs sm:text-sm px-2.5 py-1">
                {metrics.complianceRate}%
              </Badge>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="p-2 rounded-xl bg-white/15 hover:bg-white/30 text-white transition-colors"
              >
                <X className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
            </div>
          </div>
        </DialogHeader>

        {/* شريط الخطوات الثلاث الاحترافي للجوال وسطح المكتب */}
        <div className="px-3 sm:px-4 py-2 border-b border-slate-200/80 bg-slate-50/90 shrink-0">
          <div className="grid grid-cols-3 gap-1.5">
            {[
              {
                id: "station",
                shortLabel: "1. المحطة والتراخيص",
                fullLabel: "1. بيانات المحطة والتراخيص",
              },
              {
                id: "checklist",
                shortLabel: `2. البنود (${answeredTotalCount}/97)`,
                fullLabel: `2. بنود الفحص (${answeredTotalCount}/${FIELD_INSPECTION_ITEMS.length})`,
              },
              {
                id: "sign",
                shortLabel: "3. التوقيع والحفظ",
                fullLabel: "3. الملاحظات وتوقيع المفتش",
              },
            ].map((step) => {
              const active = activeStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStep(step.id as any)}
                  className={`px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all text-center truncate ${
                    active
                      ? "bg-noor-purple text-white shadow-xs"
                      : "bg-white text-slate-600 border border-slate-200/80 hover:text-slate-900"
                  }`}
                >
                  <span className="sm:hidden">{step.shortLabel}</span>
                  <span className="hidden sm:inline">{step.fullLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-hidden flex flex-col">
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
          {activeStep === "station" && (
            <div className="bg-slate-50/90 p-3 sm:p-4 rounded-2xl border border-slate-200 space-y-3.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-bold text-noor-purple block">
                    اختيار المحطة الميدانية *
                  </Label>
                  {isScopedInspector && (
                    <Badge variant="outline" className="bg-purple-50 text-noor-purple border-purple-200 text-[10px] font-mono" lang="en">
                      محطاتك المسندة: {allStations.length}
                    </Badge>
                  )}
                </div>
                {isScopedInspector && allStations.length === 0 && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                    لا توجد محطات مسندة لحسابك حالياً. يرجى التواصل مع الإدارة لتوزيع المحطات من تبويب "توزيع المراقبين".
                  </div>
                )}

                {/* محدّد المحطة التفاعلي الموحّد بعرض كامل مريح للجوال */}
                <div className="relative space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <Input
                        value={stationSearch}
                        onFocus={() => setIsStationDropdownOpen(true)}
                        onChange={(e) => {
                          setStationSearch(e.target.value);
                          setIsStationDropdownOpen(true);
                        }}
                        placeholder={
                          selectedStation
                            ? `المختارة: ${selectedStation.name} (${selectedStation.region})`
                            : `ابحث باسم المحطة أو المدينة (${allStations.length} محطة)...`
                        }
                        className={`h-11 sm:h-10 pr-9 pl-8 text-xs bg-white rounded-xl ${
                          selectedStation ? "border-purple-400 font-bold text-noor-purple" : ""
                        }`}
                      />
                      {(stationSearch || isStationDropdownOpen) && (
                        <button
                          type="button"
                          onClick={() => {
                            setStationSearch("");
                            setIsStationDropdownOpen(false);
                          }}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                          aria-label="إغلاق القائمة"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSelectNearestStation}
                      disabled={isLocatingNearest}
                      className="h-11 sm:h-10 px-4 text-xs rounded-xl border-purple-300 text-white bg-gradient-to-r from-noor-purple to-noor-orange hover:opacity-95 shrink-0 font-bold shadow-xs"
                    >
                      {isLocatingNearest ? (
                        <Loader2 className="h-4 w-4 animate-spin ml-1.5" />
                      ) : (
                        <LocateFixed className="h-4 w-4 ml-1.5" />
                      )}
                      <span>{isLocatingNearest ? "جاري تحديد موقعك..." : "تحديد أقرب محطة لموقعي (GPS)"}</span>
                    </Button>
                  </div>

                  {/* القائمة المنسدلة المباشرة للبحث والاختيار */}
                  {isStationDropdownOpen && (
                    <div className="max-h-52 overflow-y-auto rounded-xl border border-purple-200 bg-white shadow-lg divide-y divide-slate-100 z-30">
                      {filteredStations.length === 0 ? (
                        <div className="p-3 text-center text-xs text-slate-500">
                          لا توجد محطات مطابقة للبحث "{stationSearch}"
                        </div>
                      ) : (
                        filteredStations.map((s) => {
                          const isSelected = String(s.id) === String(stationId);
                          return (
                            <button
                              key={String(s.id)}
                              type="button"
                              onClick={() => {
                                setStationId(String(s.id));
                                setNearestDistanceKm(null);
                                setStationSearch("");
                                setIsStationDropdownOpen(false);
                              }}
                              className={`w-full text-right px-3 py-2.5 text-xs flex items-center justify-between gap-2 hover:bg-purple-50 transition-colors ${
                                isSelected ? "bg-purple-50 font-bold text-noor-purple" : "text-slate-800"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-semibold truncate">{s.name}</div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {s.administrative_region ? `${s.administrative_region} • ` : ""}
                                  {s.region}
                                  {s.sub_region ? ` — ${s.sub_region}` : ""}
                                </div>
                              </div>
                              {s.operation_type && (
                                <Badge variant="outline" className="text-[10px] shrink-0">
                                  {s.operation_type}
                                </Badge>
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* شريط أقرب 5 محطات للتبديل بضغطة واحدة */}
                {nearestCandidates.length > 1 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-slate-500">
                      أقرب المحطات المكتشفة لموقعك (اضغط للتبديل):
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {nearestCandidates.map((cand, idx) => {
                        const active = String(cand.station.id) === String(stationId);
                        return (
                          <button
                            key={String(cand.station.id)}
                            type="button"
                            onClick={() => {
                              setStationId(String(cand.station.id));
                              setNearestDistanceKm(cand.distanceKm);
                            }}
                            className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1 ${
                              active
                                ? "bg-noor-purple text-white border-noor-purple shadow-xs"
                                : "bg-white text-slate-700 border-slate-200 hover:border-purple-300"
                            }`}
                          >
                            <span>{idx + 1}. {cand.station.name}</span>
                            <span className={active ? "text-amber-200" : "text-emerald-600"}>
                              ({cand.distanceKm} كم)
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {isLocatingNearest && (
                  <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-noor-purple text-xs flex items-center gap-2 font-semibold">
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    <span>جاري تحديد موقعك والبحث عن أقرب محطة...</span>
                  </div>
                )}

                {gpsFeedback && (
                  <div
                    className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                      gpsFeedback.type === "error"
                        ? "bg-amber-50 border-amber-200 text-amber-900"
                        : "bg-emerald-50 border-emerald-200 text-emerald-900 font-semibold"
                    }`}
                  >
                    {gpsFeedback.type === "error" ? (
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    )}
                    <span>{gpsFeedback.message}</span>
                  </div>
                )}

                {selectedStation && (
                  <div className="p-3 rounded-xl bg-white border-2 border-purple-300 shadow-xs space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-sm text-noor-purple flex flex-wrap items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-noor-orange shrink-0" />
                        <span>{selectedStation.name}</span>
                        {selectedStation.operation_type && (
                          <Badge variant="outline" className="bg-purple-50 text-noor-purple text-[10px] border-purple-200">
                            {selectedStation.operation_type}
                          </Badge>
                        )}
                        {selectedStation.status && (
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 text-[10px] border-emerald-200">
                            {selectedStation.status}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {nearestDistanceKm !== null && (
                          <Badge className="bg-emerald-600 text-white text-[11px]">
                            على بُعد {nearestDistanceKm} كم
                          </Badge>
                        )}
                        {selectedStation.latitude && selectedStation.longitude && (
                          <a
                            href={`https://www.google.com/maps?q=${selectedStation.latitude},${selectedStation.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
                          >
                            <ExternalLink className="h-3 w-3" />
                            الخريطة
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setIsStationDropdownOpen(true)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-purple-200 text-noor-purple hover:bg-purple-50 text-[11px] font-bold"
                        >
                          <RefreshCw className="h-3 w-3" />
                          تغيير
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                      <div>
                        <div className="text-slate-400">المنطقة الإدارية</div>
                        <strong className="text-slate-800">{selectedStation.administrative_region || "—"}</strong>
                      </div>
                      <div>
                        <div className="text-slate-400">المدينة / المحافظة</div>
                        <strong className="text-slate-800">{selectedStation.region || "—"}</strong>
                      </div>
                      <div>
                        <div className="text-slate-400">الموقع الفرعي</div>
                        <strong className="text-slate-800">{selectedStation.sub_region || "—"}</strong>
                      </div>
                      <div>
                        <div className="text-slate-400">الوقود والإحداثيات</div>
                        <strong className="text-slate-800">
                          {selectedStation.fuel_types || "—"}
                          {selectedStation.latitude
                            ? ` (${Number(selectedStation.latitude).toFixed(4)}, ${Number(
                                selectedStation.longitude
                              ).toFixed(4)})`
                            : ""}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3 border-t border-slate-200/70">
                <div className="space-y-1 min-w-0">
                  <Label className="text-[11px] sm:text-xs font-bold block truncate">نوع الزيارة</Label>
                  <Select value={visitType} onValueChange={(v: any) => setVisitType(v)}>
                    <SelectTrigger className="h-10 sm:h-9 text-xs bg-white rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="periodic" className="text-xs">دورية</SelectItem>
                      <SelectItem value="surprise" className="text-xs">مفاجئة</SelectItem>
                      <SelectItem value="follow_up" className="text-xs">متابعة إغلاق</SelectItem>
                      <SelectItem value="reopen" className="text-xs">إعادة فتح</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1 min-w-0">
                  <Label className="text-[11px] sm:text-xs font-bold block truncate">فئة المحطة</Label>
                  <Select value={stationCategory} onValueChange={setStationCategory}>
                    <SelectTrigger className="h-10 sm:h-9 text-xs bg-white rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATION_CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat} className="text-xs">
                          فئة {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1 min-w-0">
                  <Label className="text-[11px] sm:text-xs font-bold block truncate">تاريخ الزيارة</Label>
                  <EnglishDateInput
                    value={visitDate}
                    onChange={setVisitDate}
                    placeholder="YYYY-MM-DD"
                  />
                </div>

                <div className="space-y-1 min-w-0">
                  <Label className="text-[11px] sm:text-xs font-bold block truncate">انتهاء رخصة بلدي</Label>
                  <EnglishDateInput
                    value={licenses.baladyExpiry || ""}
                    onChange={(v) => setLicenses((p) => ({ ...p, baladyExpiry: v }))}
                    placeholder="YYYY-MM-DD"
                  />
                </div>

                <div className="space-y-1 min-w-0">
                  <Label className="text-[11px] sm:text-xs font-bold block truncate">انتهاء ترخيص الطاقة</Label>
                  <EnglishDateInput
                    value={licenses.energyExpiry || ""}
                    onChange={(v) => setLicenses((p) => ({ ...p, energyExpiry: v }))}
                    placeholder="YYYY-MM-DD"
                  />
                </div>

                <div className="space-y-1 min-w-0">
                  <Label className="text-[11px] sm:text-xs font-bold block truncate">انتهاء الدفاع المدني</Label>
                  <EnglishDateInput
                    value={licenses.civilDefenseExpiry || ""}
                    onChange={(v) => setLicenses((p) => ({ ...p, civilDefenseExpiry: v }))}
                    placeholder="YYYY-MM-DD"
                  />
                </div>
              </div>
            </div>
          )}

          {activeStep === "checklist" && (
            <div className="space-y-3">
              {/* شريط القسم المختار والمطابقة السريعة */}
              <div className="sticky -top-3.5 z-10 bg-white/95 backdrop-blur-xs py-2.5 border-b border-purple-100 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Select value={activeSection} onValueChange={setActiveSection}>
                    <SelectTrigger className="h-10 sm:h-9 text-xs bg-slate-50 font-bold rounded-xl border-purple-200">
                      <SelectValue placeholder="اختر قسم الفحص" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL" className="text-xs font-bold">
                        جميع الأقسام ({FIELD_INSPECTION_ITEMS.length} بنداً)
                      </SelectItem>
                      {sections.map((sec) => {
                        const secTotal = FIELD_INSPECTION_ITEMS.filter((i) => i.section === sec).length;
                        const secAnswered = FIELD_INSPECTION_ITEMS.filter(
                          (i) => i.section === sec && Boolean(answers[i.id]?.result)
                        ).length;
                        return (
                          <SelectItem key={sec} value={sec} className="text-xs">
                            {sec} ({secAnswered}/{secTotal})
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>

                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1 text-xs">
                      <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]">
                        مطابق: {metrics.compliantCount}
                      </Badge>
                      <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 text-[11px]">
                        مخالفات: {metrics.nonCompliantCount}
                      </Badge>
                      {metrics.criticalCount > 0 && (
                        <Badge className="bg-red-600 text-white text-[11px]">
                          جسيمة: {metrics.criticalCount}
                        </Badge>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={markSectionCompliant}
                      className="h-9 text-[11px] font-bold rounded-xl border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 shrink-0"
                    >
                      <CheckCheck className="h-3.5 w-3.5 ml-1" />
                      مطابقة المتبقي
                    </Button>
                  </div>
                </div>
              </div>

              {/* قائمة بنود الفحص */}
              <div className="space-y-2.5">
                {visibleItems.map((item) => {
                  const current = answers[item.id];
                  const isNonCompliant = current?.result === "غير مطابق";

                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-2xl border transition-all ${
                        isNonCompliant
                          ? "border-red-300 bg-red-50/40"
                          : current?.result === "مطابق"
                          ? "border-emerald-200 bg-emerald-50/30"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex flex-col gap-2">
                        <div className="space-y-1 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-mono font-bold text-slate-500">
                              #{item.id}
                            </span>
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                              {item.section}
                            </Badge>
                            <Badge
                              variant="outline"
                              className={`text-[10px] px-1.5 py-0 ${
                                SEVERITY_BADGE[item.severity] || SEVERITY_BADGE["متوسطة"]
                              }`}
                            >
                              {item.severity}
                            </Badge>
                          </div>
                          <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-relaxed">
                            {item.title}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5">
                          {RESULT_OPTIONS.map((opt) => {
                            const active = current?.result === opt;
                            const activeStyle =
                              opt === "مطابق"
                                ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                                : opt === "غير مطابق"
                                ? "bg-red-600 text-white border-red-600 shadow-xs"
                                : opt === "لا ينطبق"
                                ? "bg-slate-600 text-white border-slate-600 shadow-xs"
                                : "bg-amber-500 text-white border-amber-500 shadow-xs";
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setResult(item.id, opt)}
                                className={`min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl sm:rounded-lg text-xs sm:text-[11px] font-bold border transition-all ${
                                  active
                                    ? activeStyle
                                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {isNonCompliant && (
                        <div className="mt-2.5 pt-2.5 border-t border-red-200/70 grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <Input
                            placeholder="الدليل / الملاحظة..."
                            value={current?.note || ""}
                            onChange={(e) => updateAnswerField(item.id, "note", e.target.value)}
                            className="h-9 text-xs bg-white sm:col-span-2 rounded-xl"
                          />
                          <div className="flex items-center gap-2">
                            <label className="flex-1 inline-flex items-center justify-center gap-1 h-9 px-2.5 rounded-xl border border-purple-200 bg-white text-noor-purple text-xs font-bold cursor-pointer hover:bg-purple-50">
                              {uploadingItemId === item.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Camera className="h-3.5 w-3.5" />
                              )}
                              <span>{current?.photoUrl ? "تم إرفاق صورة" : "تصوير المخالفة"}</span>
                              <input
                                type="file"
                                accept="image/*"
                                capture="environment"
                                className="hidden"
                                onChange={(e) => handlePhotoUpload(item.id, e.target.files?.[0])}
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeStep === "sign" && (
            <div className="space-y-4">
              {/* بطاقة ملخص سريع قبل التوقيع */}
              <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200 text-center" lang="en">
                <div>
                  <div className="text-[11px] text-slate-500">نسبة الامتثال</div>
                  <div className="text-lg font-black font-mono text-noor-purple">
                    {toEnglishDigits(metrics.complianceRate)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">بنود مطابقة</div>
                  <div className="text-lg font-black font-mono text-emerald-600">
                    {toEnglishDigits(metrics.compliantCount)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">المخالفات</div>
                  <div className="text-lg font-black font-mono text-red-600">
                    {toEnglishDigits(metrics.nonCompliantCount)}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <SignaturePadInput
                  label="توقيع المفتش الميداني"
                  value={signature}
                  onChange={setSignature}
                />

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">ملاحظات عامة وتوصية المفتش</Label>
                  <textarea
                    rows={3}
                    value={summaryNotes}
                    onChange={(e) => setSummaryNotes(toEnglishDigits(e.target.value))}
                    placeholder="ملخص الزيارة والملاحظات الختامية..."
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-purple-300"
                  />
                </div>
              </div>
            </div>
          )}
          </div>

          <div className="bg-white border-t border-slate-200 px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              {currentStepIdx > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStep(STEP_ORDER[currentStepIdx - 1])}
                  className="h-10 sm:h-9 text-xs rounded-xl"
                >
                  السابق
                </Button>
              )}
              {currentStepIdx < STEP_ORDER.length - 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStep(STEP_ORDER[currentStepIdx + 1])}
                  className="h-10 sm:h-9 text-xs rounded-xl border-purple-200 text-noor-purple bg-purple-50 hover:bg-purple-100 font-bold"
                >
                  التالي
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
                disabled={isSaving}
                className="h-10 sm:h-9 text-xs rounded-xl"
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="h-10 sm:h-9 px-4 text-xs rounded-xl bg-gradient-to-r from-noor-purple to-noor-orange text-white font-bold gap-1.5 shadow-sm"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>جاري الحفظ...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>حفظ المحضر</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default FieldInspectionModal;
