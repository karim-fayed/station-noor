import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";
import { User } from "../types";
import { useLanguage } from "@/i18n/LanguageContext";

interface DeleteUserDialogProps {
  isOpen: boolean;
  user: User | null;
  onClose: () => void;
  onConfirm: () => void;
}

const DeleteUserDialog = ({
  isOpen,
  user,
  onClose,
  onConfirm,
}: DeleteUserDialogProps) => {
  const { t, language } = useLanguage();
  if (!user) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            {t('userManagement', 'confirmDelete')}
          </DialogTitle>
          <DialogDescription>
            {language === 'ar' ? 'هل أنت متأكد من رغبتك في حذف المستخدم' : 'Are you sure you want to delete user'}{" "}
            <span className="font-bold">{user.email}</span>؟
          </DialogDescription>
        </DialogHeader>

        <div className="p-4 bg-red-50 border border-red-200 rounded-md text-sm text-red-700 mb-4">
          <p className="font-medium mb-2">{language === 'ar' ? 'تحذير:' : 'Warning:'}</p>
          <p>
            {t('userManagement', 'deleteWarning')}
          </p>
        </div>

        <DialogFooter className="sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
          >
            {t('common', 'cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirm}
          >
            {t('userManagement', 'deleteUser')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeleteUserDialog;
