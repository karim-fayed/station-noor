import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import SecureInput from "@/components/security/SecureInput";
import { useSecureBilingualText, useSecureCoordinates } from "@/hooks/useSecureInput";
import { useToast } from "@/hooks/use-toast";
import { SaudiCity } from "@/types/station";

import { addCity } from "@/services/cityService";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle, Info } from "lucide-react";
import DuplicateDetectionService from "@/services/duplicateDetectionService";
import { useLanguage } from "@/i18n/LanguageContext";

interface AddCityDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCityAdded: (city: SaudiCity) => void;
}

const AddCityDialog = ({
  isOpen,
  onClose,
  onCityAdded,
}: AddCityDialogProps) => {
  // استخدام المدخلات الآمنة
  const bilingualNames = useSecureBilingualText("", "");
  const coordinates = useSecureCoordinates(0, 0);
  const [isLoading, setIsLoading] = useState(false);
  const [duplicateCheck, setDuplicateCheck] = useState<any>(null);
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);
  const { toast } = useToast();
  const { t } = useLanguage();

  // فحص التكرار عند تغيير البيانات
  const checkForDuplicates = async () => {
    if (!bilingualNames.arabic.sanitizedValue ||
      !bilingualNames.english.sanitizedValue ||
      !coordinates.isValidSaudiCoordinates) {
      setDuplicateCheck(null);
      return;
    }

    setIsCheckingDuplicate(true);

    try {
      const result = await DuplicateDetectionService.checkSingleRegionDuplicate({
        nameAr: bilingualNames.arabic.sanitizedValue,
        nameEn: bilingualNames.english.sanitizedValue,
        latitude: coordinates.getCoordinates().lat,
        longitude: coordinates.getCoordinates().lng
      });

      setDuplicateCheck(result);
    } catch (error) {
      console.error('خطأ في فحص التكرار:', error);
    } finally {
      setIsCheckingDuplicate(false);
    }
  };

  // فحص التكرار عند تغيير البيانات
  React.useEffect(() => {
    const timeoutId = setTimeout(() => {
      checkForDuplicates();
    }, 1000); // تأخير لتجنب الفحص المتكرر

    return () => clearTimeout(timeoutId);
  }, [
    bilingualNames.arabic.sanitizedValue,
    bilingualNames.english.sanitizedValue,
    coordinates.latitude.sanitizedValue,
    coordinates.longitude.sanitizedValue
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // التحقق من صحة البيانات الآمنة
    if (!bilingualNames.isValid) {
      toast({
        title: "بيانات غير صحيحة",
        description: "يرجى التأكد من صحة الأسماء المدخلة",
        variant: "destructive",
      });
      return;
    }

    if (!coordinates.isValidSaudiCoordinates) {
      toast({
        title: "إحداثيات غير صحيحة",
        description: "يرجى إدخال إحداثيات صحيحة داخل المملكة العربية السعودية",
        variant: "destructive",
      });
      return;
    }

    // التحقق من وجود مخالفات أمنية
    if (bilingualNames.hasAnyViolation) {
      toast({
        title: "تحذير أمني",
        description: "تم اكتشاف محتوى خطير في البيانات المدخلة",
        variant: "destructive",
      });
      return;
    }

    // فحص التكرار قبل الإضافة
    if (duplicateCheck && duplicateCheck.isDuplicate) {
      toast({
        title: "منطقة مكررة",
        description: duplicateCheck.message,
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);

      // التحقق من صلاحيات المستخدم ديناميكياً
      const { checkUserPermission } = await import("@/utils/securityUtils");
      const isAdmin = await checkUserPermission('admin');
      const isOwner = await checkUserPermission('owner');

      // إنشاء كائن المدينة الجديدة من البيانات الآمنة
      const coords = coordinates.getCoordinates();
      const newCity: SaudiCity = {
        nameAr: bilingualNames.arabic.sanitizedValue,
        nameEn: bilingualNames.english.sanitizedValue,
        latitude: coords.lat,
        longitude: coords.lng,
      };

      // إذا لم يكن المستخدم مشرفًا أو مالكًا، نضيف المدينة محليًا فقط
      if (!isAdmin && !isOwner) {
        // إغلاق النافذة
        onClose();

        // إظهار رسالة
        toast({
          title: "إضافة محلية فقط",
          description: "تم إضافة المنطقة محليًا فقط لأنك لا تملك صلاحيات كافية.",
          variant: "destructive",
          duration: 6000,
        });

        // استدعاء دالة رد النداء مع المدينة الجديدة
        onCityAdded(newCity);

        setIsLoading(false);
        return;
      }

      // محاولة إضافة المدينة إلى قاعدة البيانات
      try {
        // استدعاء خدمة إضافة المدينة
        const addedCity = await addCity({
          name_ar: bilingualNames.arabic.sanitizedValue,
          name_en: bilingualNames.english.sanitizedValue,
          latitude: coordinates.getCoordinates().lat,
          longitude: coordinates.getCoordinates().lng,
          zoom: 10, // قيمة افتراضية للتكبير
        });

        // إغلاق النافذة الحالية
        onClose();

        // التحقق مما إذا كانت المدينة أضيفت إلى قاعدة البيانات أو محليًا
        const coords = coordinates.getCoordinates();
        const isLocalAdd = addedCity.nameAr === bilingualNames.arabic.sanitizedValue &&
          addedCity.nameEn === bilingualNames.english.sanitizedValue &&
          addedCity.latitude === coords.lat &&
          addedCity.longitude === coords.lng;

        if (isLocalAdd) {
          // إظهار رسالة للإضافة المحلية
          toast({
            title: "تم الإضافة محليًا",
            description: `تمت إضافة مدينة ${bilingualNames.arabic.sanitizedValue} محليًا فقط. ستكون متاحة في هذه الجلسة فقط.`,
            variant: "destructive",
            duration: 6000,
          });
        } else {
          // عرض رسالة نجاح للإضافة إلى قاعدة البيانات
          toast({
            title: "تمت الإضافة بنجاح",
            description: `تمت إضافة مدينة ${bilingualNames.arabic.sanitizedValue} بنجاح إلى قاعدة البيانات`,
            variant: "default",
          });
        }

        // استدعاء دالة رد النداء مع المدينة المضافة
        onCityAdded(addedCity);

      } catch (error) {
        console.error("خطأ في إضافة المدينة:", error);

        // إذا كان الخطأ متعلق بالصلاحيات
        if (error.message && (
          error.message.includes("Forbidden") ||
          error.message.includes("Unauthorized") ||
          error.message.includes("صلاحية") ||
          error.message.includes("row-level security") ||
          error.message.includes("RLS")
        )) {
          // إغلاق النافذة الحالية
          onClose();

          // إظهار رسالة
          toast({
            title: "تم الإضافة محليًا",
            description: "تعذر إضافة المنطقة إلى قاعدة البيانات بسبب مشكلة في الصلاحيات. تم إضافتها محليًا فقط.",
            variant: "destructive",
            duration: 6000,
          });

          // استدعاء دالة رد النداء مع المدينة الجديدة
          onCityAdded(newCity);
        } else {
          // إظهار رسالة خطأ عامة
          toast({
            title: "خطأ في إضافة المدينة",
            description: error.message || "حدث خطأ أثناء إضافة المدينة الجديدة",
            variant: "destructive",
          });
        }
      }

      // إعادة تعيين الحقول الآمنة
      bilingualNames.arabic.reset();
      bilingualNames.english.reset();
      coordinates.latitude.reset();
      coordinates.longitude.reset();

      // إغلاق النافذة المنبثقة
      onClose();

      // عرض رسالة نجاح
      toast({
        title: "تمت الإضافة بنجاح",
        description: `تمت إضافة مدينة ${bilingualNames.arabic.sanitizedValue} بنجاح إلى قاعدة البيانات`,
      });

      // إعادة تعيين الحقول الآمنة
      bilingualNames.arabic.reset();
      bilingualNames.english.reset();
      coordinates.latitude.reset();
      coordinates.longitude.reset();
    } catch (error) {
      console.error("Error adding city:", error);
      toast({
        title: "خطأ في إضافة المدينة",
        description: (error as Error).message || "حدث خطأ أثناء إضافة المدينة الجديدة",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="rtl max-w-md">
        <DialogHeader>
          <DialogTitle className="text-noor-purple text-lg">{t('dashboard', 'addNewRegionTitle')}</DialogTitle>
          <DialogDescription className="mt-2">
            {t('dashboard', 'addNewRegionDesc')}
          </DialogDescription>
          <div className="bg-purple-50 p-3 rounded-md border border-purple-200 mt-3 mb-3">
            <div className="text-purple-800 font-bold">{t('dashboard', 'dbAddTitle')}</div>
            <div className="text-purple-700 text-sm font-medium mt-1">
              {t('dashboard', 'dbAddDesc')}
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <SecureInput
            label={t('dashboard', 'regionNameAr')}
            placeholder="مثال: الرياض"
            value={bilingualNames.arabic.value}
            onChange={(value) => bilingualNames.arabic.handleDirectChange(value)}
            onBlur={bilingualNames.arabic.handleBlur}
            maxLength={100}
            allowedChars={/^[\u0600-\u06FF\s\u0660-\u0669]+$/}
            required={true}
            showSecurityStatus={true}
            showErrors={true}
          />

          <SecureInput
            label={t('dashboard', 'regionNameEn')}
            placeholder="مثال: Riyadh"
            value={bilingualNames.english.value}
            onChange={(value) => bilingualNames.english.handleDirectChange(value)}
            onBlur={bilingualNames.english.handleBlur}
            maxLength={100}
            allowedChars={/^[a-zA-Z\s]+$/}
            required={true}
            showSecurityStatus={true}
            showErrors={true}
          />

          <div className="grid grid-cols-2 gap-4">
            <SecureInput
              label={t('dashboard', 'latitude')}
              type="coordinates"
              placeholder="مثال: 24.774265"
              value={coordinates.latitude.value}
              onChange={(value) => coordinates.latitude.handleDirectChange(value)}
              onBlur={coordinates.latitude.handleBlur}
              maxLength={20}
              allowedChars={/^-?\d*\.?\d*$/}
              required={true}
              showSecurityStatus={true}
              showErrors={true}
            />

            <SecureInput
              label={t('dashboard', 'longitude')}
              type="coordinates"
              placeholder="مثال: 46.738586"
              value={coordinates.longitude.value}
              onChange={(value) => coordinates.longitude.handleDirectChange(value)}
              onBlur={coordinates.longitude.handleBlur}
              maxLength={20}
              allowedChars={/^-?\d*\.?\d*$/}
              required={true}
              showSecurityStatus={true}
              showErrors={true}
            />
          </div>

          {/* تحذير إضافي للإحداثيات */}
          {!coordinates.isValidSaudiCoordinates && (coordinates.latitude.value || coordinates.longitude.value) && (
            <Alert className="border-yellow-200 bg-yellow-50">
              <AlertTriangle className="h-4 w-4 text-yellow-600" />
              <AlertDescription className="text-yellow-700">
                {t('dashboard', 'saudiBoundsError')}
              </AlertDescription>
            </Alert>
          )}

          {/* فحص التكرار */}
          {isCheckingDuplicate && (
            <Alert className="border-blue-200 bg-blue-50">
              <div className="flex items-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-blue-500"></div>
                <span className="text-blue-700">{t('dashboard', 'checkingDuplicates')}</span>
              </div>
            </Alert>
          )}

          {/* نتيجة فحص التكرار */}
          {duplicateCheck && !isCheckingDuplicate && (
            <Alert className={duplicateCheck.isDuplicate ? "border-red-200 bg-red-50" : "border-green-200 bg-green-50"}>
              {duplicateCheck.isDuplicate ? (
                <AlertTriangle className="h-4 w-4 text-red-600" />
              ) : (
                <Info className="h-4 w-4 text-green-600" />
              )}
              <AlertDescription className={duplicateCheck.isDuplicate ? "text-red-700" : "text-green-700"}>
                {duplicateCheck.isDuplicate ? (
                  <div className="space-y-2">
                    <div className="font-medium">⚠️ {t('dashboard', 'duplicateFound')}</div>
                    <div>{duplicateCheck.message}</div>
                    {duplicateCheck.existingRegion && (
                      <div className="text-sm">
                        المنطقة الموجودة: {duplicateCheck.existingRegion.name} ({duplicateCheck.existingRegion.nameEn})
                      </div>
                    )}
                    {duplicateCheck.existingRegion && (
                      <div className="mt-2">
                        <div className="text-sm font-medium">اقتراحات أسماء بديلة:</div>
                        <div className="text-sm">
                          {DuplicateDetectionService.suggestAlternativeNames(
                            bilingualNames.arabic.sanitizedValue,
                            duplicateCheck.existingRegion
                          ).join(' • ')}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  t('dashboard', 'noDuplicates')
                )}
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter className="flex gap-2 justify-end mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
            >
              {t('common', 'cancel')}
            </Button>
            <Button
              type="submit"
              className="bg-purple-700 hover:bg-purple-800 text-white font-medium"
              disabled={isLoading}
            >
              {isLoading ? t('common', 'loading') : t('dashboard', 'addRegionToDb')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AddCityDialog;
