import React, { useMemo, useState } from "react";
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
import { useToast } from "@/hooks/use-toast";
import {
  InspectionResultValue,
  OPERATOR_CRITERIA,
  PRE_CONTRACT_ITEMS,
  STATION_CATEGORIES,
  calculatePreContractMetrics,
} from "@/constants/fieldMonitoringTemplates";
import {
  SAUDI_ADMINISTRATIVE_REGIONS,
  detectAdminRegionByCoords,
  getCitiesForAdminRegion,
} from "@/constants/saudiHierarchy";
import {
  PumpInventoryItem,
  TankInventoryItem,
  fieldMonitoringService,
} from "@/services/fieldMonitoring";
import { supabase } from "@/integrations/supabase/client";
import SignaturePadInput from "./SignaturePadInput";
import SitePlanEditor, { SitePlanData } from "./SitePlanEditor";
import SmartLocationPicker from "@/components/admin/SmartLocationPicker";
import { EnglishNumberInput, toEnglishDigits } from "./EnglishDateAndNumber";
import {
  AlertTriangle,
  Building,
  CheckCircle2,
  Fuel,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";

interface PreContractEvaluationModalProps {
  isOpen: boolean;
  onClose: () => void;
  evaluatorName: string;
  showManagementDetails?: boolean;
  onSubmitted: () => void;
}

const CANOPY_LOCATION_OPTIONS = [
  "المظلة الرئيسية",
  "مظلة الديزل / الشاحنات",
  "المظلة الفرعية / الثانية",
  "جزيرة مستقلة",
];

const PUMP_PRODUCT_OPTIONS = [
  "91 / 95",
  "91 / 95 / ديزل",
  "بنزين 91",
  "بنزين 95",
  "بنزين 98",
  "ديزل",
  "91 / ديزل",
  "95 / ديزل",
  "91 / 95 / 98",
];

const TANK_PRODUCT_OPTIONS = [
  "بنزين 91",
  "بنزين 95",
  "بنزين 98",
  "ديزل",
  "كيروسين",
];

const IMPACT_BADGE: Record<string, string> = {
  "مانع تعاقد": "bg-red-100 text-red-800 border-red-300",
  "شرط قبل التوقيع": "bg-orange-100 text-orange-800 border-orange-300",
  "قابل للمعالجة": "bg-blue-100 text-blue-800 border-blue-200",
};

const PreContractEvaluationModal: React.FC<PreContractEvaluationModalProps> = ({
  isOpen,
  onClose,
  evaluatorName,
  showManagementDetails = false,
  onSubmitted,
}) => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"info" | "equipment" | "site-plan" | "checklist" | "operator">("info");
  const [candidateName, setCandidateName] = useState("");
  const [adminRegion, setAdminRegion] = useState("");
  const [region, setRegion] = useState("");
  const [subRegion, setSubRegion] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [stationCategory, setStationCategory] = useState("ب");
  const [operatorName, setOperatorName] = useState("");
  const [operatorCr, setOperatorCr] = useState("");
  const [rehabCost, setRehabCost] = useState("");
  const [rehabDays, setRehabDays] = useState("");
  const [finalRecommendation, setFinalRecommendation] = useState("");
  const [signature, setSignature] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [siteRepName, setSiteRepName] = useState("");
  const [sitePlan, setSitePlan] = useState<SitePlanData>({ placements: [] });

  const [pumps, setPumps] = useState<PumpInventoryItem[]>([
    {
      pumpNumber: 1,
      canopyLocation: "المظلة الرئيسية",
      products: "91 / 95",
      nozzlesCount: 4,
      brandModel: "",
      installYear: "",
      status: "تعمل",
    },
  ]);
  const [tanks, setTanks] = useState<TankInventoryItem[]>([
    {
      tankNumber: 1,
      product: "بنزين 91",
      capacityLiters: 50000,
      tankType: "تحت الأرض",
      status: "سليم",
    },
  ]);

  const [answers, setAnswers] = useState<
    Record<number, { result: InspectionResultValue; note?: string }>
  >({});
  const [operatorScores, setOperatorScores] = useState<Record<string, number>>({});

  const metrics = useMemo(
    () => calculatePreContractMetrics(answers, operatorScores),
    [answers, operatorScores]
  );

  const equipmentTotals = useMemo(() => {
    const totalPumps = pumps.length;
    const workingPumps = pumps.filter((p) => p.status === "تعمل").length;
    const brokenPumps = pumps.filter((p) => p.status === "معطلة").length;
    const totalNozzles = pumps.reduce((acc, p) => acc + (Number(p.nozzlesCount) || 0), 0);

    const totalTanks = tanks.length;
    const totalCapacityLiters = tanks.reduce((acc, t) => acc + (Number(t.capacityLiters) || 0), 0);
    const capacityByProduct: Record<string, number> = {};
    for (const t of tanks) {
      const key = (t.product || "أخرى").trim() || "أخرى";
      capacityByProduct[key] = (capacityByProduct[key] || 0) + (Number(t.capacityLiters) || 0);
    }

    return {
      totalPumps,
      workingPumps,
      brokenPumps,
      totalNozzles,
      totalTanks,
      totalCapacityLiters,
      capacityByProduct,
    };
  }, [pumps, tanks]);

  const availableCities = useMemo(
    () => getCitiesForAdminRegion(adminRegion || null),
    [adminRegion]
  );

  const handleCoordsBlur = () => {
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      const detected = detectAdminRegionByCoords(lat, lng);
      if (detected) setAdminRegion(detected);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateName.trim() || !region.trim()) {
      toast({
        title: "أكمل البيانات الأساسية",
        description: "اسم المحطة المرشحة والمدينة مطلوبان.",
        variant: "destructive",
      });
      setActiveTab("info");
      return;
    }

    try {
      setIsSaving(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      await fieldMonitoringService.createPreContractEvaluation({
        candidate_name: candidateName.trim(),
        administrative_region: adminRegion || undefined,
        region: region.trim(),
        sub_region: subRegion.trim() || undefined,
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
        station_category: stationCategory,
        operator_name: operatorName.trim() || undefined,
        operator_cr: operatorCr.trim() || undefined,
        evaluator_id: user?.id || null,
        evaluator_name: evaluatorName || user?.email || "مقيّم ميداني",
        visit_date: new Date().toISOString().slice(0, 10),
        station_weighted_score: metrics.stationWeightedScore,
        operator_score: metrics.operatorScore,
        blockers_count: metrics.blockersCount,
        conditions_count: metrics.conditionsCount,
        rehab_count: metrics.rehabCount,
        auto_decision: metrics.autoDecision,
        final_recommendation: finalRecommendation || metrics.decisionLabel,
        estimated_rehab_cost: rehabCost ? parseFloat(rehabCost) : null,
        estimated_rehab_days: rehabDays ? parseInt(rehabDays, 10) : null,
        equipment_json: {
          pumps,
          tanks,
          sitePlan,
          ...(siteRepName.trim() ? { siteRepName: siteRepName.trim() } : {}),
        },
        operator_eval_json: operatorScores,
        answers_json: answers,
        evaluator_signature: signature,
      });

      toast({
        title: "تم حفظ تقييم ما قبل التعاقد",
        description: `${metrics.decisionLabel} (المحطة ${metrics.stationWeightedScore}% | المشغل ${metrics.operatorScore}%)`,
      });
      onSubmitted();
      onClose();
    } catch (err: any) {
      toast({
        title: "خطأ أثناء حفظ التقييم",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const TAB_ORDER: Array<"info" | "equipment" | "site-plan" | "checklist" | "operator"> = [
    "info",
    "equipment",
    "site-plan",
    "checklist",
    "operator",
  ];
  const currentTabIdx = TAB_ORDER.indexOf(activeTab);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="rtl w-screen h-[100dvh] max-w-none rounded-none sm:max-w-4xl sm:w-[96vw] sm:h-auto sm:max-h-[92vh] sm:rounded-2xl p-0 gap-0 overflow-hidden bg-white flex flex-col [&>button:last-child]:hidden">
        <DialogHeader className="bg-gradient-to-r from-noor-purple via-purple-700 to-noor-orange px-4 sm:px-5 py-3 sm:py-4 text-white text-right shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-white/15 shrink-0">
                <Building className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-sm sm:text-lg font-bold text-white leading-snug">
                  تقييم محطة قبل التعاقد (76 بنداً)
                </DialogTitle>
                <DialogDescription className="text-[11px] sm:text-xs text-white/85 leading-relaxed">
                  {showManagementDetails
                    ? "تجاوز 50% للمحطة وللشركة المشغّلة مع حسم موانع التعاقد"
                    : "إدخال بيانات التقييم الميداني للمحطة المرشحة"}
                </DialogDescription>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {showManagementDetails && (
                <div className="hidden sm:flex items-center gap-1.5">
                  <Badge className="bg-white/20 text-white border-white/30 text-xs">
                    المحطة: {metrics.stationWeightedScore}%
                  </Badge>
                  <Badge className="bg-white text-noor-purple font-bold text-xs">
                    الشركة: {metrics.operatorScore}%
                  </Badge>
                </div>
              )}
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

          {showManagementDetails && (
            <div className="flex sm:hidden items-center gap-2 pt-0.5">
              <Badge className="bg-white/20 text-white border-white/30 text-[11px] px-2.5 py-0.5">
                المحطة: {metrics.stationWeightedScore}%
              </Badge>
              <Badge className="bg-white text-noor-purple font-bold text-[11px] px-2.5 py-0.5">
                الشركة: {metrics.operatorScore}%
              </Badge>
            </div>
          )}
        </DialogHeader>

        {/* شريط الخطوات المدمج والمتجاوب بالكامل على الجوال بدون قص */}
        <div className="px-2.5 sm:px-4 py-2 border-b border-slate-200/80 bg-slate-50/90 shrink-0">
          <div className="grid grid-cols-5 sm:flex gap-1 sm:gap-1.5">
            {[
              { id: "info", shortLabel: "1. البيانات", fullLabel: "1. بيانات المحطة" },
              {
                id: "equipment",
                shortLabel: "2. المعدات",
                fullLabel: `2. المضخات والخزانات (${pumps.length}/${tanks.length})`,
              },
              {
                id: "site-plan",
                shortLabel: "3. المخطط",
                fullLabel: `3. مخطط الموقع (${sitePlan.placements.length})`,
              },
              {
                id: "checklist",
                shortLabel: `4. البنود`,
                fullLabel: `4. بنود التحقق (${metrics.answeredCount}/${PRE_CONTRACT_ITEMS.length})`,
              },
              {
                id: "operator",
                shortLabel: showManagementDetails ? "5. القرار" : "5. الإرسال",
                fullLabel: showManagementDetails
                  ? "5. الشركة المشغّلة والقرار"
                  : "5. التوقيع والإرسال",
              },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-1.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all text-center truncate ${
                    active
                      ? "bg-noor-purple text-white shadow-xs"
                      : "bg-white text-slate-600 border border-slate-200/80 hover:text-slate-900"
                  }`}
                >
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.fullLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
          <div className="flex-1 p-3.5 sm:p-5 space-y-4">
          {activeTab === "info" && (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <div className="space-y-1 col-span-2">
                <Label className="text-[11px] sm:text-xs font-bold text-slate-800">اسم المحطة المرشحة *</Label>
                <Input
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  placeholder="مثال: محطة النخيل - طريق الملك فهد"
                  className="h-10 sm:h-9 text-xs rounded-xl bg-slate-50/40 focus:bg-white"
                  required
                />
              </div>

              <div className="space-y-1 min-w-0">
                <Label className="text-[11px] sm:text-xs font-bold text-slate-800 block truncate">
                  المنطقة الإدارية
                </Label>
                <Select value={adminRegion} onValueChange={setAdminRegion}>
                  <SelectTrigger className="h-10 sm:h-9 text-xs rounded-xl bg-slate-50/40">
                    <SelectValue placeholder="اختر المنطقة" />
                  </SelectTrigger>
                  <SelectContent>
                    {SAUDI_ADMINISTRATIVE_REGIONS.map((r) => (
                      <SelectItem key={r.id} value={r.nameAr} className="text-xs">
                        {r.nameAr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1 min-w-0">
                <Label className="text-[11px] sm:text-xs font-bold text-slate-800 block truncate">
                  المدينة / المحافظة *
                </Label>
                <Select value={region} onValueChange={setRegion}>
                  <SelectTrigger className="h-10 sm:h-9 text-xs rounded-xl bg-slate-50/40">
                    <SelectValue placeholder="اختر المدينة" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCities.map((c) => (
                      <SelectItem key={c.nameEn} value={c.nameAr} className="text-xs">
                        {c.nameAr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1 min-w-0">
                <Label className="text-[11px] sm:text-xs font-bold text-slate-800 block truncate">
                  الحي / المنطقة التابعة
                </Label>
                <Input
                  value={subRegion}
                  onChange={(e) => setSubRegion(e.target.value)}
                  placeholder="مثال: المنسك"
                  className="h-10 sm:h-9 text-xs rounded-xl bg-slate-50/40 focus:bg-white"
                />
              </div>

              <div className="space-y-1 min-w-0">
                <Label className="text-[11px] sm:text-xs font-bold text-slate-800 block truncate">
                  فئة المحطة
                </Label>
                <Select value={stationCategory} onValueChange={setStationCategory}>
                  <SelectTrigger className="h-10 sm:h-9 text-xs rounded-xl bg-slate-50/40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATION_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c} className="text-xs">
                        فئة {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2">
                <SmartLocationPicker
                  latitude={latitude ? parseFloat(latitude) : undefined}
                  longitude={longitude ? parseFloat(longitude) : undefined}
                  onCoordinatesChange={(lat, lng) => {
                    setLatitude(String(lat));
                    setLongitude(String(lng));
                    const detected = detectAdminRegionByCoords(lat, lng);
                    if (detected) {
                      setAdminRegion(detected);
                    }
                  }}
                />
              </div>

              <div className="space-y-1 min-w-0">
                <Label className="text-[11px] sm:text-xs font-bold text-slate-800 block truncate">
                  خط العرض (Lat)
                </Label>
                <EnglishNumberInput
                  allowDecimal
                  value={latitude}
                  onChange={setLatitude}
                  onBlur={handleCoordsBlur}
                  placeholder="24.7136"
                  className="h-10 sm:h-9 text-xs rounded-xl bg-slate-50/40 focus:bg-white"
                />
              </div>

              <div className="space-y-1 min-w-0">
                <Label className="text-[11px] sm:text-xs font-bold text-slate-800 block truncate">
                  خط الطول (Lng)
                </Label>
                <EnglishNumberInput
                  allowDecimal
                  value={longitude}
                  onChange={setLongitude}
                  onBlur={handleCoordsBlur}
                  placeholder="46.6753"
                  className="h-10 sm:h-9 text-xs rounded-xl bg-slate-50/40 focus:bg-white"
                />
              </div>

              <div className="space-y-1 min-w-0">
                <Label className="text-[11px] sm:text-xs font-bold text-slate-800 block truncate">
                  الشركة / المالك المتقدم
                </Label>
                <Input
                  value={operatorName}
                  onChange={(e) => setOperatorName(toEnglishDigits(e.target.value))}
                  placeholder="اسم الشركة أو المالك"
                  className="h-10 sm:h-9 text-xs rounded-xl bg-slate-50/40 focus:bg-white"
                />
              </div>

              <div className="space-y-1 min-w-0">
                <Label className="text-[11px] sm:text-xs font-bold text-slate-800 block truncate">
                  السجل التجاري
                </Label>
                <EnglishNumberInput
                  value={operatorCr}
                  onChange={setOperatorCr}
                  placeholder="1010XXXXXX"
                  className="h-10 sm:h-9 text-xs rounded-xl bg-slate-50/40 focus:bg-white"
                />
              </div>
            </div>
          )}

          {activeTab === "equipment" && (
            <div className="space-y-5">
              {/* بطاقة الملخص اللحظي لإجمالي المضخات والخزانات والسعة باللتر */}
              <div className="rounded-2xl border border-purple-200 bg-gradient-to-br from-purple-50/80 via-white to-orange-50/50 p-3 sm:p-3.5 space-y-2.5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="bg-white rounded-xl p-2 border border-purple-100">
                    <div className="text-[10px] text-slate-500 font-semibold">إجمالي المضخات</div>
                    <div className="text-base font-black font-mono text-noor-purple" lang="en">
                      {toEnglishDigits(equipmentTotals.totalPumps)}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500" lang="en">
                      <span className="text-emerald-600 font-bold">
                        {toEnglishDigits(equipmentTotals.workingPumps)} تعمل
                      </span>
                      {" / "}
                      <span className="text-rose-600 font-bold">
                        {toEnglishDigits(equipmentTotals.brokenPumps)} معطلة
                      </span>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-2 border border-purple-100">
                    <div className="text-[10px] text-slate-500 font-semibold">إجمالي المسدسات</div>
                    <div className="text-base font-black font-mono text-noor-orange" lang="en">
                      {toEnglishDigits(equipmentTotals.totalNozzles)}
                    </div>
                    <div className="text-[10px] text-slate-400">مسدس تعبئة</div>
                  </div>

                  <div className="bg-white rounded-xl p-2 border border-purple-100">
                    <div className="text-[10px] text-slate-500 font-semibold">إجمالي الخزانات</div>
                    <div className="text-base font-black font-mono text-noor-purple" lang="en">
                      {toEnglishDigits(equipmentTotals.totalTanks)}
                    </div>
                    <div className="text-[10px] text-slate-400">خزان وقود</div>
                  </div>

                  <div className="bg-white rounded-xl p-2 border border-purple-100">
                    <div className="text-[10px] text-slate-500 font-semibold">السعة الإجمالية (لتر)</div>
                    <div className="text-base font-black font-mono text-emerald-700" lang="en" dir="ltr">
                      {equipmentTotals.totalCapacityLiters.toLocaleString("en-US")}
                    </div>
                    <div className="text-[10px] text-slate-400">Liters Total</div>
                  </div>
                </div>

                {Object.keys(equipmentTotals.capacityByProduct).length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-purple-100/80">
                    <span className="text-[10px] font-bold text-slate-500 ml-1">السعة حسب المنتج:</span>
                    {Object.entries(equipmentTotals.capacityByProduct).map(([prod, liters]) => (
                      <Badge
                        key={prod}
                        variant="outline"
                        className="bg-white text-[11px] border-purple-200 text-slate-700 font-mono"
                        lang="en"
                      >
                        {prod}:{" "}
                        <strong className="text-noor-purple mr-1" dir="ltr">
                          {liters.toLocaleString("en-US")} L
                        </strong>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* المضخات */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-noor-purple flex items-center gap-1.5">
                    <Fuel className="h-4 w-4 text-noor-orange" />
                    حصر المضخات الفعلي ({pumps.length})
                  </h4>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setPumps((prev) => [
                        ...prev,
                        {
                          pumpNumber: prev.length + 1,
                          canopyLocation: "المظلة الرئيسية",
                          products: "91 / 95",
                          nozzlesCount: 4,
                          brandModel: "",
                          installYear: "",
                          status: "تعمل",
                        },
                      ])
                    }
                    className="h-7 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5 ml-1" />
                    إضافة مضخة
                  </Button>
                </div>
                {pumps.map((p, idx) => (
                  <div key={idx} className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-noor-purple">مضخة #{idx + 1}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setPumps((prev) => prev.filter((_, i) => i !== idx))}
                        className="h-7 w-7 text-red-500 hover:bg-red-50 rounded-lg"
                        aria-label="حذف المضخة"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      <div className="space-y-1 min-w-0">
                        <Label className="text-[10px] font-bold text-slate-600 block truncate">المظلة / الموقع</Label>
                        <Select
                          value={p.canopyLocation}
                          onValueChange={(v) =>
                            setPumps((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, canopyLocation: v } : x))
                            )
                          }
                        >
                          <SelectTrigger className="h-9 text-xs bg-white rounded-xl">
                            <SelectValue placeholder="اختر المظلة" />
                          </SelectTrigger>
                          <SelectContent>
                            {CANOPY_LOCATION_OPTIONS.map((opt) => (
                              <SelectItem key={opt} value={opt} className="text-xs">
                                {opt}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1 min-w-0">
                        <Label className="text-[10px] font-bold text-slate-600 block truncate">منتجات الوقود</Label>
                        <Select
                          value={p.products}
                          onValueChange={(v) =>
                            setPumps((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, products: v } : x))
                            )
                          }
                        >
                          <SelectTrigger className="h-9 text-xs bg-white rounded-xl">
                            <SelectValue placeholder="اختر المنتجات" />
                          </SelectTrigger>
                          <SelectContent>
                            {PUMP_PRODUCT_OPTIONS.map((opt) => (
                              <SelectItem key={opt} value={opt} className="text-xs">
                                {opt}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1 min-w-0">
                        <Label className="text-[10px] font-bold text-slate-600 block truncate">عدد المسدسات</Label>
                        <EnglishNumberInput
                          value={p.nozzlesCount}
                          onChange={(val) =>
                            setPumps((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, nozzlesCount: Number(val || 0) } : x))
                            )
                          }
                          placeholder="4"
                          className="h-9 text-xs bg-white rounded-xl"
                        />
                      </div>

                      <div className="space-y-1 min-w-0">
                        <Label className="text-[10px] font-bold text-slate-600 block truncate">الماركة / الموديل</Label>
                        <Input
                          value={p.brandModel}
                          onChange={(e) =>
                            setPumps((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, brandModel: e.target.value } : x))
                            )
                          }
                          placeholder="مثال: Gilbarco / Wayne"
                          className="h-9 text-xs bg-white rounded-xl"
                        />
                      </div>

                      <div className="space-y-1 min-w-0 col-span-2 sm:col-span-1">
                        <Label className="text-[10px] font-bold text-slate-600 block truncate">حالة المضخة</Label>
                        <Select
                          value={p.status}
                          onValueChange={(v: any) =>
                            setPumps((prev) => prev.map((x, i) => (i === idx ? { ...x, status: v } : x)))
                          }
                        >
                          <SelectTrigger className="h-9 text-xs bg-white rounded-xl">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="تعمل" className="text-xs">تعمل</SelectItem>
                            <SelectItem value="معطلة" className="text-xs">معطلة</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* الخزانات */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-noor-purple">حصر الخزانات الفعلي ({tanks.length})</h4>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setTanks((prev) => [
                        ...prev,
                        {
                          tankNumber: prev.length + 1,
                          product: "ديزل",
                          capacityLiters: 50000,
                          tankType: "تحت الأرض",
                          status: "سليم",
                        },
                      ])
                    }
                    className="h-8 text-xs rounded-xl"
                  >
                    <Plus className="h-3.5 w-3.5 ml-1" />
                    إضافة خزان
                  </Button>
                </div>
                {tanks.map((tk, idx) => (
                  <div key={idx} className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-noor-purple">خزان #{idx + 1}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setTanks((prev) => prev.filter((_, i) => i !== idx))}
                        className="h-7 w-7 text-red-500 hover:bg-red-50 rounded-lg"
                        aria-label="حذف الخزان"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="space-y-1 min-w-0">
                        <Label className="text-[10px] font-bold text-slate-600 block truncate">نوع الوقود</Label>
                        <Select
                          value={tk.product}
                          onValueChange={(v) =>
                            setTanks((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, product: v } : x))
                            )
                          }
                        >
                          <SelectTrigger className="h-9 text-xs bg-white rounded-xl">
                            <SelectValue placeholder="اختر الوقود" />
                          </SelectTrigger>
                          <SelectContent>
                            {TANK_PRODUCT_OPTIONS.map((opt) => (
                              <SelectItem key={opt} value={opt} className="text-xs">
                                {opt}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1 min-w-0">
                        <Label className="text-[10px] font-bold text-slate-600 block truncate">السعة (لتر)</Label>
                        <EnglishNumberInput
                          value={tk.capacityLiters}
                          onChange={(val) =>
                            setTanks((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, capacityLiters: Number(val || 0) } : x))
                            )
                          }
                          placeholder="50000"
                          className="h-9 text-xs bg-white rounded-xl"
                        />
                      </div>

                      <div className="space-y-1 min-w-0">
                        <Label className="text-[10px] font-bold text-slate-600 block truncate">نوع التركيب</Label>
                        <Select
                          value={tk.tankType}
                          onValueChange={(v: any) =>
                            setTanks((prev) => prev.map((x, i) => (i === idx ? { ...x, tankType: v } : x)))
                          }
                        >
                          <SelectTrigger className="h-9 text-xs bg-white rounded-xl">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="تحت الأرض" className="text-xs">تحت الأرض</SelectItem>
                            <SelectItem value="فوق الأرض" className="text-xs">فوق الأرض</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1 min-w-0">
                        <Label className="text-[10px] font-bold text-slate-600 block truncate">حالة الخزان</Label>
                        <Select
                          value={tk.status}
                          onValueChange={(v: any) =>
                            setTanks((prev) => prev.map((x, i) => (i === idx ? { ...x, status: v } : x)))
                          }
                        >
                          <SelectTrigger className="h-9 text-xs bg-white rounded-xl">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="سليم" className="text-xs">سليم</SelectItem>
                            <SelectItem value="يحتاج صيانة" className="text-xs">يحتاج صيانة</SelectItem>
                            <SelectItem value="معطل" className="text-xs">معطل</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "site-plan" && (
            <SitePlanEditor value={sitePlan} onChange={setSitePlan} />
          )}

          {activeTab === "checklist" && (
            <div className="space-y-2.5">
              {PRE_CONTRACT_ITEMS.map((item) => {
                const cur = answers[item.id];
                return (
                  <div key={item.id} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5">
                    <div className="flex flex-col gap-2.5">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-mono font-bold text-slate-500">#{item.id}</span>
                          <Badge variant="outline" className="text-[10px]">{item.section}</Badge>
                          {showManagementDetails && (
                            <Badge
                              variant="outline"
                              className={`text-[10px] ${IMPACT_BADGE[item.impact] || ""}`}
                            >
                              {item.impact} ({item.weightPct}%)
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-relaxed">{item.title}</p>
                      </div>
                      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5">
                        {(["مطابق", "غير مطابق", "لا ينطبق", "لم يتم التحقق"] as InspectionResultValue[]).map(
                          (opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [item.id]: { ...prev[item.id], result: opt },
                                }))
                              }
                              className={`min-h-[40px] sm:min-h-0 px-3 py-2 sm:py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] font-bold border ${
                                cur?.result === opt
                                  ? opt === "مطابق"
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : opt === "غير مطابق"
                                    ? "bg-red-600 text-white border-red-600"
                                    : "bg-slate-600 text-white border-slate-600"
                                  : "bg-white text-slate-700 border-slate-200"
                              }`}
                            >
                              {opt}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === "operator" && (
            <div className="space-y-4">
              {showManagementDetails ? (
                <>
                  <div className="space-y-2">
                    <h4 className="text-sm font-bold text-noor-purple">
                      تقييم تأهيل الشركة المشغّلة (درجة من 5 لكل معيار)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {OPERATOR_CRITERIA.map((crit) => (
                        <div
                          key={crit.id}
                          className="flex items-center justify-between p-2.5 rounded-xl border bg-slate-50/70"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-800">{crit.label}</p>
                            <span className="text-[11px] text-slate-500 font-mono" lang="en">
                              الوزن: {toEnglishDigits(crit.weightPct)}%
                            </span>
                          </div>
                          <Select
                            value={operatorScores[crit.id]?.toString() ?? ""}
                            onValueChange={(v) =>
                              setOperatorScores((prev) => ({ ...prev, [crit.id]: Number(v) }))
                            }
                          >
                            <SelectTrigger className="w-20 h-8 text-xs bg-white font-bold font-mono" lang="en">
                              <SelectValue placeholder="0-5" />
                            </SelectTrigger>
                            <SelectContent>
                              {[0, 1, 2, 3, 4, 5].map((n) => (
                                <SelectItem key={n} value={String(n)} className="text-xs font-mono">
                                  {n} / 5
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* القرار التلقائي الموحّد (للإدارة فقط) */}
                  <div
                    className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                      metrics.autoDecision === "rejected"
                        ? "bg-red-50 border-red-200 text-red-900"
                        : metrics.autoDecision === "eligible"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : "bg-amber-50 border-amber-200 text-amber-900"
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4" />
                        القرار التلقائي الموحّد: {metrics.decisionLabel}
                      </div>
                      <p className="text-[11px] font-mono" lang="en">
                        موانع التعاقد: {toEnglishDigits(metrics.blockersCount)} | شروط قبل التوقيع:{" "}
                        {toEnglishDigits(metrics.conditionsCount)} | قابل للمعالجة:{" "}
                        {toEnglishDigits(metrics.rehabCount)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                    <div className="space-y-1 min-w-0">
                      <Label className="text-[11px] sm:text-xs font-bold block truncate">
                        تكلفة التأهيل التقديرية (ريال)
                      </Label>
                      <EnglishNumberInput
                        value={rehabCost}
                        onChange={setRehabCost}
                        placeholder="0"
                        className="h-10 sm:h-9 text-xs rounded-xl"
                      />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <Label className="text-[11px] sm:text-xs font-bold block truncate">
                        مدة التأهيل التقديرية (أيام)
                      </Label>
                      <EnglishNumberInput
                        value={rehabDays}
                        onChange={setRehabDays}
                        placeholder="0"
                        className="h-10 sm:h-9 text-xs rounded-xl"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-purple-50/80 border border-purple-200 text-xs text-noor-purple font-semibold">
                    بعد التوقيع والإرسال، سيُرفع المحضر للإدارة لاستكمال تقييم الشركة المشغّلة وإصدار القرار النهائي.
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-800">
                      اسم ممثل المحطة / المرافق الميداني
                    </Label>
                    <Input
                      value={siteRepName}
                      onChange={(e) => setSiteRepName(toEnglishDigits(e.target.value))}
                      placeholder="اسم ممثل المحطة الحاضر أثناء المعاينة"
                      className="h-10 sm:h-9 text-xs rounded-xl"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <SignaturePadInput
                  label={showManagementDetails ? "توقيع المقيّم" : "توقيع المفتش الميداني"}
                  value={signature}
                  onChange={setSignature}
                />
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">
                    {showManagementDetails ? "التوصية النهائية والملاحظات" : "ملاحظات المفتش الميداني"}
                  </Label>
                  <textarea
                    rows={3}
                    value={finalRecommendation}
                    onChange={(e) => setFinalRecommendation(toEnglishDigits(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs"
                    placeholder={
                      showManagementDetails
                        ? "التوصية والشروط الملزمة قبل التوقيع..."
                        : "الملاحظات الميدانية حول الموقع والمرافق..."
                    }
                  />
                </div>
              </div>
            </div>
          )}

          </div>

          <div className="sticky bottom-0 z-20 bg-white/95 backdrop-blur-xs border-t border-slate-200 px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              {currentTabIdx > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab(TAB_ORDER[currentTabIdx - 1])}
                  className="h-10 sm:h-9 text-xs rounded-xl"
                >
                  السابق
                </Button>
              )}
              {currentTabIdx < TAB_ORDER.length - 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab(TAB_ORDER[currentTabIdx + 1])}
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
                    <span>{showManagementDetails ? "حفظ التقييم" : "إرسال للمراجعة الإدارية"}</span>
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

export default PreContractEvaluationModal;
