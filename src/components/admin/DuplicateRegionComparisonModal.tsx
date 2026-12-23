import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SaudiCity } from "@/types/station";
import {
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Edit,
  ArrowRightLeft,
  MapPin,
  Building2,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { calculateDistance, formatDistance } from "@/utils/distanceUtils";
import { supabase } from "@/integrations/supabase/client";

interface DuplicateRegionComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  regionA: SaudiCity | null;
  regionB: SaudiCity | null;
  onDeleteRegion: (region: SaudiCity) => void;
  onEditRegion?: (region: SaudiCity) => void;
  userRole?: string | null;
  userPermissions?: string[];
}

export const DuplicateRegionComparisonModal: React.FC<DuplicateRegionComparisonModalProps> = ({
  isOpen,
  onClose,
  regionA,
  regionB,
  onDeleteRegion,
  onEditRegion,
  userRole,
  userPermissions = [],
}) => {
  const [stationsCountA, setStationsCountA] = useState<number | null>(null);
  const [stationsCountB, setStationsCountB] = useState<number | null>(null);
  const [isLoadingStations, setIsLoadingStations] = useState(false);

  const canDelete = userRole === "owner" || userPermissions.includes("delete_region");
  const canEdit = userRole === "owner" || userPermissions.includes("edit_region");

  useEffect(() => {
    if (!isOpen || !regionA || !regionB) return;

    const fetchLinkedStations = async () => {
      setIsLoadingStations(true);
      try {
        const [resA, resB] = await Promise.all([
          supabase
            .from("stations")
            .select("id", { count: "exact", head: true })
            .eq("region", regionA.nameAr),
          supabase
            .from("stations")
            .select("id", { count: "exact", head: true })
            .eq("region", regionB.nameAr),
        ]);

        setStationsCountA(resA.count ?? 0);
        setStationsCountB(resB.count ?? 0);
      } catch (err) {
        console.error("Error fetching linked stations count:", err);
      } finally {
        setIsLoadingStations(false);
      }
    };

    fetchLinkedStations();
  }, [isOpen, regionA, regionB]);

  if (!regionA || !regionB) return null;

  // حساب المسافة بين النقطتين بالكيلومتر والمتر
  const distKm = calculateDistance(
    regionA.latitude,
    regionA.longitude,
    regionB.latitude,
    regionB.longitude
  );
  const distM = Math.round(distKm * 1000);

  // فحص الأقدمية
  const isAOlder = (regionA.id && regionB.id) ? Number(regionA.id) <= Number(regionB.id) : true;

  // صياغة التوصية الذكية
  let smartRecommendation = "";
  if (stationsCountA !== null && stationsCountB !== null) {
    if (stationsCountA > 0 && stationsCountB === 0) {
      smartRecommendation = `المنطقة (أ) تحتوي على ${stationsCountA} محطة نشطة مرتبطة بها، بينما المنطقة (ب) فارغة. يُنصح بشدة بالاحتفاظ بـ (أ).`;
    } else if (stationsCountB > 0 && stationsCountA === 0) {
      smartRecommendation = `المنطقة (ب) تحتوي على ${stationsCountB} محطة نشطة مرتبطة بها، بينما المنطقة (أ) فارغة. يُنصح بشدة بالاحتفاظ بـ (ب).`;
    } else if (stationsCountA > stationsCountB) {
      smartRecommendation = `المنطقة (أ) أكثر استخداماً (${stationsCountA} محطة مقابل ${stationsCountB} محطة في ب).`;
    } else if (stationsCountB > stationsCountA) {
      smartRecommendation = `المنطقة (ب) أكثر استخداماً (${stationsCountB} محطة مقابل ${stationsCountA} محطة في أ).`;
    } else if (isAOlder) {
      smartRecommendation = "المنطقة (أ) هي الأقدم تسجيلاً في قاعدة بيانات المناطق.";
    } else {
      smartRecommendation = "المنطقة (ب) هي الأقدم تسجيلاً في قاعدة بيانات المناطق.";
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden rtl bg-slate-50 border-orange-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-600 via-amber-600 to-noor-purple text-white p-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/20 rounded-xl backdrop-blur-sm">
              <ArrowRightLeft className="w-6 h-6 text-white" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-white flex items-center gap-2">
                مقارنة وفرز المناطق المكررة
                <Badge variant="secondary" className="bg-white/20 text-white border-0 text-xs font-normal">
                  فحص دقيق
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-orange-100 text-xs mt-1">
                مقارنة تفصيلية للمنطقتين المتطابقتين مع إحصائيات المحطات التابعة لاتخاذ قرار الحذف أو الاحتفاظ
              </DialogDescription>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="bg-white/10 rounded-lg p-2.5 backdrop-blur-sm flex items-center gap-2">
              <MapPin className="w-4 h-4 text-orange-200 shrink-0" />
              <div>
                <span className="text-orange-200 block text-[10px]">المسافة الجغرافية:</span>
                <span className="font-bold text-white">
                  {distKm < 0.1 ? "تطابق تام (0 متر)" : formatDistance(distKm, "ar")}
                </span>
              </div>
            </div>

            <div className="bg-white/10 rounded-lg p-2.5 backdrop-blur-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <div>
                <span className="text-orange-200 block text-[10px]">نوع التكرار:</span>
                <span className="font-bold text-white">
                  {regionA.nameAr.trim() === regionB.nameAr.trim()
                    ? "تطابق تام في الاسم العربي"
                    : distKm <= 5
                    ? "تقارب جغرافي شديد (نفس المدينة)"
                    : "تشابه في الأسماء والموقع"}
                </span>
              </div>
            </div>

            <div className="bg-white/10 rounded-lg p-2.5 backdrop-blur-sm flex items-center gap-2">
              <Building2 className="w-4 h-4 text-yellow-300 shrink-0" />
              <div>
                <span className="text-orange-200 block text-[10px]">المحطات التابعة:</span>
                <span className="font-bold text-white">
                  {isLoadingStations
                    ? "جاري الفحص..."
                    : `أ: ${stationsCountA ?? 0} | ب: ${stationsCountB ?? 0}`}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Smart Recommendation Banner */}
        {smartRecommendation && (
          <div className="bg-amber-100/70 border-b border-amber-200 px-5 py-2.5 flex items-center gap-2 text-xs text-amber-900">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-semibold">توصية النظام الذكية:</span>
            <span>{smartRecommendation}</span>
          </div>
        )}

        {/* Side-by-Side Cards */}
        <div className="p-5 max-h-[60vh] overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Region A */}
            <div className="rounded-xl border-2 border-amber-300 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between pb-3 border-b mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-amber-500 text-white font-black flex items-center justify-center text-sm">
                    أ
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 text-base">{regionA.nameAr}</h4>
                    <span className="text-[11px] text-gray-500">{regionA.nameEn}</span>
                  </div>
                </div>
                {regionA.id && (
                  <Badge variant="outline" className="text-[10px] font-mono text-gray-500">
                    ID: {regionA.id}
                  </Badge>
                )}
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">الاسم بالعربية:</span>
                  <span className="font-bold text-gray-900">{regionA.nameAr}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">الاسم بالإنجليزية:</span>
                  <span className="font-medium text-gray-700">{regionA.nameEn || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">الإحداثيات:</span>
                  <span className="font-mono text-gray-800 dir-ltr text-[11px]">
                    {regionA.latitude?.toFixed(4)}, {regionA.longitude?.toFixed(4)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-gray-400" /> المحطات المرتبطة:
                  </span>
                  <Badge className={stationsCountA && stationsCountA > 0 ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-600"}>
                    {isLoadingStations ? "جاري الحساب..." : `${stationsCountA ?? 0} محطة`}
                  </Badge>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t space-y-2">
                {canDelete && (
                  <Button
                    onClick={() => {
                      onClose();
                      onDeleteRegion(regionB); // احتفظ بـ A واحذف B
                    }}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 shadow-sm flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    الاحتفاظ بالمنطقة (أ) وحذف المكررة (ب)
                  </Button>
                )}

                <div className="flex gap-2">
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onClose();
                        onEditRegion?.(regionA);
                      }}
                      className="flex-1 text-xs text-blue-600 hover:bg-blue-50 border-blue-200"
                    >
                      <Edit className="w-3.5 h-3.5 ml-1" />
                      تعديل (أ)
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onClose();
                        onDeleteRegion(regionA);
                      }}
                      className="text-xs text-red-600 hover:bg-red-50 border-red-200"
                    >
                      <Trash2 className="w-3.5 h-3.5 ml-1" />
                      حذف (أ)
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Region B */}
            <div className="rounded-xl border-2 border-orange-300 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between pb-3 border-b mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-orange-500 text-white font-black flex items-center justify-center text-sm">
                    ب
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 text-base">{regionB.nameAr}</h4>
                    <span className="text-[11px] text-gray-500">{regionB.nameEn}</span>
                  </div>
                </div>
                {regionB.id && (
                  <Badge variant="outline" className="text-[10px] font-mono text-gray-500">
                    ID: {regionB.id}
                  </Badge>
                )}
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">الاسم بالعربية:</span>
                  <span className="font-bold text-gray-900">{regionB.nameAr}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">الاسم بالإنجليزية:</span>
                  <span className="font-medium text-gray-700">{regionB.nameEn || "-"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">الإحداثيات:</span>
                  <span className="font-mono text-gray-800 dir-ltr text-[11px]">
                    {regionB.latitude?.toFixed(4)}, {regionB.longitude?.toFixed(4)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-gray-400" /> المحطات المرتبطة:
                  </span>
                  <Badge className={stationsCountB && stationsCountB > 0 ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-600"}>
                    {isLoadingStations ? "جاري الحساب..." : `${stationsCountB ?? 0} محطة`}
                  </Badge>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t space-y-2">
                {canDelete && (
                  <Button
                    onClick={() => {
                      onClose();
                      onDeleteRegion(regionA); // احتفظ بـ B واحذف A
                    }}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 shadow-sm flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    الاحتفاظ بالمنطقة (ب) وحذف المكررة (أ)
                  </Button>
                )}

                <div className="flex gap-2">
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onClose();
                        onEditRegion?.(regionB);
                      }}
                      className="flex-1 text-xs text-blue-600 hover:bg-blue-50 border-blue-200"
                    >
                      <Edit className="w-3.5 h-3.5 ml-1" />
                      تعديل (ب)
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onClose();
                        onDeleteRegion(regionB);
                      }}
                      className="text-xs text-red-600 hover:bg-red-50 border-red-200"
                    >
                      <Trash2 className="w-3.5 h-3.5 ml-1" />
                      حذف (ب)
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-white border-t border-gray-200 p-3.5 flex justify-end">
          <Button variant="ghost" size="sm" onClick={onClose} className="text-gray-600 text-xs">
            إغلاق النافذة
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default DuplicateRegionComparisonModal;
