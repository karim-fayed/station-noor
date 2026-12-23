import React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertTriangle } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";

interface DeleteDuplicatesDialogProps {
  isOpen: boolean;
  duplicateCount: number;
  onClose: () => void;
  onConfirm: () => void;
}

const DeleteDuplicatesDialog = ({
  isOpen,
  duplicateCount,
  onClose,
  onConfirm,
}: DeleteDuplicatesDialogProps) => {
  const { language } = useLanguage();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className={`max-w-md ${language === "ar" ? "rtl" : "ltr"}`}>
        <DialogHeader>
          <DialogTitle className="text-amber-600 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            {language === "ar" ? "حذف المحطات المكررة" : "Delete Duplicate Stations"}
          </DialogTitle>
        </DialogHeader>
        <DialogDescription>
          {duplicateCount > 0
            ? language === "ar"
              ? `تم العثور على ${duplicateCount} محطة مكررة. هل ترغب في حذف المحطات المكررة تلقائيًا؟`
              : `Found ${duplicateCount} duplicate stations. Do you want to automatically delete duplicate stations?`
            : language === "ar"
            ? "لا توجد محطات مكررة للحذف."
            : "No duplicate stations to delete."}
        </DialogDescription>
        {duplicateCount > 0 && (
          <div className="text-amber-600 font-semibold text-sm mt-2">
            {language === "ar"
              ? "سيتم الاحتفاظ بأقدم محطة في كل مجموعة من المحطات المكررة وحذف البقية."
              : "The oldest station in each duplicate group will be preserved, and redundant copies will be removed."}
          </div>
        )}
        <DialogFooter className="flex flex-col sm:flex-row gap-2 sm:justify-between">
          {duplicateCount > 0 && (
            <Button
              variant="destructive"
              onClick={() => {
                onConfirm();
                onClose(); // إغلاق النافذة بعد تأكيد الحذف
              }}
            >
              {language === "ar" ? "نعم، حذف المحطات المكررة" : "Yes, Delete Duplicate Stations"}
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            {language === "ar" ? "إلغاء" : "Cancel"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeleteDuplicatesDialog;
