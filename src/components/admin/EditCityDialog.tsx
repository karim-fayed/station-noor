import React, { useState, useEffect } from "react";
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
import { useToast } from "@/hooks/use-toast";
import { SaudiCity } from "@/types/station";
import { supabase } from "@/integrations/supabase/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Building2,
  Compass,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import {
  SAUDI_ADMINISTRATIVE_REGIONS,
  detectAdminRegionByCoords,
  getDistrictsForCity,
  inferAdminRegion,
  saveCustomCityDistricts,
} from "@/constants/saudiHierarchy";

interface EditCityDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCityUpdated: (city: SaudiCity) => void;
  city: SaudiCity;
}

const EditCityDialog = ({
  isOpen,
  onClose,
  onCityUpdated,
  city,
}: EditCityDialogProps) => {
  const [nameAr, setNameAr] = useState(city.nameAr || "");
  const [nameEn, setNameEn] = useState(city.nameEn || "");
  const [administrativeRegion, setAdministrativeRegion] = useState(
    city.administrative_region ||
      inferAdminRegion(city.nameAr, city.latitude, city.longitude) ||
      ""
  );
  const [districts, setDistricts] = useState<string[]>(() => getDistrictsForCity(city.nameAr));
  const [newDistrict, setNewDistrict] = useState("");
  const [latitude, setLatitude] = useState(city.latitude?.toString() || "");
  const [longitude, setLongitude] = useState(city.longitude?.toString() || "");
  const [isLoading, setIsLoading] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const { toast } = useToast();

  // تحديث الحقول عند تغيير المدينة
  useEffect(() => {
    setNameAr(city.nameAr || "");
    setNameEn(city.nameEn || "");
    setAdministrativeRegion(
      city.administrative_region ||
        inferAdminRegion(city.nameAr, city.latitude, city.longitude) ||
        ""
    );
    setDistricts(getDistrictsForCity(city.nameAr));
    setNewDistrict("");
    setLatitude(city.latitude?.toString() || "");
    setLongitude(city.longitude?.toString() || "");
  }, [city]);

  // التحقق من صلاحيات المستخدم
  useEffect(() => {
    const checkOwnerRole = async () => {
      const { checkUserPermission } = await import("@/utils/securityUtils");
      const hasPermission = await checkUserPermission("owner");
      setIsOwner(hasPermission);
    };
    checkOwnerRole();
  }, []);

  const handleAddDistrict = () => {
    const trimmed = newDistrict.trim();
    if (!trimmed) return;
    if (!districts.includes(trimmed)) {
      setDistricts((prev) => [...prev, trimmed]);
    }
    setNewDistrict("");
  };

  const handleRemoveDistrict = (dist: string) => {
    setDistricts((prev) => prev.filter((d) => d !== dist));
  };

  // جلب الإحداثيات الصحيحة تلقائياً عبر Nominatim (OSM) + Mapbox Geocoding كبديل
  const handleSmartGeocode = async () => {
    const queryName = (nameAr || nameEn || "").trim();
    if (!queryName) {
      toast({
        title: "أدخل اسم المدينة أولاً",
        description: "يرجى كتابة اسم المدينة بالعربية أو الإنجليزية لجلب إحداثياتها.",
        variant: "destructive",
      });
      return;
    }

    setIsGeocoding(true);
    try {
      const searchParts = [queryName, administrativeRegion, "Saudi Arabia"].filter(Boolean).join(", ");
      const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=sa&limit=3&q=${encodeURIComponent(
        searchParts
      )}`;

      let foundLat: number | null = null;
      let foundLng: number | null = null;
      let displayLabel = "";

      const res = await fetch(nominatimUrl, {
        headers: { "Accept-Language": "ar,en" },
      });

      if (res.ok) {
        const items = (await res.json()) as Array<{
          lat: string;
          lon: string;
          display_name?: string;
        }>;
        if (items && items.length > 0) {
          foundLat = Number(parseFloat(items[0].lat).toFixed(6));
          foundLng = Number(parseFloat(items[0].lon).toFixed(6));
          displayLabel = items[0].display_name || queryName;
        }
      }

      // بديل عبر Mapbox Geocoding إذا لم يُعثر على نتيجة
      if ((foundLat === null || foundLng === null) && import.meta.env.VITE_MAPBOX_TOKEN) {
        const mbUrl = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
          `${queryName} ${administrativeRegion || ""}`
        )}.json?country=sa&limit=1&language=ar&access_token=${import.meta.env.VITE_MAPBOX_TOKEN}`;
        const mbRes = await fetch(mbUrl);
        if (mbRes.ok) {
          const mbData = await mbRes.json();
          const feat = mbData?.features?.[0];
          if (feat?.center?.length >= 2) {
            foundLng = Number(Number(feat.center[0]).toFixed(6));
            foundLat = Number(Number(feat.center[1]).toFixed(6));
            displayLabel = feat.place_name || queryName;
          }
        }
      }

      if (foundLat === null || foundLng === null || Number.isNaN(foundLat) || Number.isNaN(foundLng)) {
        toast({
          title: "لم يتم العثور على إحداثيات مطابقة",
          description: "تحقق من اسم المدينة أو أدخل الإحداثيات يدوياً.",
          variant: "destructive",
        });
        return;
      }

      setLatitude(String(foundLat));
      setLongitude(String(foundLng));

      // تحديث المنطقة الإدارية تلقائياً من الإحداثيات
      const detectedAdmin = detectAdminRegionByCoords(foundLat, foundLng);
      if (detectedAdmin) {
        setAdministrativeRegion(detectedAdmin);
      }

      toast({
        title: "تم جلب الإحداثيات بدقة",
        description: `${displayLabel} (${foundLat}, ${foundLng})`,
      });
    } catch (err) {
      console.error("Smart geocode error:", err);
      toast({
        title: "تعذر الاتصال بخدمة الإحداثيات",
        description: "يرجى المحاولة لاحقاً أو إدخال خط العرض والطول يدوياً.",
        variant: "destructive",
      });
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nameAr || !nameEn || !latitude || !longitude) {
      toast({
        title: "بيانات غير مكتملة",
        description: "يرجى إدخال جميع البيانات المطلوبة",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);

      if (!isOwner) {
        toast({
          title: "غير مصرح",
          description: "ليس لديك صلاحية لتعديل المناطق. يرجى تسجيل الدخول كمالك.",
          variant: "destructive",
        });
        onClose();
        return;
      }

      const { data: cityData, error: cityError } = await supabase
        .from("cities")
        .select("id")
        .eq("name_ar", city.nameAr)
        .eq("name_en", city.nameEn)
        .single();

      if (cityError) {
        console.error("خطأ في الحصول على معرف المدينة:", cityError);
        throw new Error("فشل في العثور على المدينة في قاعدة البيانات");
      }

      const updatePayload: Record<string, any> = {
        name_ar: nameAr,
        name_en: nameEn,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
      };
      if (administrativeRegion) {
        updatePayload.administrative_region = administrativeRegion;
      }

      let { error } = await supabase
        .from("cities")
        .update(updatePayload)
        .eq("id", cityData.id);

      if (error && administrativeRegion && /administrative_region/i.test(error.message || "")) {
        delete updatePayload.administrative_region;
        const retry = await supabase.from("cities").update(updatePayload).eq("id", cityData.id);
        error = retry.error;
      }

      if (error) {
        console.error("خطأ في تحديث المدينة:", error);
        throw error;
      }

      saveCustomCityDistricts(nameAr, districts);
      onClose();

      toast({
        title: "تم التعديل بنجاح",
        description: `تم تعديل مدينة ${nameAr} بنجاح`,
        variant: "default",
      });

      onCityUpdated({
        nameAr,
        nameEn,
        administrative_region: administrativeRegion || undefined,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        zoom: city.zoom || 10,
      });
    } catch (error: any) {
      console.error("خطأ في تعديل المدينة:", error);
      toast({
        title: "خطأ في تعديل المدينة",
        description: error.message || "حدث خطأ أثناء تعديل المدينة",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="rtl max-w-lg w-[95vw] max-h-[90vh] p-0 overflow-hidden rounded-2xl border border-purple-100 shadow-2xl bg-white flex flex-col">
        {/* Header بتدرج هوية نور خوي */}
        <DialogHeader className="bg-gradient-to-r from-noor-purple via-purple-700 to-noor-orange px-5 py-4 text-white text-right shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/15 backdrop-blur-sm">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold text-white">
                تعديل المدينة والمناطق التابعة
              </DialogTitle>
              <DialogDescription className="text-xs text-white/85 mt-0.5">
                ربط المدينة بالمنطقة الإدارية وضبط الإحداثيات والأحياء التابعة لها
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* 1. المنطقة الإدارية */}
          <div className="space-y-1.5">
            <Label htmlFor="adminRegion" className="text-xs font-bold text-slate-700">
              المنطقة الإدارية (الإمارة)
            </Label>
            <Select value={administrativeRegion} onValueChange={setAdministrativeRegion}>
              <SelectTrigger id="adminRegion" className="w-full h-9 text-xs bg-purple-50/40 border-purple-200">
                <SelectValue placeholder="اختر المنطقة الإدارية (مثل: منطقة عسير)" />
              </SelectTrigger>
              <SelectContent className="max-h-[260px]">
                {SAUDI_ADMINISTRATIVE_REGIONS.map((reg) => (
                  <SelectItem key={reg.id} value={reg.nameAr} className="text-xs">
                    {reg.nameAr}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 2. الاسم بالعربية والإنجليزية */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="nameAr" className="text-xs font-bold text-slate-700">
                الاسم بالعربية *
              </Label>
              <Input
                id="nameAr"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder="مثال: أبها"
                className="h-9 text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nameEn" className="text-xs font-bold text-slate-700">
                الاسم بالإنجليزية *
              </Label>
              <Input
                id="nameEn"
                dir="ltr"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="Example: Abha"
                className="h-9 text-xs text-left"
                required
              />
            </div>
          </div>

          {/* 3. الإحداثيات الذكية */}
          <div className="rounded-xl border border-purple-100 bg-gradient-to-br from-purple-50/60 via-white to-orange-50/40 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-noor-purple">
                <Compass className="h-4 w-4 text-noor-orange" />
                <span>الإحداثيات الجغرافية</span>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={handleSmartGeocode}
                disabled={isGeocoding}
                className="h-8 px-3 text-xs font-bold bg-gradient-to-r from-noor-purple to-noor-orange text-white hover:opacity-95 shadow-xs gap-1.5"
              >
                {isGeocoding ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>جاري الجلب...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>جلب الإحداثيات تلقائياً</span>
                  </>
                )}
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="latitude" className="text-[11px] font-semibold text-slate-600">
                  خط العرض (Latitude) *
                </Label>
                <Input
                  id="latitude"
                  dir="ltr"
                  type="number"
                  step="0.000001"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="18.216400"
                  className="h-9 text-xs font-mono text-left bg-white"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="longitude" className="text-[11px] font-semibold text-slate-600">
                  خط الطول (Longitude) *
                </Label>
                <Input
                  id="longitude"
                  dir="ltr"
                  type="number"
                  step="0.000001"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="42.505300"
                  className="h-9 text-xs font-mono text-left bg-white"
                  required
                />
              </div>
            </div>

            {latitude && longitude && (
              <a
                href={`https://www.google.com/maps?q=${latitude},${longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-purple-700 hover:text-noor-orange font-medium transition-colors"
              >
                <MapPin className="h-3 w-3" />
                <span>معاينة الموقع على خرائط Google</span>
              </a>
            )}
          </div>

          {/* 4. المناطق / الأحياء التابعة */}
          <div className="space-y-2 pt-1 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <Label htmlFor="newDistrict" className="text-xs font-bold text-slate-700">
                المناطق / الأحياء التابعة لهذه المدينة
              </Label>
              <span className="text-[11px] text-slate-400 font-medium">
                {districts.length} منطقة تابعة
              </span>
            </div>

            <div className="flex gap-2">
              <Input
                id="newDistrict"
                value={newDistrict}
                onChange={(e) => setNewDistrict(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddDistrict();
                  }
                }}
                placeholder="أضف منطقة/حي تابع (مثال: المنسك)"
                className="h-9 text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddDistrict}
                className="h-9 shrink-0 border-purple-200 text-noor-purple hover:bg-purple-50 font-semibold"
              >
                <Plus className="h-3.5 w-3.5 ml-1" />
                إضافة
              </Button>
            </div>

            {districts.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1 max-h-28 overflow-y-auto p-2 rounded-lg bg-slate-50/80 border border-slate-100">
                {districts.map((dist) => (
                  <Badge
                    key={dist}
                    variant="outline"
                    className="text-[11px] bg-white text-noor-purple border-purple-200 flex items-center gap-1 pr-2 pl-1 py-0.5 shadow-2xs"
                  >
                    <span>{dist}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDistrict(dist)}
                      className="hover:bg-purple-100 rounded-full p-0.5 transition-colors"
                      aria-label={`حذف ${dist}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <DialogFooter className="pt-3 border-t border-slate-100 gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
              className="h-9 text-xs"
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="h-9 text-xs font-bold bg-gradient-to-r from-noor-purple to-noor-orange text-white hover:opacity-95 px-5"
            >
              {isLoading ? "جاري الحفظ..." : "حفظ التعديلات"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditCityDialog;
