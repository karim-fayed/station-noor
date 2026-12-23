import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Fuel,
  Globe,
  Lightbulb,
  Navigation,
  Sparkles,
  X,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { useLocation } from "@/contexts/LocationContext";
import { useToast } from "@/hooks/use-toast";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";

interface QuickTipsProps {
  isVisible: boolean;
  onClose: () => void;
}

interface ActionableTip {
  id: string;
  icon: React.ElementType;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  actionLabelAr: string;
  actionLabelEn: string;
  actionIcon: React.ElementType;
  onAction: () => void;
}

const QuickTips: React.FC<QuickTipsProps> = ({ isVisible, onClose }) => {
  const { language } = useLanguage();
  const isAr = language === "ar";
  const { getUserLocation } = useLocation();
  const { toast } = useToast();

  const [currentTip, setCurrentTip] = useState(0);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const tips: ActionableTip[] = [
    {
      id: "gps",
      icon: Navigation,
      titleAr: "الوصول السريع",
      titleEn: "Quick GPS Access",
      descAr: "فعّل موقعك الجغرافي لترتيب المحطات من الأقرب لموقعك بدقة أمتار",
      descEn: "Enable GPS to sort stations from nearest to farthest with meter accuracy",
      actionLabelAr: "تحديد موقعي الآن",
      actionLabelEn: "Locate Me Now",
      actionIcon: Navigation,
      onAction: () => {
        getUserLocation();
        toast({
          title: isAr ? "جاري تحديد موقعك" : "Locating You",
          description: isAr
            ? "سيتم ترتيب المحطات تلقائياً من الأقرب لموقعك"
            : "Stations will be sorted nearest to your location",
        });
        onClose();
      },
    },
    {
      id: "fuel",
      icon: Fuel,
      titleAr: "الفلترة الذكية",
      titleEn: "Smart Fuel Filtering",
      descAr: "ابحث عن محطات الديزل أو بنزين 95 بضغطة واحدة من شريط الوقود",
      descEn: "Filter Diesel or 95/91 fuel stations in one click from the fuel bar",
      actionLabelAr: "تصفية حسب الوقود",
      actionLabelEn: "Filter by Fuel",
      actionIcon: Fuel,
      onAction: () => {
        window.dispatchEvent(new CustomEvent("noor:focus-fuel-filter"));
        onClose();
      },
    },
    {
      id: "satellite",
      icon: Globe,
      titleAr: "المعاينة المقربة",
      titleEn: "Close-up Preview",
      descAr: "اضغط على أي محطة ثم زر القمر الصناعي لرؤية موقعها ومدخلها بوضوح",
      descEn: "Click any station and switch to Satellite to inspect its entrance clearly",
      actionLabelAr: "استكشف الخريطة",
      actionLabelEn: "Explore Map",
      actionIcon: Globe,
      onAction: () => {
        window.dispatchEvent(new CustomEvent("noor:explore-map"));
        onClose();
      },
    },
  ];

  // Gentle auto-rotation that pauses on hover or when collapsed
  useEffect(() => {
    if (!isVisible || isCollapsed || isHovered) return;
    const timer = setInterval(() => {
      setCurrentTip((prev) => (prev + 1) % tips.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isVisible, isCollapsed, isHovered, tips.length]);

  if (!isVisible) return null;

  const activeTip = tips[currentTip];
  const TipIcon = activeTip.icon;
  const ActionIcon = activeTip.actionIcon;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.96 }}
        transition={{ duration: 0.25 }}
        dir={isAr ? "rtl" : "ltr"}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="fixed bottom-20 left-4 z-50 w-[92vw] max-w-sm"
      >
        <div className="bg-gradient-to-br from-purple-50/95 via-white to-orange-50/90 backdrop-blur-md border border-purple-200/80 rounded-2xl shadow-2xl overflow-hidden">
          {/* Header Bar */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-purple-100/80 bg-white/60">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#50266F] to-[#F17B21] text-white flex items-center justify-center shadow-sm">
                <Sparkles className="w-4 h-4 animate-pulse" />
              </div>
              <span className="font-extrabold text-xs sm:text-sm text-[#50266F]">
                {isAr ? "نصائح سريعة" : "Quick Guide"}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsCollapsed((p) => !p)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#50266F] hover:bg-purple-50 transition-colors"
                title={isCollapsed ? (isAr ? "توسيع" : "Expand") : (isAr ? "طي" : "Collapse")}
              >
                {isCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title={isAr ? "إغلاق" : "Close"}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Collapsible Body */}
          <AnimatePresence initial={false}>
            {!isCollapsed && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="p-4 space-y-3.5">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeTip.id}
                      initial={{ opacity: 0, x: isAr ? -16 : 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: isAr ? 16 : -16 }}
                      transition={{ duration: 0.22 }}
                      className="space-y-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-purple-100/80 text-[#50266F] flex items-center justify-center shrink-0">
                          <TipIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                            <Lightbulb className="w-3.5 h-3.5 text-[#F17B21] shrink-0" />
                            <span>{isAr ? activeTip.titleAr : activeTip.titleEn}</span>
                          </h4>
                          <p className="text-xs text-slate-600 leading-relaxed mt-1">
                            {isAr ? activeTip.descAr : activeTip.descEn}
                          </p>
                        </div>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        onClick={activeTip.onAction}
                        className="w-full h-9 rounded-xl bg-gradient-to-r from-[#50266F] to-[#F17B21] text-white font-bold text-xs shadow-md hover:opacity-95 gap-2"
                      >
                        <ActionIcon className="w-3.5 h-3.5" />
                        <span>{isAr ? activeTip.actionLabelAr : activeTip.actionLabelEn}</span>
                      </Button>
                    </motion.div>
                  </AnimatePresence>

                  {/* Navigation Controls (Prev / Dots / Next) */}
                  <div className="flex items-center justify-between pt-2 border-t border-purple-100/70">
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentTip((prev) => (prev - 1 + tips.length) % tips.length)
                      }
                      className="p-1.5 rounded-lg bg-white/80 border border-purple-100 text-slate-600 hover:text-[#50266F] hover:bg-purple-50 transition-colors"
                      aria-label="Previous tip"
                    >
                      <ChevronRight className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
                    </button>

                    <div className="flex items-center gap-1.5">
                      {tips.map((t, idx) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setCurrentTip(idx)}
                          aria-label={`Tip ${idx + 1}`}
                          className={`h-2 rounded-full transition-all duration-300 ${
                            idx === currentTip
                              ? "w-6 bg-gradient-to-r from-[#50266F] to-[#F17B21]"
                              : "w-2 bg-purple-200 hover:bg-purple-300"
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setCurrentTip((prev) => (prev + 1) % tips.length)}
                      className="p-1.5 rounded-lg bg-white/80 border border-purple-100 text-slate-600 hover:text-[#50266F] hover:bg-purple-50 transition-colors"
                      aria-label="Next tip"
                    >
                      <ChevronLeft className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default QuickTips;
