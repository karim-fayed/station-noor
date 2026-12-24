import React, { useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FIELD_INSPECTION_ITEMS,
  OPERATOR_CRITERIA,
  PRE_CONTRACT_ITEMS,
} from "@/constants/fieldMonitoringTemplates";
import {
  FieldInspectionRecord,
  PreContractEvaluationRecord,
} from "@/services/fieldMonitoring";
import SitePlanEditor, { SitePlanData } from "./SitePlanEditor";
import { toEnglishDigits } from "./EnglishDateAndNumber";
import { Building2, ClipboardCheck, Printer, X } from "lucide-react";

type ReportPayload =
  | { mode: "inspection"; record: FieldInspectionRecord }
  | { mode: "pre-contract"; record: PreContractEvaluationRecord };

interface InspectionReportViewerProps {
  report: ReportPayload | null;
  showManagementDetails?: boolean;
  onClose: () => void;
}

const PRINT_STYLES = `
@media print {
  @page {
    size: A4 portrait;
    margin: 12mm;
  }
  body * {
    visibility: hidden !important;
  }
  #noor-printable-report,
  #noor-printable-report * {
    visibility: visible !important;
  }
  #noor-printable-report {
    position: absolute !important;
    inset: 0 !important;
    width: 100% !important;
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
    background: #ffffff !important;
    color: #0f172a !important;
    padding: 0 !important;
    margin: 0 !important;
    box-shadow: none !important;
  }
  .noor-no-print {
    display: none !important;
  }
  .noor-print-break-avoid {
    break-inside: avoid;
    page-break-inside: avoid;
  }
}
`;

const InspectionReportViewer: React.FC<InspectionReportViewerProps> = ({
  report,
  showManagementDetails = true,
  onClose,
}) => {
  const equipmentTotals = useMemo(() => {
    if (!report || report.mode !== "pre-contract") return null;
    const pumps = report.record.equipment_json?.pumps || [];
    const tanks = report.record.equipment_json?.tanks || [];
    const totalNozzles = pumps.reduce((acc, p) => acc + (Number(p.nozzlesCount) || 0), 0);
    const totalCapacityLiters = tanks.reduce((acc, t) => acc + (Number(t.capacityLiters) || 0), 0);
    const byProduct: Record<string, number> = {};
    for (const t of tanks) {
      const k = (t.product || "أخرى").trim() || "أخرى";
      byProduct[k] = (byProduct[k] || 0) + (Number(t.capacityLiters) || 0);
    }
    return {
      totalPumps: pumps.length,
      workingPumps: pumps.filter((p) => p.status === "تعمل").length,
      brokenPumps: pumps.filter((p) => p.status === "معطلة").length,
      totalNozzles,
      totalTanks: tanks.length,
      totalCapacityLiters,
      byProduct,
    };
  }, [report]);

  if (!report) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <Dialog open={Boolean(report)} onOpenChange={onClose}>
      <DialogContent className="rtl w-screen h-[100dvh] max-w-none rounded-none sm:max-w-4xl sm:w-[96vw] sm:h-auto sm:max-h-[92vh] sm:rounded-2xl p-0 gap-0 overflow-hidden bg-white flex flex-col [&>button:last-child]:hidden">
        <style>{PRINT_STYLES}</style>

        <DialogHeader className="noor-no-print bg-gradient-to-r from-noor-purple via-purple-700 to-noor-orange px-4 sm:px-5 py-3 text-white text-right shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-2 rounded-xl bg-white/15 shrink-0">
                {report.mode === "inspection" ? (
                  <ClipboardCheck className="h-5 w-5 text-white" />
                ) : (
                  <Building2 className="h-5 w-5 text-white" />
                )}
              </div>
              <DialogTitle className="text-sm sm:text-base font-bold text-white truncate">
                {report.mode === "inspection"
                  ? `تقرير الزيارة الرقابية — ${report.record.station_name || "محطة"}`
                  : `تقرير تقييم الامتياز — ${report.record.candidate_name}`}
              </DialogTitle>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                onClick={handlePrint}
                className="h-9 px-3 text-xs bg-white text-noor-purple hover:bg-purple-50 font-bold rounded-xl gap-1.5"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة / حفظ كـ PDF</span>
              </Button>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="p-2 rounded-xl bg-white/15 hover:bg-white/30 text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </DialogHeader>

        {/* محتوى التقرير القابل للطباعة بحجم A4 */}
        <div
          id="noor-printable-report"
          className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-slate-900 bg-white"
        >
          {/* ترويسة التقرير المطبوع */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-noor-purple">
            <div>
              <h2 className="text-lg font-black text-noor-purple">
                {report.mode === "inspection"
                  ? "محضر الرقابة الميدانية لمحطات الوقود"
                  : "تقرير التقييم الميداني قبل التعاقد على الامتياز التجاري"}
              </h2>
              <p className="text-xs text-slate-500">
                منظومة محطات نور خوي — تقرير معتمد للمراجعة والتوثيق
              </p>
            </div>
            <div className="text-left text-xs font-mono text-slate-600" dir="ltr" lang="en">
              <div>Date: {toEnglishDigits(report.record.visit_date)}</div>
              <div>Ref: {report.record.id.slice(0, 8).toUpperCase()}</div>
            </div>
          </div>

          {report.mode === "inspection" ? (
            <>
              {/* بيانات المحطة والزيارة */}
              <div className="noor-print-break-avoid grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                <div>
                  <div className="text-slate-400">المحطة</div>
                  <strong className="text-slate-900">{report.record.station_name || "—"}</strong>
                </div>
                <div>
                  <div className="text-slate-400">المنطقة / نوع التشغيل</div>
                  <strong className="text-slate-900">
                    {report.record.station_region || "—"} ({report.record.operation_type || "—"})
                  </strong>
                </div>
                <div>
                  <div className="text-slate-400">الفئة / المفتش</div>
                  <strong className="text-slate-900">
                    فئة {report.record.station_category} • {report.record.inspector_name}
                  </strong>
                </div>
                <div>
                  <div className="text-slate-400">تاريخ الزيارة</div>
                  <strong className="font-mono" lang="en" dir="ltr">
                    {toEnglishDigits(report.record.visit_date)}
                  </strong>
                </div>
              </div>

              {/* مؤشرات الامتثال */}
              <div className="noor-print-break-avoid grid grid-cols-4 gap-2 text-center" lang="en">
                <div className="p-2.5 rounded-xl border border-purple-200 bg-purple-50/50">
                  <div className="text-[11px] text-slate-500">نسبة الامتثال</div>
                  <div className="text-lg font-black font-mono text-noor-purple">
                    {toEnglishDigits(report.record.compliance_rate)}%
                  </div>
                </div>
                <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50">
                  <div className="text-[11px] text-slate-500">مطابق</div>
                  <div className="text-lg font-black font-mono text-emerald-700">
                    {toEnglishDigits(report.record.compliant_count)}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl border border-red-200 bg-red-50/50">
                  <div className="text-[11px] text-slate-500">المخالفات</div>
                  <div className="text-lg font-black font-mono text-red-700">
                    {toEnglishDigits(report.record.non_compliant_count)}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/50">
                  <div className="text-[11px] text-slate-500">جسيمة</div>
                  <div className="text-lg font-black font-mono text-amber-700">
                    {toEnglishDigits(report.record.critical_count)}
                  </div>
                </div>
              </div>

              {/* جدول البنود المقيّمة */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-noor-purple">تفاصيل البنود المقيّمة</h3>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-right border-collapse">
                    <thead className="bg-slate-100 text-slate-700">
                      <tr>
                        <th className="p-2 border-b font-mono w-12">#</th>
                        <th className="p-2 border-b">القسم والبند</th>
                        <th className="p-2 border-b w-24">النتيجة</th>
                        <th className="p-2 border-b w-48">الملاحظات والدليل</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {FIELD_INSPECTION_ITEMS.filter(
                        (item) => Boolean(report.record.answers_json?.[item.id]?.result)
                      ).map((item) => {
                        const ans = report.record.answers_json[item.id];
                        return (
                          <tr key={item.id} className="noor-print-break-avoid">
                            <td className="p-2 font-mono font-bold text-slate-500" lang="en">
                              {item.id}
                            </td>
                            <td className="p-2">
                              <div className="text-[10px] text-slate-500">{item.section} ({item.severity})</div>
                              <div className="font-semibold text-slate-800">{item.title}</div>
                            </td>
                            <td className="p-2">
                              <Badge
                                variant="outline"
                                className={`text-[10px] ${
                                  ans.result === "مطابق"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : ans.result === "غير مطابق"
                                    ? "bg-red-50 text-red-700 border-red-200"
                                    : "bg-slate-50 text-slate-600"
                                }`}
                              >
                                {ans.result}
                              </Badge>
                            </td>
                            <td className="p-2 text-[11px] text-slate-600 space-y-1">
                              {ans.note && <div>{toEnglishDigits(ans.note)}</div>}
                              {ans.photoUrl && (
                                <img
                                  src={ans.photoUrl}
                                  alt={`دليل بند ${item.id}`}
                                  className="w-24 h-16 object-cover rounded-lg border border-slate-200"
                                />
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* الملاحظات والتوقيعات */}
              <div className="noor-print-break-avoid grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                  <div className="font-bold text-slate-700">ملاحظات وتوصية المفتش:</div>
                  <p className="text-slate-600 whitespace-pre-wrap">
                    {toEnglishDigits(report.record.summary_notes || "لا توجد ملاحظات إضافية.")}
                  </p>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-2">
                  <div className="font-bold text-slate-700">توقيع المفتش الميداني:</div>
                  {report.record.inspector_signature ? (
                    <img
                      src={report.record.inspector_signature}
                      alt="توقيع المفتش"
                      className="h-20 bg-white rounded-lg border border-slate-200 p-1"
                    />
                  ) : (
                    <div className="text-slate-400">لم يتم التوقيع</div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* تقرير التقييم قبل التعاقد (Module B) */}
              <div className="noor-print-break-avoid grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                <div>
                  <div className="text-slate-400">المحطة المرشحة</div>
                  <strong className="text-slate-900">{report.record.candidate_name}</strong>
                </div>
                <div>
                  <div className="text-slate-400">المنطقة والمدينة</div>
                  <strong className="text-slate-900">
                    {report.record.administrative_region ? `${report.record.administrative_region} • ` : ""}
                    {report.record.region}
                  </strong>
                </div>
                <div>
                  <div className="text-slate-400">الفئة / المقيّم</div>
                  <strong className="text-slate-900">
                    فئة {report.record.station_category} • {report.record.evaluator_name}
                  </strong>
                </div>
                <div>
                  <div className="text-slate-400">التاريخ / الشركة</div>
                  <strong className="font-mono" lang="en">
                    {toEnglishDigits(report.record.visit_date)}
                  </strong>
                  {report.record.operator_name && <div>{report.record.operator_name}</div>}
                </div>
              </div>

              {showManagementDetails && (
                <div className="noor-print-break-avoid grid grid-cols-2 sm:grid-cols-4 gap-2 text-center" lang="en">
                  <div className="p-2.5 rounded-xl border border-purple-200 bg-purple-50/50">
                    <div className="text-[11px] text-slate-500">درجة المحطة</div>
                    <div className="text-lg font-black font-mono text-noor-purple">
                      {toEnglishDigits(report.record.station_weighted_score)}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl border border-orange-200 bg-orange-50/50">
                    <div className="text-[11px] text-slate-500">درجة الشركة</div>
                    <div className="text-lg font-black font-mono text-noor-orange">
                      {toEnglishDigits(report.record.operator_score)}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl border border-red-200 bg-red-50/50">
                    <div className="text-[11px] text-slate-500">موانع التعاقد</div>
                    <div className="text-lg font-black font-mono text-red-700">
                      {toEnglishDigits(report.record.blockers_count)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/50">
                    <div className="text-[11px] text-slate-500">شروط التوقيع</div>
                    <div className="text-lg font-black font-mono text-amber-700">
                      {toEnglishDigits(report.record.conditions_count)}
                    </div>
                  </div>
                </div>
              )}

              {/* ملخص المضخات والخزانات والسعات */}
              {equipmentTotals && (
                <div className="noor-print-break-avoid p-3.5 rounded-xl border border-purple-200 bg-purple-50/30 space-y-2 text-xs">
                  <div className="font-bold text-noor-purple">ملخص حصر المضخات والخزانات</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono" lang="en">
                    <div>
                      المضخات: <strong>{equipmentTotals.totalPumps}</strong> ({equipmentTotals.workingPumps} تعمل / {equipmentTotals.brokenPumps} معطلة)
                    </div>
                    <div>
                      المسدسات: <strong>{equipmentTotals.totalNozzles}</strong>
                    </div>
                    <div>
                      الخزانات: <strong>{equipmentTotals.totalTanks}</strong>
                    </div>
                    <div>
                      السعة الإجمالية: <strong>{equipmentTotals.totalCapacityLiters.toLocaleString("en-US")} L</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* لقطة مخطط الموقع الإنشائي */}
              {report.record.equipment_json?.sitePlan && (
                <div className="noor-print-break-avoid space-y-2">
                  <h3 className="text-sm font-bold text-noor-purple">مخطط الموقع الإنشائي</h3>
                  <SitePlanEditor
                    value={report.record.equipment_json.sitePlan as SitePlanData}
                    readOnly
                  />
                </div>
              )}

              {/* معايير الشركة المشغّلة (للإدارة فقط) */}
              {showManagementDetails && Object.keys(report.record.operator_eval_json || {}).length > 0 && (
                <div className="noor-print-break-avoid space-y-2">
                  <h3 className="text-sm font-bold text-noor-purple">تقييم الشركة المشغّلة</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {OPERATOR_CRITERIA.map((c) => (
                      <div key={c.id} className="p-2 rounded-lg border bg-slate-50">
                        <div className="text-[11px] text-slate-600">{c.label}</div>
                        <div className="font-bold font-mono text-noor-purple" lang="en">
                          {toEnglishDigits(report.record.operator_eval_json?.[c.id] ?? 0)} / 5
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* بنود التحقق الـ 76 المقيّمة */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-noor-purple">بنود التحقق الميداني</h3>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-right border-collapse">
                    <thead className="bg-slate-100 text-slate-700">
                      <tr>
                        <th className="p-2 border-b font-mono w-12">#</th>
                        <th className="p-2 border-b">البند</th>
                        <th className="p-2 border-b w-24">النتيجة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {PRE_CONTRACT_ITEMS.filter(
                        (item) => Boolean(report.record.answers_json?.[item.id]?.result)
                      ).map((item) => {
                        const ans = report.record.answers_json[item.id];
                        return (
                          <tr key={item.id} className="noor-print-break-avoid">
                            <td className="p-2 font-mono font-bold text-slate-500" lang="en">
                              {item.id}
                            </td>
                            <td className="p-2">
                              <div className="text-[10px] text-slate-500">
                                {item.section}
                                {showManagementDetails ? ` • ${item.impact}` : ""}
                              </div>
                              <div className="font-semibold text-slate-800">{item.title}</div>
                            </td>
                            <td className="p-2 font-bold">{ans.result}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* الملاحظات والتوقيع */}
              <div className="noor-print-break-avoid grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                  <div className="font-bold text-slate-700">الملاحظات والتوصية:</div>
                  <p className="text-slate-600 whitespace-pre-wrap">
                    {toEnglishDigits(report.record.final_recommendation || "لا توجد ملاحظات إضافية.")}
                  </p>
                  {report.record.equipment_json?.siteRepName && (
                    <div className="text-[11px] text-slate-500 pt-1">
                      ممثل المحطة: <strong>{report.record.equipment_json.siteRepName}</strong>
                    </div>
                  )}
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-2">
                  <div className="font-bold text-slate-700">التوقيع:</div>
                  {report.record.evaluator_signature ? (
                    <img
                      src={report.record.evaluator_signature}
                      alt="التوقيع"
                      className="h-20 bg-white rounded-lg border border-slate-200 p-1"
                    />
                  ) : (
                    <div className="text-slate-400">لم يتم التوقيع</div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default InspectionReportViewer;
