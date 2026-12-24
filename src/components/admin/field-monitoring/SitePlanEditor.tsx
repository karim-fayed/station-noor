import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Camera, Compass, Eraser, Loader2, Map as MapIcon } from "lucide-react";
import { fieldMonitoringService } from "@/services/fieldMonitoring";
import { useToast } from "@/hooks/use-toast";
import { toEnglishDigits } from "./EnglishDateAndNumber";

export interface SitePlanSymbolPlacement {
  id: string;
  code: string;
  label: string;
  xPct: number;
  yPct: number;
}

export interface SitePlanData {
  dimensions?: string;
  areaSqm?: string;
  surroundingRoads?: string;
  neighbors?: string;
  hasApprovedBlueprint?: string;
  blueprintPhotoUrl?: string;
  placements: SitePlanSymbolPlacement[];
}

export const SITE_PLAN_SYMBOLS = [
  { code: "▶", label: "مدخل", color: "bg-white text-emerald-600 border border-slate-200" },
  { code: "◀", label: "مخرج", color: "bg-white text-rose-600 border border-slate-200" },
  { code: "⛽", label: "مضخة/طرمبة", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "🛢️", label: "خزان وقود", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "🏛️", label: "مظلة وقود", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "🛒", label: "تموينات", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "🕌", label: "مصلى", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "🚻", label: "دورات مياه", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "📹", label: "غرفة مراقبة", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "🏠", label: "سكن عمال", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "📡", label: "ATG", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "💲", label: "لوحة أسعار", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "🚗", label: "مغسلة سيارات", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "🔧", label: "صيانة", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "🅿️", label: "مواقف", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "🚛", label: "صهريج نقل وقود", color: "bg-white text-slate-900 border border-slate-200" },
  { code: "🧯", label: "إطفاء", color: "bg-white text-slate-900 border border-slate-200" },
];

interface SitePlanEditorProps {
  value: SitePlanData;
  onChange?: (next: SitePlanData) => void;
  readOnly?: boolean;
}

const SitePlanEditor: React.FC<SitePlanEditorProps> = ({ value, onChange, readOnly = false }) => {
  const { toast } = useToast();
  const [activeSymbol, setActiveSymbol] = useState(SITE_PLAN_SYMBOLS[2]); // مضخة افتراضياً
  const [isUploading, setIsUploading] = useState(false);

  const handleGridClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (readOnly || !onChange) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
    const yPct = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;

    const nextPlacement: SitePlanSymbolPlacement = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      code: activeSymbol.code,
      label: activeSymbol.label,
      xPct,
      yPct,
    };

    onChange({
      ...value,
      placements: [...(value.placements || []), nextPlacement],
    });
  };

  const handleRemovePlacement = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (readOnly || !onChange) return;
    onChange({
      ...value,
      placements: (value.placements || []).filter((p) => p.id !== id),
    });
  };

  const handleBlueprintUpload = async (file?: File) => {
    if (!file || readOnly || !onChange) return;
    try {
      setIsUploading(true);
      const url = await fieldMonitoringService.uploadEvidencePhoto(file, "site-plans");
      onChange({ ...value, blueprintPhotoUrl: url });
      toast({ title: "تم ضغط ورفع صورة المخطط/الموقع بنجاح" });
    } catch (err: any) {
      toast({
        title: "تعذر رفع صورة المخطط",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* بيانات حدود الموقع */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 bg-slate-50/80 p-3 rounded-xl border border-slate-200">
        <div className="space-y-1 min-w-0">
          <Label className="text-[11px] sm:text-xs font-bold block truncate">أبعاد الأرض (واجهة × عمق)</Label>
          <Input
            value={toEnglishDigits(value.dimensions || "")}
            onChange={(e) => !readOnly && onChange?.({ ...value, dimensions: toEnglishDigits(e.target.value) })}
            readOnly={readOnly}
            placeholder="60m x 50m"
            className="h-9 sm:h-8 text-xs bg-white rounded-lg font-mono"
            lang="en"
          />
        </div>
        <div className="space-y-1 min-w-0">
          <Label className="text-[11px] sm:text-xs font-bold block truncate">المساحة الإجمالية (m²)</Label>
          <Input
            value={toEnglishDigits(value.areaSqm || "")}
            onChange={(e) => !readOnly && onChange?.({ ...value, areaSqm: toEnglishDigits(e.target.value) })}
            readOnly={readOnly}
            placeholder="3000"
            className="h-9 sm:h-8 text-xs bg-white rounded-lg font-mono text-left"
            dir="ltr"
            lang="en"
          />
        </div>
        <div className="space-y-1 min-w-0">
          <Label className="text-[11px] sm:text-xs font-bold block truncate">الطرق المحيطة وعرضها</Label>
          <Input
            value={toEnglishDigits(value.surroundingRoads || "")}
            onChange={(e) => !readOnly && onChange?.({ ...value, surroundingRoads: toEnglishDigits(e.target.value) })}
            readOnly={readOnly}
            placeholder="شارع 30م / شارع 15م"
            className="h-9 sm:h-8 text-xs bg-white rounded-lg"
          />
        </div>
        <div className="space-y-1 min-w-0">
          <Label className="text-[11px] sm:text-xs font-bold block truncate">الجيران المجاورون</Label>
          <Input
            value={toEnglishDigits(value.neighbors || "")}
            onChange={(e) => !readOnly && onChange?.({ ...value, neighbors: toEnglishDigits(e.target.value) })}
            readOnly={readOnly}
            placeholder="تجاري / سكني / فضاء"
            className="h-9 sm:h-8 text-xs bg-white rounded-lg"
          />
        </div>
      </div>

      {/* شريط اختيار الرموز التوضيحية (يُخفى في وضع العرض فقط) */}
      {!readOnly && (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label className="text-xs font-bold text-noor-purple flex items-center gap-1.5">
            <MapIcon className="h-4 w-4 text-noor-orange" />
            اختر الرمز ثم انقر على شبكة المخطط لوضعه في موقعه الفعلي:
          </Label>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-purple-200 bg-purple-50 text-noor-purple text-[11px] font-bold cursor-pointer hover:bg-purple-100">
              {isUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              <span>{value.blueprintPhotoUrl ? "تغيير صورة المخطط" : "إرفاق صورة مخطط/جوية"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleBlueprintUpload(e.target.files?.[0])}
              />
            </label>
            {(value.placements?.length || 0) > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange?.({ ...value, placements: [] })}
                className="h-7 text-[11px] text-rose-600"
              >
                <Eraser className="h-3 w-3 ml-1" />
                مسح الرموز
              </Button>
            )}
          </div>
        </div>

        <div className="flex gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200 overflow-x-auto no-scrollbar sm:flex-wrap">
          {SITE_PLAN_SYMBOLS.map((sym) => {
            const active = activeSymbol.code === sym.code && activeSymbol.label === sym.label;
            return (
              <button
                key={`${sym.code}_${sym.label}`}
                type="button"
                onClick={() => setActiveSymbol(sym)}
                className={`shrink-0 min-h-[38px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1 ${
                  active
                    ? "ring-2 ring-noor-purple border-noor-purple bg-white shadow-xs"
                    : "bg-white border-slate-200 hover:border-purple-300"
                }`}
              >
                <span className={`px-1.5 py-0.5 rounded text-[10px] ${sym.color}`}>{sym.code}</span>
                <span>{sym.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      )}

      {/* شبكة الرسم الإنشائي التفاعلية */}
      <div
        onClick={handleGridClick}
        className={`relative w-full h-64 sm:h-72 rounded-xl border-2 border-purple-200 overflow-hidden select-none bg-white touch-manipulation ${
          readOnly ? "cursor-default" : "cursor-crosshair"
        }`}
        style={{
          backgroundImage: value.blueprintPhotoUrl
            ? `url(${value.blueprintPhotoUrl})`
            : "linear-gradient(to right, #e2e8f0 1px, transparent 1px), linear-gradient(to bottom, #e2e8f0 1px, transparent 1px)",
          backgroundSize: value.blueprintPhotoUrl ? "cover" : "24px 24px",
          backgroundPosition: "center",
        }}
      >
        {/* مؤشر الشمال */}
        <div className="absolute top-2 left-2 bg-white/90 px-2 py-1 rounded-lg border border-slate-200 text-[10px] font-bold text-slate-700 flex items-center gap-1 pointer-events-none">
          <Compass className="h-3.5 w-3.5 text-noor-purple" />
          شمال ↑
        </div>

        {/* الرموز الموضوعة */}
        {(value.placements || []).map((pl) => {
          const symMeta =
            SITE_PLAN_SYMBOLS.find((s) => s.code === pl.code || s.label === pl.label) ||
            SITE_PLAN_SYMBOLS[2];
          return (
            <button
              key={pl.id}
              type="button"
              onClick={(e) => handleRemovePlacement(e, pl.id)}
              title={`${pl.label} (اضغط للحذف)`}
              style={{ left: `${pl.xPct}%`, top: `${pl.yPct}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full text-sm font-bold shadow-md border border-purple-200 hover:scale-110 transition-transform bg-white ${
                pl.code === "▶" ? "text-emerald-600" : pl.code === "◀" ? "text-rose-600" : "text-slate-900"
              }`}
            >
              {pl.code}
            </button>
          );
        })}

        {(value.placements?.length || 0) === 0 && !value.blueprintPhotoUrl && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Badge variant="outline" className="bg-white/90 text-slate-500 text-xs">
              انقر في أي مكان على الشبكة لوضع العنصر المختار (مدخل، مضخة، خزان، مظلة...)
            </Badge>
          </div>
        )}
      </div>
    </div>
  );
};

export default SitePlanEditor;
