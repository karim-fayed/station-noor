import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { GasStation } from "@/types/station";
import { AlertTriangle, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/i18n/LanguageContext";
import ApprovalCodeDialog from "./ApprovalCodeDialog";

interface DuplicateStationDialogProps {
  isOpen: boolean;
  duplicateStation: GasStation | null;
  onClose: () => void;
  onDelete: (id: string, approvalCode?: string, supervisorId?: string) => Promise<void>;
  onContinueAnyway: () => void;
}

const DuplicateStationDialog: React.FC<DuplicateStationDialogProps> = ({
  isOpen,
  duplicateStation,
  onClose,
  onDelete,
  onContinueAnyway,
}) => {
  const { language } = useLanguage();
  const [isOwner, setIsOwner] = useState(false);
  const [showApprovalDialog, setShowApprovalDialog] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // التحقق من صلاحيات المستخدم
  useEffect(() => {
    const checkUserRole = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          setIsOwner(false);
          setIsLoading(false);
          return;
        }

        const { data: userData, error } = await supabase
          .from('admin_users')
          .select('role')
          .eq('id', session.user.id)
          .single();

        if (error || !userData) {
          setIsOwner(false);
        } else {
          setIsOwner(userData.role === 'owner');
        }
      } catch (error) {
        console.error('Error checking user permissions:', error);
        setIsOwner(false);
      } finally {
        setIsLoading(false);
      }
    };

    if (isOpen) {
      checkUserRole();
    }
  }, [isOpen]);

  if (!duplicateStation) return null;

  // تنسيق الإحداثيات
  const formatCoordinates = (lat: number, lng: number) => {
    return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  };

  const handleDelete = () => {
    if (isOwner) {
      // المالك يمكنه الحذف مباشرة
      onDelete(duplicateStation.id);
      onClose();
    } else {
      // المستخدمين الآخرين يحتاجون رقم اعتماد
      setShowApprovalDialog(true);
    }
  };

  const handleApprovalConfirm = async (approvalCode: string, supervisorId: string) => {
    await onDelete(duplicateStation.id, approvalCode, supervisorId);
    setShowApprovalDialog(false);
    onClose();
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className={`max-w-xl ${language === "ar" ? "rtl" : "ltr"}`}>
          <DialogHeader>
            <DialogTitle className="text-amber-600 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              {language === "ar" ? "تم العثور على محطة مكررة" : "Duplicate Station Detected"}
            </DialogTitle>
            <DialogDescription>
              {language === "ar"
                ? "هناك محطة موجودة بالفعل بنفس الاسم أو في نفس الموقع الجغرافي تقريبًا."
                : "A station already exists with the same name or in roughly the same geographic location."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 my-4">
            <div className="bg-amber-50 p-4 rounded-md border border-amber-200">
              <h3 className="font-bold text-amber-800 mb-2">
                {language === "ar" ? "تفاصيل المحطة الموجودة:" : "Existing Station Details:"}
              </h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="font-medium">{language === "ar" ? "الاسم:" : "Name:"}</div>
                <div>{duplicateStation.name}</div>

                <div className="font-medium">{language === "ar" ? "المنطقة:" : "Region:"}</div>
                <div>{duplicateStation.region}</div>

                <div className="font-medium">{language === "ar" ? "الموقع الفرعي:" : "Sub-location:"}</div>
                <div>{duplicateStation.sub_region || '-'}</div>

                <div className="font-medium">{language === "ar" ? "الإحداثيات:" : "Coordinates:"}</div>
                <div>{formatCoordinates(duplicateStation.latitude, duplicateStation.longitude)}</div>

                <div className="font-medium">{language === "ar" ? "أنواع الوقود:" : "Fuel Types:"}</div>
                <div>{duplicateStation.fuel_types || '-'}</div>

                {duplicateStation.additional_info && (
                  <>
                    <div className="font-medium">{language === "ar" ? "معلومات إضافية:" : "Additional Info:"}</div>
                    <div>{duplicateStation.additional_info}</div>
                  </>
                )}

                {duplicateStation.distance_meters !== undefined && (
                  <>
                    <div className="font-medium">{language === "ar" ? "المسافة بين المحطتين:" : "Distance between stations:"}</div>
                    <div>
                      {duplicateStation.distance_meters < 1000
                        ? `${Math.round(duplicateStation.distance_meters)} ${language === "ar" ? "متر" : "m"}`
                        : `${(duplicateStation.distance_meters / 1000).toFixed(2)} ${language === "ar" ? "كم" : "km"}`}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="flex flex-col sm:flex-row gap-2 sm:justify-between">
            <Button
              variant="destructive"
              className="flex items-center gap-2"
              onClick={handleDelete}
              disabled={isLoading}
            >
              <Trash2 className="h-4 w-4" />
              {isOwner
                ? (language === "ar" ? "حذف المحطة الموجودة" : "Delete Existing Station")
                : (language === "ar" ? "حذف برقم الاعتماد" : "Delete with Approval Code")}
            </Button>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={onClose}
              >
                {language === "ar" ? "إلغاء" : "Cancel"}
              </Button>
              <Button
                variant="default"
                className="bg-amber-600 hover:bg-amber-700"
                onClick={() => {
                  onContinueAnyway();
                  onClose(); // إغلاق النافذة بعد المتابعة
                }}
              >
                {language === "ar" ? "المتابعة على أي حال" : "Continue Anyway"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ApprovalCodeDialog
        open={showApprovalDialog}
        onClose={() => setShowApprovalDialog(false)}
        onApprove={handleApprovalConfirm}
        title={language === "ar" ? "تأكيد حذف المحطة المكررة" : "Confirm Duplicate Station Deletion"}
        description={
          language === "ar"
            ? `هذه العملية تتطلب رقم اعتماد من المشرف. سيتم حذف المحطة: ${duplicateStation?.name}`
            : `This action requires supervisor approval code. Station will be deleted: ${duplicateStation?.name}`
        }
        actionType="STATION_DELETE"
        targetName={duplicateStation?.name}
      />
    </>
  );
};

export default DuplicateStationDialog;
