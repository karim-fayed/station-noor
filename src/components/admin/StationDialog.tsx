import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GasStation } from "@/types/station";
import StationForm from "./StationForm";
import { useLanguage } from "@/i18n/LanguageContext";

interface StationDialogProps {
  isOpen: boolean;
  station: Partial<GasStation>;
  isEditing: boolean;
  onInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onSelectChange: (name: string, value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}

const StationDialog = ({
  isOpen,
  station,
  isEditing,
  onInputChange,
  onSelectChange,
  onClose,
  onSubmit,
}: StationDialogProps) => {
  const { t } = useLanguage();
  const title = isEditing ? t('dashboard', 'editStation') : t('dashboard', 'addStation');
  const description = isEditing ? t('dashboard', 'updateStationDesc') : t('dashboard', 'addStationDesc');
  const submitLabel = isEditing ? t('common', 'save') : t('common', 'add');

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="rtl max-w-xl w-[95vw] max-h-[88vh] flex flex-col p-0 overflow-hidden shadow-2xl rounded-2xl border border-slate-200 bg-white">
        <DialogHeader className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 shrink-0 text-right">
          <DialogTitle className="text-noor-purple text-lg font-bold">{title}</DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {description}
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-y-auto px-5 py-3.5 flex-1 max-h-[calc(88vh-70px)]">
          <StationForm
            station={station}
            onInputChange={onInputChange}
            onSelectChange={onSelectChange}
            onCancel={onClose}
            onSubmit={onSubmit}
            submitLabel={submitLabel}
            title={title}
            description={description}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default StationDialog;
