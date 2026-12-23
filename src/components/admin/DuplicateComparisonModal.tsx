import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GasStation } from "@/types/station";
import {
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Edit,
  ArrowRightLeft,
  MapPin,
  Calendar,
  Fuel,
  Compass,
  Sparkles,
} from "lucide-react";
import { calculateDistance, formatDistance } from "@/utils/distanceUtils";
import { useLanguage } from "@/i18n/LanguageContext";

interface DuplicateComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  stationA: GasStation | null;
  stationB: GasStation | null;
  onDeleteStation: (station: GasStation) => void;
  onEditStation?: (station: GasStation) => void;
  userRole?: string | null;
  userPermissions?: string[];
}

export const DuplicateComparisonModal: React.FC<DuplicateComparisonModalProps> = ({
  isOpen,
  onClose,
  stationA,
  stationB,
  onDeleteStation,
  onEditStation,
  userRole,
  userPermissions = [],
}) => {
  const { t, language } = useLanguage();

  if (!stationA || !stationB) return null;

  const canDelete = userRole === 'owner' || userPermissions.includes('delete_station');
  const canEdit = userRole === 'owner' || userPermissions.includes('edit_station');

  // حساب المسافة بينهما
  const distKm =
    stationA.latitude && stationA.longitude && stationB.latitude && stationB.longitude
      ? calculateDistance(
          stationA.latitude,
          stationA.longitude,
          stationB.latitude,
          stationB.longitude
        )
      : null;

  const distM = distKm !== null ? Math.round(distKm * 1000) : null;

  // تحديد من هي الأقدم
  const timeA = stationA.created_at ? new Date(stationA.created_at).getTime() : 0;
  const timeB = stationB.created_at ? new Date(stationB.created_at).getTime() : 0;
  const isAOlder = timeA <= timeB;

  // فحص اكتمال البيانات
  const fuelsA = stationA.fuel_types?.trim() || "";
  const fuelsB = stationB.fuel_types?.trim() || "";
  const infoA = stationA.additional_info?.trim() || "";
  const infoB = stationB.additional_info?.trim() || "";

  // نصيحة ذكية للفرز
  let smartRecommendation = "";
  if (fuelsA && !fuelsB) {
    smartRecommendation =
      language === "ar"
        ? "المحطة الأولى (أ) تحتوي على تفاصيل أنواع الوقود بينما التوأم (ب) فارغة. يُنصح بالاحتفاظ بـ (أ)."
        : "Station (A) contains fuel details while twin (B) is empty. It is recommended to keep (A).";
  } else if (!fuelsA && fuelsB) {
    smartRecommendation =
      language === "ar"
        ? "المحطة الثانية (ب) تحتوي على تفاصيل أنواع الوقود بينما (أ) فارغة. يُنصح بالاحتفاظ بـ (ب)."
        : "Station (B) contains fuel details while (A) is empty. It is recommended to keep (B).";
  } else if (isAOlder) {
    smartRecommendation =
      language === "ar"
        ? "المحطة الأولى (أ) هي الأقدم تسجيلاً في النظام وتعتبر الأصلية تاريخياً."
        : "Station (A) is the earliest recorded in the system and considered historically primary.";
  } else {
    smartRecommendation =
      language === "ar"
        ? "المحطة الثانية (ب) هي الأقدم تسجيلاً في النظام."
        : "Station (B) is the earliest recorded in the system.";
  }

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return language === "ar" ? "غير محدد" : "Not specified";
    try {
      return new Date(dateStr).toLocaleString(language === "ar" ? "ar-SA" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className={`max-w-4xl p-0 overflow-hidden bg-slate-50 border-orange-200 ${
          language === "ar" ? "rtl" : "ltr"
        }`}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-600 via-amber-600 to-noor-purple text-white p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-white/20 rounded-xl backdrop-blur-sm">
                <ArrowRightLeft className="w-6 h-6 text-white" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-white flex items-center gap-2">
                  {language === "ar" ? "مقارنة وفرز المحطات المكررة" : "Duplicate Stations Comparison & Sorting"}
                  <Badge variant="secondary" className="bg-white/20 text-white border-0 text-xs font-normal">
                    {language === "ar" ? "سهولة الفرز والقرار" : "Easy Sorting & Decision"}
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-orange-100 text-xs mt-1">
                  {language === "ar"
                    ? "فحص الفروقات بين السجلين المتطابقين واختيار المحطة المعتمدة وحذف النسخة الزائدة بضغطة واحدة"
                    : "Inspect differences between duplicate records, keep the verified station, and delete the redundant record in one click"}
                </DialogDescription>
              </div>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="bg-white/10 rounded-lg p-2.5 backdrop-blur-sm flex items-center gap-2">
              <MapPin className="w-4 h-4 text-orange-200 shrink-0" />
              <div>
                <span className="text-orange-200 block text-[10px]">
                  {language === "ar" ? "المسافة الجغرافية بينهما:" : "Geographic Distance:"}
                </span>
                <span className="font-bold text-white">
                  {distM !== null
                    ? `${distM} ${language === "ar" ? "متر" : "m"} (${
                        distKm! < 0.1
                          ? language === "ar"
                            ? "تطابق تام"
                            : "Exact match"
                          : formatDistance(distKm!, language)
                      })`
                    : language === "ar"
                    ? "غير متوفر"
                    : "N/A"}
                </span>
              </div>
            </div>

            <div className="bg-white/10 rounded-lg p-2.5 backdrop-blur-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <div>
                <span className="text-orange-200 block text-[10px]">
                  {language === "ar" ? "سبب رصد التكرار:" : "Duplicate Reason:"}
                </span>
                <span className="font-bold text-white">
                  {stationA.name.trim() === stationB.name.trim()
                    ? language === "ar"
                      ? "تطابق تام في اسم المحطة"
                      : "Exact Station Name Match"
                    : distM !== null && distM < 50
                    ? language === "ar"
                      ? "تقارب جغرافي لصيق (< 50م)"
                      : "Close Proximity (< 50m)"
                    : language === "ar"
                    ? "تطابق أسماء وتقارب جغرافي"
                    : "Name Match & Close Proximity"}
                </span>
              </div>
            </div>

            <div className="bg-white/10 rounded-lg p-2.5 backdrop-blur-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-yellow-300 shrink-0" />
              <div>
                <span className="text-orange-200 block text-[10px]">
                  {language === "ar" ? "المحطة الأقدم (الأصلية):" : "Older Station (Primary):"}
                </span>
                <span className="font-bold text-white">
                  {isAOlder
                    ? language === "ar"
                      ? "المحطة (أ)"
                      : "Station (A)"
                    : language === "ar"
                    ? "المحطة (ب)"
                    : "Station (B)"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Smart Recommendation Banner */}
        <div className="bg-amber-100/70 border-b border-amber-200 px-5 py-2.5 flex items-center gap-2 text-xs text-amber-900">
          <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="font-semibold">
            {language === "ar" ? "توصية النظام الذكية:" : "Smart Recommendation:"}
          </span>
          <span>{smartRecommendation}</span>
        </div>

        {/* Side-by-Side Comparison Container */}
        <div className="p-5 max-h-[65vh] overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Card Station A */}
            <div
              className={`rounded-xl border-2 transition-all p-4 bg-white ${
                isAOlder ? "border-amber-300 shadow-sm" : "border-gray-200"
              }`}
            >
              <div className="flex items-center justify-between pb-3 border-b mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-amber-500 text-white font-black flex items-center justify-center text-sm">
                    {language === "ar" ? "أ" : "A"}
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 text-base">{stationA.name}</h4>
                    <span className="text-[11px] text-gray-500 font-mono">
                      ID: {String(stationA.id).slice(0, 8)}...
                    </span>
                  </div>
                </div>
                <Badge
                  className={
                    isAOlder
                      ? "bg-amber-100 text-amber-800 border-amber-300"
                      : "bg-gray-100 text-gray-700"
                  }
                >
                  {isAOlder
                    ? language === "ar"
                      ? "الأقدم تسجيلاً"
                      : "Oldest Record"
                    : language === "ar"
                    ? "نسخة أحدث"
                    : "Newer Copy"}
                </Badge>
              </div>

              {/* Station A Fields */}
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-gray-400" />
                    {language === "ar" ? "المنطقة والمدينة:" : "Region & City:"}
                  </span>
                  <span className="font-medium text-gray-900">
                    {stationA.region || (language === "ar" ? "غير محدد" : "Not specified")}
                  </span>
                </div>

                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">
                    {language === "ar" ? "الحي / الموقع الفرعي:" : "Sub-location / District:"}
                  </span>
                  <span className="font-medium text-gray-900">
                    {stationA.sub_region || (language === "ar" ? "غير محدد" : "Not specified")}
                  </span>
                </div>

                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Fuel className="w-3.5 h-3.5 text-gray-400" />
                    {language === "ar" ? "أنواع الوقود:" : "Fuel Types:"}
                  </span>
                  <span className={`font-semibold ${fuelsA ? "text-emerald-700" : "text-gray-400"}`}>
                    {fuelsA || (language === "ar" ? "غير مسجلة" : "Not recorded")}
                  </span>
                </div>

                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">{language === "ar" ? "الإحداثيات:" : "Coordinates:"}</span>
                  <span className="font-mono text-gray-800 dir-ltr text-[11px]">
                    {stationA.latitude?.toFixed(5)}, {stationA.longitude?.toFixed(5)}
                  </span>
                </div>

                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-gray-400" />
                    {language === "ar" ? "زاوية الاتجاه:" : "Heading:"}
                  </span>
                  <span className="font-mono text-gray-800">
                    {stationA.heading !== undefined ? `${stationA.heading}°` : "0°"}
                  </span>
                </div>

                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                    {language === "ar" ? "تاريخ الإضافة:" : "Date Added:"}
                  </span>
                  <span className="text-gray-700">{formatDate(stationA.created_at)}</span>
                </div>

                {infoA && (
                  <div className="py-1.5 bg-gray-50 p-2 rounded text-[11px] text-gray-600">
                    <span className="font-semibold block mb-0.5">
                      {language === "ar" ? "معلومات إضافية:" : "Additional Info:"}
                    </span>
                    {infoA}
                  </div>
                )}
              </div>

              {/* Action Buttons for Station A */}
              <div className="mt-4 pt-3 border-t space-y-2">
                {canDelete && (
                  <Button
                    onClick={() => {
                      onClose();
                      onDeleteStation(stationB); // احتفظ بـ A واحذف B
                    }}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 shadow-sm flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {language === "ar"
                      ? "الاحتفاظ بهذه المحطة (أ) وحذف المكررة (ب)"
                      : "Keep Station (A) & Delete Duplicate (B)"}
                  </Button>
                )}

                <div className="flex gap-2">
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onClose();
                        onEditStation?.(stationA);
                      }}
                      className="flex-1 text-xs text-blue-600 hover:bg-blue-50 border-blue-200"
                    >
                      <Edit className="w-3.5 h-3.5 ml-1" />
                      {language === "ar" ? "تعديل بيانات (أ)" : "Edit (A)"}
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onClose();
                        onDeleteStation(stationA);
                      }}
                      className="text-xs text-red-600 hover:bg-red-50 border-red-200"
                    >
                      <Trash2 className="w-3.5 h-3.5 ml-1" />
                      {language === "ar" ? "حذف (أ)" : "Delete (A)"}
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Card Station B */}
            <div
              className={`rounded-xl border-2 transition-all p-4 bg-white ${
                !isAOlder ? "border-amber-300 shadow-sm" : "border-gray-200"
              }`}
            >
              <div className="flex items-center justify-between pb-3 border-b mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-orange-500 text-white font-black flex items-center justify-center text-sm">
                    {language === "ar" ? "ب" : "B"}
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 text-base">{stationB.name}</h4>
                    <span className="text-[11px] text-gray-500 font-mono">
                      ID: {String(stationB.id).slice(0, 8)}...
                    </span>
                  </div>
                </div>
                <Badge
                  className={
                    !isAOlder
                      ? "bg-amber-100 text-amber-800 border-amber-300"
                      : "bg-gray-100 text-gray-700"
                  }
                >
                  {!isAOlder
                    ? language === "ar"
                      ? "الأقدم تسجيلاً"
                      : "Oldest Record"
                    : language === "ar"
                    ? "نسخة أحدث"
                    : "Newer Copy"}
                </Badge>
              </div>

              {/* Station B Fields */}
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-gray-400" />
                    {language === "ar" ? "المنطقة والمدينة:" : "Region & City:"}
                  </span>
                  <span className="font-medium text-gray-900">
                    {stationB.region || (language === "ar" ? "غير محدد" : "Not specified")}
                  </span>
                </div>

                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">
                    {language === "ar" ? "الحي / الموقع الفرعي:" : "Sub-location / District:"}
                  </span>
                  <span className="font-medium text-gray-900">
                    {stationB.sub_region || (language === "ar" ? "غير محدد" : "Not specified")}
                  </span>
                </div>

                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Fuel className="w-3.5 h-3.5 text-gray-400" />
                    {language === "ar" ? "أنواع الوقود:" : "Fuel Types:"}
                  </span>
                  <span className={`font-semibold ${fuelsB ? "text-emerald-700" : "text-gray-400"}`}>
                    {fuelsB || (language === "ar" ? "غير مسجلة" : "Not recorded")}
                  </span>
                </div>

                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">{language === "ar" ? "الإحداثيات:" : "Coordinates:"}</span>
                  <span className="font-mono text-gray-800 dir-ltr text-[11px]">
                    {stationB.latitude?.toFixed(5)}, {stationB.longitude?.toFixed(5)}
                  </span>
                </div>

                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-gray-400" />
                    {language === "ar" ? "زاوية الاتجاه:" : "Heading:"}
                  </span>
                  <span className="font-mono text-gray-800">
                    {stationB.heading !== undefined ? `${stationB.heading}°` : "0°"}
                  </span>
                </div>

                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                    {language === "ar" ? "تاريخ الإضافة:" : "Date Added:"}
                  </span>
                  <span className="text-gray-700">{formatDate(stationB.created_at)}</span>
                </div>

                {infoB && (
                  <div className="py-1.5 bg-gray-50 p-2 rounded text-[11px] text-gray-600">
                    <span className="font-semibold block mb-0.5">
                      {language === "ar" ? "معلومات إضافية:" : "Additional Info:"}
                    </span>
                    {infoB}
                  </div>
                )}
              </div>

              {/* Action Buttons for Station B */}
              <div className="mt-4 pt-3 border-t space-y-2">
                {canDelete && (
                  <Button
                    onClick={() => {
                      onClose();
                      onDeleteStation(stationA); // احتفظ بـ B واحذف A
                    }}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 shadow-sm flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {language === "ar"
                      ? "الاحتفاظ بهذه المحطة (ب) وحذف المكررة (أ)"
                      : "Keep Station (B) & Delete Duplicate (A)"}
                  </Button>
                )}

                <div className="flex gap-2">
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onClose();
                        onEditStation?.(stationB);
                      }}
                      className="flex-1 text-xs text-blue-600 hover:bg-blue-50 border-blue-200"
                    >
                      <Edit className="w-3.5 h-3.5 ml-1" />
                      {language === "ar" ? "تعديل بيانات (ب)" : "Edit (B)"}
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onClose();
                        onDeleteStation(stationB);
                      }}
                      className="text-xs text-red-600 hover:bg-red-50 border-red-200"
                    >
                      <Trash2 className="w-3.5 h-3.5 ml-1" />
                      {language === "ar" ? "حذف (ب)" : "Delete (B)"}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-white border-t border-gray-200 p-3.5 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose} className="text-gray-600 text-xs">
            {language === "ar" ? "إغلاق النافذة" : "Close Window"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default DuplicateComparisonModal;
