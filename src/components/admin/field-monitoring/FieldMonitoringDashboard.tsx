import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GasStation } from "@/types/station";
import { useToast } from "@/hooks/use-toast";
import { hasPermission } from "@/constants/permissions";
import {
  FieldFindingRecord,
  FieldInspectionRecord,
  InspectorAssignmentRecord,
  InspectorProfile,
  PreContractEvaluationRecord,
  fieldMonitoringService,
} from "@/services/fieldMonitoring";
import { supabase } from "@/integrations/supabase/client";
import FieldInspectionModal from "./FieldInspectionModal";
import PreContractEvaluationModal from "./PreContractEvaluationModal";
import PreContractReviewModal from "./PreContractReviewModal";
import InspectionReportViewer from "./InspectionReportViewer";
import InspectorAssignmentsPanel from "./InspectorAssignmentsPanel";
import { toEnglishDigits } from "./EnglishDateAndNumber";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileSpreadsheet,
  Gavel,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";

interface FieldMonitoringDashboardProps {
  stations: GasStation[];
  userRole: string | null;
  userPermissions: string[];
  userName?: string;
  onStationPromoted?: () => void;
}

const FieldMonitoringDashboard: React.FC<FieldMonitoringDashboardProps> = ({
  stations,
  userRole,
  userPermissions,
  userName = "",
  onStationPromoted,
}) => {
  const { toast } = useToast();
  const [inspections, setInspections] = useState<FieldInspectionRecord[]>([]);
  const [findings, setFindings] = useState<FieldFindingRecord[]>([]);
  const [evaluations, setEvaluations] = useState<PreContractEvaluationRecord[]>([]);
  const [inspectors, setInspectors] = useState<InspectorProfile[]>([]);
  const [assignments, setAssignments] = useState<InspectorAssignmentRecord[]>([]);
  const [myAssignedStationIds, setMyAssignedStationIds] = useState<string[] | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);

  const [isInspectionModalOpen, setIsInspectionModalOpen] = useState(false);
  const [isPreContractModalOpen, setIsPreContractModalOpen] = useState(false);
  const [reviewEvaluation, setReviewEvaluation] = useState<PreContractEvaluationRecord | null>(null);
  const [activeReport, setActiveReport] = useState<
    | { mode: "inspection"; record: FieldInspectionRecord }
    | { mode: "pre-contract"; record: PreContractEvaluationRecord }
    | null
  >(null);
  const [searchQuery, setSearchQuery] = useState("");

  const canConduct =
    userRole === "inspector" ||
    userRole === "owner" ||
    hasPermission(userRole, userPermissions, "conduct_inspection");
  const canApprove =
    userRole !== "inspector" &&
    userRole !== "viewer" &&
    (userRole === "owner" ||
      hasPermission(userRole, userPermissions, "approve_inspection"));
  const isManagementView =
    userRole !== null &&
    userRole !== "inspector" &&
    userRole !== "viewer" &&
    (canApprove || userRole === "admin");
  const canManageAssignments =
    userRole !== "inspector" &&
    userRole !== "viewer" &&
    (canApprove ||
      userRole === "owner" ||
      (userRole === "admin" && hasPermission(userRole, userPermissions, "edit_user")));

  const loadAll = async () => {
    try {
      setIsLoading(true);
      setSchemaMissing(false);
      const [inspData, findData, evalData] = await Promise.all([
        fieldMonitoringService.listInspections(),
        fieldMonitoringService.listFindings(),
        fieldMonitoringService.listPreContractEvaluations(),
      ]);
      setInspections(inspData);
      setFindings(findData);
      setEvaluations(evalData);

      if (canManageAssignments) {
        try {
          const [inspUsers, assignRows] = await Promise.all([
            fieldMonitoringService.listInspectors(),
            fieldMonitoringService.listInspectorAssignments(),
          ]);
          setInspectors(inspUsers);
          setAssignments(assignRows);
        } catch (assignErr) {
          console.warn("Could not load inspector assignments:", assignErr);
        }
      } else {
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user?.id) {
            const myAssigns = await fieldMonitoringService.listInspectorAssignments(user.id);
            setMyAssignedStationIds(myAssigns.map((a) => String(a.station_id)));
          }
        } catch (myErr) {
          console.warn("Could not load current inspector assignments:", myErr);
        }
      }
    } catch (err: any) {
      const msg = String(err?.message || "");
      if (/relation .* does not exist|42P01|schema cache/i.test(msg)) {
        setSchemaMissing(true);
      } else {
        toast({
          title: "تعذر تحميل بيانات الرقابة الميدانية",
          description: msg,
          variant: "destructive",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filteredInspections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return inspections;
    return inspections.filter(
      (i) =>
        (i.station_name || "").toLowerCase().includes(q) ||
        (i.station_region || "").toLowerCase().includes(q) ||
        (i.inspector_name || "").toLowerCase().includes(q)
    );
  }, [inspections, searchQuery]);

  const filteredFindings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return findings;
    return findings.filter(
      (f) =>
        (f.station_name || "").toLowerCase().includes(q) ||
        (f.item_title || "").toLowerCase().includes(q) ||
        (f.severity || "").toLowerCase().includes(q)
    );
  }, [findings, searchQuery]);

  const filteredEvaluations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return evaluations;
    return evaluations.filter(
      (ev) =>
        (ev.candidate_name || "").toLowerCase().includes(q) ||
        (ev.region || "").toLowerCase().includes(q) ||
        (ev.administrative_region || "").toLowerCase().includes(q)
    );
  }, [evaluations, searchQuery]);

  const kpis = useMemo(() => {
    const avgCompliance =
      inspections.length > 0
        ? Math.round(
            (inspections.reduce((acc, i) => acc + Number(i.compliance_rate || 0), 0) /
              inspections.length) *
              10
          ) / 10
        : 0;
    const openFindings = findings.filter((f) => f.closure_status !== "closed").length;
    const criticalOpen = findings.filter(
      (f) => f.closure_status !== "closed" && f.severity === "جسيمة"
    ).length;
    return {
      totalInspections: inspections.length,
      avgCompliance,
      openFindings,
      criticalOpen,
      preContractCount: evaluations.length,
    };
  }, [inspections, findings, evaluations]);

  const handleApproveInspection = async (
    id: string,
    status: FieldInspectionRecord["approval_status"]
  ) => {
    try {
      await fieldMonitoringService.updateInspectionApproval(id, status);
      toast({
        title: status === "approved" ? "تم اعتماد الزيارة" : "تم تحديث حالة الزيارة",
      });
      loadAll();
    } catch (err: any) {
      toast({ title: "خطأ", description: err.message, variant: "destructive" });
    }
  };

  const handleFindingStatus = async (
    id: string,
    status: FieldFindingRecord["closure_status"]
  ) => {
    try {
      await fieldMonitoringService.updateFindingStatus(id, status);
      toast({ title: status === "closed" ? "تم إغلاق المخالفة" : "تم تحديث الحالة" });
      loadAll();
    } catch (err: any) {
      toast({ title: "خطأ", description: err.message, variant: "destructive" });
    }
  };

  const handlePromoteEvaluation = async (evalId: string) => {
    try {
      await fieldMonitoringService.promotePreContractToStation(evalId);
      toast({
        title: "تمت ترقية المحطة بنجاح",
        description: "تمت إضافة المحطة إلى جدول المحطات (تحت الترخيص / امتياز تجاري).",
      });
      loadAll();
      if (onStationPromoted) onStationPromoted();
    } catch (err: any) {
      toast({ title: "تعذرت الترقية", description: err.message, variant: "destructive" });
    }
  };

  const handleExportInspectionsExcel = async () => {
    const XLSX = await import("xlsx");
    const rows = inspections.map((i) => ({
      المحطة: i.station_name || i.station_id,
      المنطقة: i.station_region || "",
      "نوع التشغيل": i.operation_type || "",
      الفئة: i.station_category,
      "تاريخ الزيارة": i.visit_date,
      المفتش: i.inspector_name,
      "نسبة الامتثال %": i.compliance_rate,
      "المخالفات الجسيمة": i.critical_count,
      "إجمالي المخالفات": i.non_compliant_count,
      الحالة: i.approval_status,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "الرقابة الميدانية");
    XLSX.writeFile(wb, `الرقابة_الميدانية_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  if (schemaMissing) {
    return (
      <Card className="border-amber-200 bg-amber-50/60">
        <CardHeader>
          <CardTitle className="text-amber-900 flex items-center gap-2 text-base">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            تفعيل جداول الرقابة الميدانية في قاعدة البيانات
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-amber-800">
          <p>
            تم تجهيز نظام الرقابة الميدانية بالكامل، يتبقى فقط تشغيل ملف الهجرة{" "}
            <code className="bg-white px-2 py-0.5 rounded border text-xs font-mono">
              supabase/migrations/20261223_field_monitoring_system.sql
            </code>{" "}
            في <strong>Supabase SQL Editor</strong>.
          </p>
          <Button variant="outline" size="sm" onClick={loadAll} className="bg-white">
            <RefreshCw className="h-4 w-4 ml-1.5" />
            إعادة الفحص بعد التشغيل
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 rtl">
      {/* شريط العنوان والإجراءات */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 sm:p-5 rounded-2xl border border-purple-100 shadow-xs">
        <div className="space-y-1">
          <h2 className="text-base sm:text-xl font-black text-noor-purple flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-orange-50 border border-orange-100 text-noor-orange shrink-0">
              <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <span>منظومة الرقابة الميدانية وتقييم الامتياز</span>
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 leading-relaxed">
            رقابة شاملة لمحطات التشغيل الذاتي (COCO) والامتياز والشركاء + تقييم المحطات الجديدة
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          {canConduct && (
            <>
              <Button
                size="sm"
                onClick={() => setIsInspectionModalOpen(true)}
                className="col-span-2 sm:col-span-1 h-11 sm:h-9 text-xs bg-gradient-to-r from-noor-purple to-noor-orange text-white font-bold shadow-sm rounded-xl"
              >
                <Plus className="h-4 w-4 ml-1.5 shrink-0" />
                <span>زيارة رقابية جديدة</span>
                <span className="mr-1.5 text-[10px] bg-white/20 px-1.5 py-0.5 rounded-md font-mono">
                  97
                </span>
              </Button>
              <Button
                size="sm"
                onClick={() => setIsPreContractModalOpen(true)}
                variant="outline"
                className="h-10 sm:h-9 text-[11px] sm:text-xs border-purple-200 text-noor-purple hover:bg-purple-50 font-bold rounded-xl"
              >
                <Building2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 ml-1 shrink-0" />
                <span className="truncate">تقييم محطة (76)</span>
              </Button>
            </>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportInspectionsExcel}
            disabled={inspections.length === 0}
            className="h-10 sm:h-9 text-[11px] sm:text-xs rounded-xl border-slate-200"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 sm:h-4 sm:w-4 ml-1 text-emerald-600 shrink-0" />
            <span>تصدير Excel</span>
          </Button>
        </div>
      </div>

      {/* بطاقات المؤشرات */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <Card className="border-purple-100 bg-gradient-to-br from-white to-purple-50/40 rounded-2xl shadow-2xs">
          <CardContent className="p-3 sm:p-4">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">إجمالي الزيارات الرقابية</div>
            <div className="text-xl sm:text-2xl font-black font-mono text-noor-purple mt-1">
              {toEnglishDigits(kpis.totalInspections)}
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-100 bg-gradient-to-br from-white to-emerald-50/40 rounded-2xl shadow-2xs">
          <CardContent className="p-3 sm:p-4">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">متوسط نسبة الامتثال</div>
            <div className="text-xl sm:text-2xl font-black font-mono text-emerald-600 mt-1">
              {toEnglishDigits(kpis.avgCompliance)}%
            </div>
          </CardContent>
        </Card>
        <Card className="border-amber-100 bg-gradient-to-br from-white to-amber-50/40 rounded-2xl shadow-2xs">
          <CardContent className="p-3 sm:p-4">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">مخالفات مفتوحة للمتابعة</div>
            <div className="text-xl sm:text-2xl font-black font-mono text-amber-600 mt-1 flex items-baseline gap-1.5">
              <span>{toEnglishDigits(kpis.openFindings)}</span>
              {kpis.criticalOpen > 0 && (
                <span className="text-[11px] font-bold text-red-600">
                  ({toEnglishDigits(kpis.criticalOpen)} جسيمة)
                </span>
              )}
            </div>
          </CardContent>
        </Card>
        <Card className="border-orange-100 bg-gradient-to-br from-white to-orange-50/40 rounded-2xl shadow-2xs">
          <CardContent className="p-3 sm:p-4">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">تقييمات ما قبل التعاقد</div>
            <div className="text-xl sm:text-2xl font-black font-mono text-noor-orange mt-1">
              {toEnglishDigits(kpis.preContractCount)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* التبويبات الفرعية + البحث السريع */}
      <Tabs defaultValue="inspections" className="space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <TabsList
            className={`bg-white border border-purple-100 p-1 rounded-xl h-auto ${
              canManageAssignments
                ? "flex w-full sm:w-auto overflow-x-auto no-scrollbar justify-start gap-1"
                : "grid grid-cols-3 w-full sm:inline-flex sm:w-auto gap-1"
            }`}
          >
            <TabsTrigger value="inspections" className="text-[11px] sm:text-xs font-bold shrink-0 px-2 sm:px-3 py-2 rounded-lg">
              الزيارات ({toEnglishDigits(inspections.length)})
            </TabsTrigger>
            <TabsTrigger value="findings" className="text-[11px] sm:text-xs font-bold shrink-0 px-2 sm:px-3 py-2 rounded-lg">
              المخالفات ({toEnglishDigits(kpis.openFindings)})
            </TabsTrigger>
            <TabsTrigger value="pre-contract" className="text-[11px] sm:text-xs font-bold shrink-0 px-2 sm:px-3 py-2 rounded-lg">
              الامتياز ({toEnglishDigits(evaluations.length)})
            </TabsTrigger>
            {canManageAssignments && (
              <TabsTrigger value="assignments" className="text-[11px] sm:text-xs font-bold shrink-0 px-2 sm:px-3 py-2 rounded-lg">
                توزيع المراقبين ({toEnglishDigits(inspectors.length)})
              </TabsTrigger>
            )}
          </TabsList>

          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالمحطة، المنطقة، المفتش..."
              className="h-10 sm:h-9 pr-9 text-xs bg-white rounded-xl border-purple-100 shadow-2xs"
            />
          </div>
        </div>

        <TabsContent value="inspections" className="space-y-3">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">جاري التحميل...</div>
          ) : filteredInspections.length === 0 ? (
            <Card className="rounded-2xl border-dashed border-purple-200 bg-white/80">
              <CardContent className="p-6 sm:p-8 text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-purple-50 text-noor-purple flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <p className="text-xs sm:text-sm text-slate-600 font-medium">
                  لا توجد زيارات رقابية مسجلة حالياً مطابقة للبحث.
                </p>
                {canConduct && (
                  <Button
                    size="sm"
                    onClick={() => setIsInspectionModalOpen(true)}
                    className="h-9 px-4 text-xs bg-gradient-to-r from-noor-purple to-noor-orange text-white font-bold rounded-xl"
                  >
                    <Plus className="h-4 w-4 ml-1" />
                    بدء زيارة رقابية جديدة
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            filteredInspections.map((insp) => (
              <Card key={insp.id} className="border-slate-200 overflow-hidden">
                <CardContent className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-sm sm:text-base text-slate-900">
                        {insp.station_name || "محطة"}
                      </span>
                      <Badge variant="outline" className="text-[11px]">
                        فئة {insp.station_category}
                      </Badge>
                      {insp.operation_type && (
                        <Badge variant="outline" className="text-[11px] bg-blue-50 text-blue-700">
                          {insp.operation_type}
                        </Badge>
                      )}
                      <Badge
                        className={`text-[11px] ${
                          insp.approval_status === "approved"
                            ? "bg-emerald-600 text-white"
                            : insp.approval_status === "rejected"
                            ? "bg-red-600 text-white"
                            : "bg-amber-500 text-white"
                        }`}
                      >
                        {insp.approval_status === "approved"
                          ? "معتمد"
                          : insp.approval_status === "rejected"
                          ? "مرفوض"
                          : "بانتظار الاعتماد"}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      <span dir="ltr" lang="en" className="font-mono font-semibold text-slate-700">
                        {toEnglishDigits(insp.visit_date)}
                      </span>{" "}
                      • {insp.inspector_name} • مخالفات:{" "}
                      <strong className="text-red-600 font-mono" lang="en">
                        {toEnglishDigits(insp.non_compliant_count)}
                      </strong>
                    </p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden max-w-[200px]">
                        <div
                          className={`h-full rounded-full ${
                            Number(insp.compliance_rate) >= 85
                              ? "bg-emerald-500"
                              : Number(insp.compliance_rate) >= 60
                              ? "bg-amber-500"
                              : "bg-red-500"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, Number(insp.compliance_rate || 0)))}%` }}
                        />
                      </div>
                      <span className="text-xs font-black text-noor-purple">{insp.compliance_rate}%</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveReport({ mode: "inspection", record: insp })}
                      className="h-10 sm:h-8 text-xs border-purple-200 text-noor-purple hover:bg-purple-50"
                    >
                      <Eye className="h-3.5 w-3.5 ml-1" />
                      التقرير / PDF
                    </Button>
                    {canApprove && insp.approval_status !== "approved" && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => handleApproveInspection(insp.id, "approved")}
                          className="h-10 sm:h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 ml-1" />
                          اعتماد
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleApproveInspection(insp.id, "rejected")}
                          className="h-10 sm:h-8 text-xs text-red-600 border-red-200 hover:bg-red-50"
                        >
                          <XCircle className="h-3.5 w-3.5 ml-1" />
                          رفض
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="findings" className="space-y-3">
          {filteredFindings.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-slate-500">
                لا توجد مخالفات مطابقة حالياً.
              </CardContent>
            </Card>
          ) : (
            filteredFindings.map((f) => (
              <Card key={f.id} className="border-slate-200">
                <CardContent className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className={`text-[11px] ${
                          f.severity === "جسيمة"
                            ? "bg-red-100 text-red-800 border-red-300"
                            : "bg-amber-100 text-amber-800 border-amber-300"
                        }`}
                      >
                        {f.severity}
                      </Badge>
                      <span className="font-bold text-xs text-noor-purple">
                        {f.station_name || "محطة"} — بند #{f.item_number}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {f.closure_status === "closed"
                          ? "مغلقة"
                          : f.closure_status === "in_progress"
                          ? "قيد التصحيح"
                          : "مفتوحة"}
                      </Badge>
                    </div>
                    <p className="text-xs font-semibold text-slate-800">{f.item_title}</p>
                    {f.evidence_note && (
                      <p className="text-[11px] text-slate-500">الملاحظة: {f.evidence_note}</p>
                    )}
                  </div>

                  {canApprove && f.closure_status !== "closed" && (
                    <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                      {f.closure_status === "open" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleFindingStatus(f.id, "in_progress")}
                          className="h-10 sm:h-8 text-xs"
                        >
                          قيد التصحيح
                        </Button>
                      )}
                      <Button
                        size="sm"
                        onClick={() => handleFindingStatus(f.id, "closed")}
                        className="h-10 sm:h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        إغلاق المخالفة
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="pre-contract" className="space-y-3">
          {filteredEvaluations.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-slate-500">
                لا توجد طلبات تقييم قبل التعاقد مطابقة حالياً.
              </CardContent>
            </Card>
          ) : (
            filteredEvaluations.map((ev) => (
              <Card key={ev.id} className="border-slate-200">
                <CardContent className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">{ev.candidate_name}</span>
                      <Badge variant="outline" className="text-[11px]">
                        {ev.administrative_region ? `${ev.administrative_region} • ` : ""}
                        {ev.region}
                      </Badge>
                      {isManagementView && (
                        <Badge
                          className={`text-[11px] ${
                            ev.auto_decision === "eligible"
                              ? "bg-emerald-600 text-white"
                              : ev.auto_decision === "rejected"
                              ? "bg-red-600 text-white"
                              : "bg-amber-500 text-white"
                          }`}
                        >
                          المحطة {ev.station_weighted_score}% | الشركة {ev.operator_score}%
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {isManagementView && (
                        <>موانع التعاقد: {ev.blockers_count} • الشروط: {ev.conditions_count} • </>
                      )}
                      المضخات: {ev.equipment_json?.pumps?.length || 0} • الخزانات:{" "}
                      {ev.equipment_json?.tanks?.length || 0}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveReport({ mode: "pre-contract", record: ev })}
                      className="h-9 sm:h-8 text-xs border-purple-200 text-noor-purple hover:bg-purple-50"
                    >
                      <Eye className="h-3.5 w-3.5 ml-1" />
                      التقرير / PDF
                    </Button>
                    {canApprove && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setReviewEvaluation(ev)}
                        className="h-9 sm:h-8 text-xs border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100 font-bold gap-1"
                      >
                        <Gavel className="h-3.5 w-3.5" />
                        مراجعة واستكمال القرار
                      </Button>
                    )}
                    {canApprove && !ev.promoted_station_id && ev.auto_decision !== "rejected" && (
                      <Button
                        size="sm"
                        onClick={() => handlePromoteEvaluation(ev.id)}
                        className="h-9 sm:h-8 text-xs bg-gradient-to-r from-noor-purple to-noor-orange text-white font-bold gap-1.5"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        اعتماد وترقية لجدول المحطات
                      </Button>
                    )}
                    {ev.promoted_station_id && (
                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">
                        تمت الترقية لجدول المحطات
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {canManageAssignments && (
          <TabsContent value="assignments" className="space-y-3">
            <InspectorAssignmentsPanel
              stations={stations}
              inspectors={inspectors}
              assignments={assignments}
              onUpdated={loadAll}
            />
          </TabsContent>
        )}
      </Tabs>

      {/* النوافذ التفاعلية */}
      <FieldInspectionModal
        isOpen={isInspectionModalOpen}
        onClose={() => setIsInspectionModalOpen(false)}
        stations={stations}
        assignedStationIds={myAssignedStationIds}
        isScopedInspector={!isManagementView}
        inspectorName={userName}
        onSubmitted={loadAll}
      />

      <PreContractEvaluationModal
        isOpen={isPreContractModalOpen}
        onClose={() => setIsPreContractModalOpen(false)}
        evaluatorName={userName}
        showManagementDetails={isManagementView}
        onSubmitted={loadAll}
      />

      <PreContractReviewModal
        evaluation={reviewEvaluation}
        onClose={() => setReviewEvaluation(null)}
        onSaved={loadAll}
      />

      <InspectionReportViewer
        report={activeReport}
        showManagementDetails={isManagementView}
        onClose={() => setActiveReport(null)}
      />
    </div>
  );
};

export default FieldMonitoringDashboard;
