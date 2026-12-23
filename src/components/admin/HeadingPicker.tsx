import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Compass,
  Sparkles,
  ArrowRightLeft,
  Navigation,
  Check,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  normalizeHeading,
  getHeadingCardinal,
  getHeadingDescription,
  autoDetectRoadHeading,
  CARDINAL_PRESETS,
} from "@/utils/headingUtils";
import { useToast } from "@/hooks/use-toast";

interface HeadingPickerProps {
  value?: number;
  onChange: (heading: number) => void;
  latitude?: number;
  longitude?: number;
  autoDetectTrigger?: number;
}

export const HeadingPicker: React.FC<HeadingPickerProps> = ({
  value = 0,
  onChange,
  latitude,
  longitude,
  autoDetectTrigger = 0,
}) => {
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectedRoad, setDetectedRoad] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const { toast } = useToast();

  const currentHeading = normalizeHeading(Number(value) || 0);
  const cardinal = getHeadingCardinal(currentHeading);
  const lastAutoCoordsRef = useRef<string>("");
  const lastTriggerRef = useRef<number>(0);

  // الاحتساب التلقائي للاتجاه عند تغير الإحداثيات أو تحريك الدبوس أو استخراج الموقع من الرابط
  useEffect(() => {
    if (!latitude || !longitude || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    const coordKey = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
    const triggeredExplicitly = autoDetectTrigger > 0 && autoDetectTrigger !== lastTriggerRef.current;

    if (!triggeredExplicitly) {
      if (lastAutoCoordsRef.current === coordKey) return;
      if (Number(value) > 0) {
        lastAutoCoordsRef.current = coordKey;
        return;
      }
    }

    lastAutoCoordsRef.current = coordKey;
    lastTriggerRef.current = autoDetectTrigger;

    const timer = setTimeout(async () => {
      setIsDetecting(true);
      try {
        const res = await autoDetectRoadHeading(latitude, longitude);
        if (res) {
          onChange(res.bearing);
          setDetectedRoad(res.roadName);
        }
      } catch {
        // silent background fallback
      } finally {
        setIsDetecting(false);
      }
    }, triggeredExplicitly ? 150 : 600);

    return () => clearTimeout(timer);
  }, [latitude, longitude, value, onChange, autoDetectTrigger]);

  // عكس الاتجاه بـ 180 درجة (للجانب الآخر من الطريق السريع)
  const handleFlip180 = () => {
    const flipped = normalizeHeading(currentHeading + 180);
    onChange(flipped);
    toast({
      title: "تم عكس الاتجاه",
      description: `تم تحويل اتجاه المحطة إلى ${Math.round(flipped)}° (${getHeadingCardinal(flipped).ar}) للاتجاه المقابل.`,
    });
  };

  // اكتشاف اتجاه الطريق تلقائياً من الإحداثيات
  const handleAutoDetect = async () => {
    if (!latitude || !longitude) {
      toast({
        title: "تنبيه الإحداثيات",
        description: "يرجى إدخال خطوط الطول والعرض أولاً لاكتشاف مسار الطريق.",
        variant: "destructive",
      });
      return;
    }

    setIsDetecting(true);
    setDetectedRoad(null);

    try {
      const res = await autoDetectRoadHeading(latitude, longitude);
      if (res) {
        onChange(res.bearing);
        setDetectedRoad(res.roadName);
        toast({
          title: "تم تحديد اتجاه الطريق بنجاح",
          description: `المسار: ${res.roadName} — الزاوية: ${res.bearing}° (${getHeadingCardinal(res.bearing).ar})`,
        });
      } else {
        toast({
          title: "تعذر الاكتشاف التلقائي",
          description: "لم نتمكن من مطابقة الطريق تلقائياً. يمكنك تعيين الزاوية يدوياً.",
        });
      }
    } catch (e: any) {
      toast({
        title: "خطأ في الاتصال",
        description: e.message || "حدث خطأ أثناء فحص اتجاه الطريق",
        variant: "destructive",
      });
    } finally {
      setIsDetecting(false);
    }
  };

  return (
    <div className="bg-slate-50/90 border border-slate-200 rounded-xl p-3 space-y-2.5">
      {/* Header bar: Title, Badges, and Auto Detect Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-noor-purple/10 text-noor-purple rounded-md">
            <Compass className="w-4 h-4" />
          </div>
          <span className="font-bold text-slate-800 text-xs">اتجاه السير للمحطة (Heading)</span>
          <Badge variant="outline" className="bg-purple-50 text-noor-purple border-purple-200 text-xs font-mono font-bold py-0 px-2">
            {Math.round(currentHeading)}°
          </Badge>
          <Badge className="bg-slate-700 text-white text-[11px] py-0 px-2">
            {cardinal.ar}
          </Badge>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAutoDetect}
          disabled={isDetecting || !latitude || !longitude}
          className="h-7 text-[11px] bg-white text-noor-purple border-purple-200 hover:bg-purple-50 font-bold flex items-center gap-1 shadow-2xs"
          title="مطابقة إحداثيات المحطة مع الطريق السريع واحتساب زاوية السير آلياً"
        >
          <Sparkles className={`w-3 h-3 ${isDetecting ? "animate-spin text-noor-orange" : "text-noor-purple"}`} />
          اكتشاف تلقائي
        </Button>
      </div>

      {/* Road matched banner */}
      {detectedRoad && (
        <div className="py-1 px-2.5 bg-emerald-50 border border-emerald-200 rounded-md text-emerald-800 text-[11px] flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            <span>الطريق: <b>{detectedRoad}</b> ({Math.round(currentHeading)}°)</span>
          </div>
          <span className="text-emerald-600 font-medium text-[10px]">نفس اتجاه حركة السير</span>
        </div>
      )}

      {/* Compact Controls Row: Rotating Mini-Compass + Slider + Degree Box + Flip Button */}
      <div className="flex items-center gap-2.5">
        {/* Sleek Mini-Compass indicator */}
        <div
          className="relative w-9 h-9 shrink-0 rounded-full border-2 border-slate-300 bg-white shadow-xs flex items-center justify-center transition-transform duration-200 cursor-pointer"
          onClick={handleFlip180}
          title="انقر لعكس الاتجاه 180°"
        >
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ transform: `rotate(${currentHeading}deg)` }}
          >
            <Navigation className="w-4 h-4 text-noor-purple fill-noor-purple drop-shadow-xs -mt-1" />
          </div>
          <div className="absolute w-1.5 h-1.5 rounded-full bg-slate-700" />
        </div>

        {/* Range Slider */}
        <div className="flex-1">
          <input
            type="range"
            min="0"
            max="359"
            step="1"
            value={currentHeading}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-noor-purple"
          />
        </div>

        {/* Number Box */}
        <div className="w-16 shrink-0">
          <Input
            type="number"
            min="0"
            max="359"
            value={Math.round(currentHeading)}
            onChange={(e) => onChange(normalizeHeading(Number(e.target.value) || 0))}
            className="h-7 text-center font-mono font-bold text-xs px-1"
          />
        </div>

        {/* Quick Flip Button */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleFlip180}
          className="h-7 px-2 text-[11px] bg-white text-amber-700 border-amber-300 hover:bg-amber-50 font-medium shrink-0 flex items-center gap-1 shadow-2xs"
          title="عكس الاتجاه 180° إذا كانت المحطة في الجانب المعاكس للطريق السريع"
        >
          <ArrowRightLeft className="w-3 h-3 text-amber-600" />
          عكس 180°
        </Button>
      </div>

      {/* Main 4 Cardinal Presets Row */}
      <div className="flex items-center justify-between gap-1.5 pt-0.5">
        <div className="grid grid-cols-4 gap-1 flex-1">
          {[
            { label: "شمال (0°)", deg: 0 },
            { label: "شرق (90°)", deg: 90 },
            { label: "جنوب (180°)", deg: 180 },
            { label: "غرب (270°)", deg: 270 },
          ].map((item) => {
            const isSelected = Math.abs(currentHeading - item.deg) < 20;
            return (
              <button
                key={item.deg}
                type="button"
                onClick={() => onChange(item.deg)}
                className={`py-0.5 px-1 text-[11px] rounded border font-medium transition-all text-center ${
                  isSelected
                    ? "bg-noor-purple text-white border-noor-purple font-bold shadow-2xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="text-[10px] text-slate-500 hover:text-slate-800 flex items-center gap-0.5 shrink-0 px-1"
        >
          <span>زوايا فرعية</span>
          {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {/* Optional Diagonal Presets */}
      {showAdvanced && (
        <div className="grid grid-cols-4 gap-1 pt-1 border-t border-slate-200/80">
          {[
            { label: "شمال شرق (45°)", deg: 45 },
            { label: "جنوب شرق (135°)", deg: 135 },
            { label: "جنوب غرب (225°)", deg: 225 },
            { label: "شمال غرب (315°)", deg: 315 },
          ].map((item) => (
            <button
              key={item.deg}
              type="button"
              onClick={() => onChange(item.deg)}
              className="py-0.5 px-1 text-[10px] rounded border bg-white text-slate-600 border-slate-200 hover:bg-slate-100 text-center font-medium"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default HeadingPicker;
