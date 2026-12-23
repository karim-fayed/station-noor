/**
 * مكون طلب رقم الاعتماد من المشرف
 * يستخدم لتأكيد العمليات الحساسة مثل الحذف
 */

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Shield, AlertTriangle, CheckCircle, X } from 'lucide-react';
import { userActivityService } from '@/services/userActivityService';
import { supabase } from '@/integrations/supabase/client';

import { useLanguage } from '@/i18n/LanguageContext';

interface ApprovalCodeDialogProps {
  open: boolean;
  onClose: () => void;
  onApprove: (approvalCode: string, supervisorId: string) => Promise<void>;
  title: string;
  description: string;
  actionType: string;
  targetName?: string;
}

interface Supervisor {
  id: string;
  email: string;
  name?: string;
}

export const ApprovalCodeDialog: React.FC<ApprovalCodeDialogProps> = ({
  open,
  onClose,
  onApprove,
  title,
  description,
  actionType,
  targetName
}) => {
  const { t, language } = useLanguage();
  const [approvalCode, setApprovalCode] = useState('');
  const [selectedSupervisor, setSelectedSupervisor] = useState('');
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [loading, setLoading] = useState(false);
  const [validating, setValidating] = useState(false);
  const { toast } = useToast();

  // جلب قائمة المشرفين
  useEffect(() => {
    const fetchSupervisors = async () => {
      try {
        const { data, error } = await supabase
          .from('admin_users')
          .select('id, email, name')
          .eq('role', 'owner')
          .eq('is_deleted', false);

        if (error) {
          console.error('Error fetching supervisors:', error);
          return;
        }

        setSupervisors(data || []);
      } catch (error) {
        console.error('Error fetching supervisors:', error);
      }
    };

    if (open) {
      fetchSupervisors();
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!approvalCode.trim()) {
      toast({
        title: t('approval', 'errorTitle'),
        description: t('approval', 'enterApprovalCodeError'),
        variant: 'destructive',
      });
      return;
    }

    if (!selectedSupervisor) {
      toast({
        title: t('approval', 'errorTitle'),
        description: t('approval', 'selectSupervisorError'),
        variant: 'destructive',
      });
      return;
    }

    setValidating(true);

    try {
      // الحصول على معرف المستخدم الحالي
      const { data: { session } } = await supabase.auth.getSession();
      const currentUserId = session?.user?.id;

      setLoading(true);

      // 1. التحقق من صحة الكود وصلاحيته
      const isValid = await userActivityService.validateApprovalCode(
        approvalCode.trim().toUpperCase(),
        actionType,
        currentUserId,
        selectedSupervisor
      );

      if (!isValid) {
        toast({
          title: t('approval', 'operationFailed'),
          description: language === 'ar'
            ? 'رقم الاعتماد غير صحيح أو منتهي الصلاحية أو مستخدم بالكامل'
            : 'Invalid, expired, or fully consumed approval code',
          variant: 'destructive',
        });
        setLoading(false);
        return;
      }

      // 2. تنفيذ العملية الوظيفية الفعلية (مثل حذف المحطة)
      await onApprove(approvalCode.trim().toUpperCase(), selectedSupervisor);

      toast({
        title: t('approval', 'confirmedTitle'),
        description: t('approval', 'operationSuccess'),
      });

      handleClose();
    } catch (error: any) {
      console.error('Execution error:', error);
      toast({
        title: t('approval', 'executionError'),
        description: error.message || t('approval', 'operationFailed'),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
      setValidating(false);
    }
  };

  const handleClose = () => {
    setApprovalCode('');
    setSelectedSupervisor('');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={`sm:max-w-md ${language === 'ar' ? 'rtl' : 'ltr'}`}>
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-orange-500" />
            <DialogTitle>{title}</DialogTitle>
          </div>
          <DialogDescription className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
            <span>{description}</span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="supervisor">{t('approval', 'supervisorLabel')}</Label>
            <Select value={selectedSupervisor} onValueChange={setSelectedSupervisor}>
              <SelectTrigger>
                <SelectValue placeholder={t('approval', 'selectSupervisorPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {supervisors.map((supervisor) => (
                  <SelectItem key={supervisor.id} value={supervisor.id}>
                    {supervisor.name || supervisor.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="approval-code">{t('approval', 'approvalCodeLabel')}</Label>
            <Input
              id="approval-code"
              type="text"
              value={approvalCode}
              onChange={(e) => setApprovalCode(e.target.value.toUpperCase())}
              placeholder={t('approval', 'approvalCodePlaceholder')}
              maxLength={8}
              className="font-mono text-center text-lg tracking-wider"
              disabled={validating || loading}
            />
            <p className="text-xs text-gray-500">
              {t('approval', 'approvalCodeNote')}
            </p>
          </div>

          {targetName && (
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-sm text-gray-700">
                <strong>{t('approval', 'targetItemLabel')}</strong> {targetName}
              </p>
            </div>
          )}

          <DialogFooter className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={validating || loading}
              className="font-bold flex-1"
            >
              <X className="h-4 w-4 mr-2" />
              {t('dashboard', 'cancel')}
            </Button>
            <Button
              type="submit"
              disabled={!approvalCode.trim() || !selectedSupervisor || validating || loading}
              className="bg-red-600 hover:bg-red-700 font-bold flex-1"
            >
              {validating ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  {t('approval', 'validating')}
                </>
              ) : loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  {t('approval', 'executing')}
                </>
              ) : (
                <>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  {t('approval', 'confirmAndExecuteBtn')}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ApprovalCodeDialog;
