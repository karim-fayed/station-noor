import React, { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  OPERATOR_CRITERIA,
  calculatePreContractMetrics,
} from "@/constants/fieldMonitoringTemplates";
import {
  PreContractEvaluationRecord,
  fieldMonitoringService,
} from "@/services/fieldMonitoring";
import { EnglishNumberInput, toEnglishDigits } from "./EnglishDateAndNumber";
import { AlertTriangle, Building2, CheckCircle2, Loader2, X } from "lucide-react";

interface PreContractReviewModalProps {
  evaluation: PreContractEvaluationRecord | null;
  onClose: () => void;
  onSaved: () => void;
}

const PreContractReviewModal: React.FC<PreContractReviewModalProps> = ({
  evaluation,
  onClose,
  onSaved,
}) => {
  const { toast } = useToast();
  const [operatorScores, setOperatorScores] = useState<Record<string, number>>({});
  const [rehabCost, setRehabCost] = useState("");
  const [rehabDays, setRehabDays] = useState("");
  const [finalRecommendation, setFinalRecommendation] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!evaluation) return;
    setOperatorScores(evaluation.operator_eval_json || {});
    setRehabCost(
      evaluation.estimated_rehab_cost !== null && evaluation.estimated_rehab_cost !== undefined
        ? String(evaluation.estimated_rehab_cost)
        : ""
    );
    setRehabDays(
      evaluation.estimated_rehab_days !== null && evaluation.estimated_rehab_days !== undefined
        ? String(evaluation.estimated_rehab_days)
        : ""
    );
    setFinalRecommendation(evaluation.final_recommendation || "");
  }, [evaluation]);

  const metrics = useMemo(
    () => calculatePreContractMetrics(evaluation?.answers_json || {}, operatorScores),
    [evaluation, operatorScores]
  );

  if (!evaluation) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      await fieldMonitoringService.updatePreContractEvaluation(evaluation.id, {
        operator_eval_json: operatorScores,
        operator_score: metrics.operatorScore,
        auto_decision: metrics.autoDecision,
        estimated_rehab_cost: rehabCost ? Number(rehabCost) : null,
        estimated_rehab_days: rehabDays ? Number(rehabDays) : null,
        final_recommendation: finalRecommendation.trim() || undefined,
      });
      toast({
        title: "تم اعتماد التقييم الإداري",
        description: `${metrics.decisionLabel} (المحطة ${toEnglishDigits(
          metrics.stationWeightedScore
        )}% | الشركة ${toEnglishDigits(metrics.operatorScore)}%)`,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      toast({
        title: "تعذر حفظ المراجعة الإدارية",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(evaluation)} onOpenChange={onClose}>
      <DialogContent className="rtl w-screen h-[100dvh] max-w-none rounded-none sm:max-w-3xl sm:w-[95vw] sm:h-auto sm:max-h-[90vh] sm:rounded-2xl p-0 gap-0 overflow-hidden bg-white flex flex-col [&>button:last-child]:hidden">
        <DialogHeader className="bg-gradient-to-r from-noor-purple via-purple-700 to-noor-orange px-4 sm:px-5 py-3.5 text-white text-right shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-2 rounded-xl bg-white/15 shrink-0">
                <Building2 className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-sm sm:text-base font-bold text-white truncate">
                  مراجعة واستكمال القرار الإداري — {evaluation.candidate_name}
                </DialogTitle>
                <DialogDescription className="text-[11px] sm:text-xs text-white/85 truncate">
                  تقييم الشركة المشغّلة وتقدير التأهيل وتطبيق قاعدة 50% الموحدة
                </DialogDescription>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 rounded-xl bg-white/15 hover:bg-white/30 text-white transition-colors shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </DialogHeader>

        <form onSubmit={handleSave} className="flex-1 overflow-hidden flex flex-col">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* ملخص نتيجة المعاينة الميدانية */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200 text-center" lang="en">
              <div>
                <div className="text-[11px] text-slate-500">درجة المحطة</div>
                <div className="text-base font-black font-mono text-noor-purple">
                  {toEnglishDigits(metrics.stationWeightedScore)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">درجة الشركة</div>
                <div className="text-base font-black font-mono text-noor-orange">
                  {toEnglishDigits(metrics.operatorScore)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">موانع التعاقد</div>
                <div className="text-base font-black font-mono text-red-600">
                  {toEnglishDigits(metrics.blockersCount)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">شروط التوقيع</div>
                <div className="text-base font-black font-mono text-amber-600">
                  {toEnglishDigits(metrics.conditionsCount)}
                </div>
              </div>
            </div>

            {/* معايير الشركة المشغّلة الـ 7 */}
            <div className="space-y-2">
              <h4 className="text-sm font-bold text-noor-purple">
                تقييم تأهيل الشركة المشغّلة (0 إلى 5 لكل معيار)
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
                      <SelectTrigger className="w-20 h-9 text-xs bg-white font-bold font-mono rounded-xl" lang="en">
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

            {/* القرار التلقائي الموحّد */}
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
              <Badge className="bg-white text-slate-800 border border-slate-200 font-mono" lang="en">
                {metrics.autoDecision.toUpperCase()}
              </Badge>
            </div>

            {/* تكلفة ومدة التأهيل والتوصية */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs font-bold">تكلفة التأهيل التقديرية (ريال)</Label>
                <EnglishNumberInput
                  value={rehabCost}
                  onChange={setRehabCost}
                  placeholder="0"
                  className="h-10 sm:h-9 text-xs rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-bold">مدة التأهيل التقديرية (أيام)</Label>
                <EnglishNumberInput
                  value={rehabDays}
                  onChange={setRehabDays}
                  placeholder="0"
                  className="h-10 sm:h-9 text-xs rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold">التوصية النهائية والملاحظات الإدارية</Label>
              <textarea
                rows={3}
                value={finalRecommendation}
                onChange={(e) => setFinalRecommendation(toEnglishDigits(e.target.value))}
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs"
                placeholder="التوصية والشروط الملزمة قبل التوقيع..."
              />
            </div>
          </div>

          <div className="bg-white border-t border-slate-200 px-4 py-3 flex items-center justify-end gap-2 shrink-0">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSaving} className="h-9 text-xs rounded-xl">
              إلغاء
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="h-9 px-4 text-xs rounded-xl bg-gradient-to-r from-noor-purple to-noor-orange text-white font-bold gap-1.5"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>جاري الحفظ...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>اعتماد القرار الإداري</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default PreContractReviewModal;
