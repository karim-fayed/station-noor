
import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import ApprovalCodeDialog from "./ApprovalCodeDialog";

import { useLanguage } from "@/i18n/LanguageContext";

interface DeleteStationDialogProps {
  isOpen: boolean;
  stationName: string;
  onClose: () => void;
  onConfirm: (id?: string, approvalCode?: string, supervisorId?: string) => Promise<void>;
  stationId?: string;
}

const DeleteStationDialog = ({
  isOpen,
  stationName,
  onClose,
  onConfirm,
  stationId,
}: DeleteStationDialogProps) => {
  const { t, language } = useLanguage();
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

  const handleConfirm = () => {
    if (isOwner) {
      // المالك يمكنه الحذف مباشرة
      onConfirm(stationId);
      onClose();
    } else {
      // المستخدمين الآخرين يحتاجون رقم اعتماد
      setShowApprovalDialog(true);
    }
  };

  const handleApprovalConfirm = async (approvalCode: string, supervisorId: string) => {
    onConfirm(stationId, approvalCode, supervisorId);
    setShowApprovalDialog(false);
    onClose();
  };

  if (isLoading) {
    return null;
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className={language === 'ar' ? "rtl" : "ltr"}>
          <DialogHeader>
            <DialogTitle className="text-red-500">
              {t('dashboard', 'deleteConfirmationTitle')}
            </DialogTitle>
            <DialogDescription>
              {t('dashboard', 'deleteConfirmationDesc').replace('{name}', stationName)}
            </DialogDescription>
            {!isOwner && (
              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800 text-sm font-bold flex items-center gap-2">
                {t('dashboard', 'approvalNeededNote')}
              </div>
            )}
          </DialogHeader>

          <DialogFooter className="flex gap-2 justify-end mt-6">
            <Button
              variant="outline"
              onClick={onClose}
              className="font-bold h-11 px-6 rounded-xl"
            >
              {t('dashboard', 'cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirm}
              className="font-bold h-11 px-6 rounded-xl shadow-lg shadow-red-100 transition-all hover:scale-[1.02]"
            >
              {isOwner ? t('dashboard', 'confirmDeleteBtn') : t('dashboard', 'continueWithApprovalBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ApprovalCodeDialog
        open={showApprovalDialog}
        onClose={() => setShowApprovalDialog(false)}
        onApprove={handleApprovalConfirm}
        title={t('dashboard', 'deleteConfirmationTitle')}
        description={t('dashboard', 'deleteApprovalDesc').replace('{name}', stationName)}
        actionType="STATION_DELETE"
        targetName={stationName}
      />
    </>
  );
};

export default DeleteStationDialog;
