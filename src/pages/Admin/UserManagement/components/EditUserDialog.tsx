import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ClipboardCheck, Eye, ShieldCheck, User as UserIcon } from "lucide-react";
import { User, UserUpdate } from "../types";
import ApprovalCodeDialog from "@/components/admin/ApprovalCodeDialog";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  ALL_VIEW_PERMISSION_IDS,
  PERMISSION_GROUPS,
  sanitizePermissionsForRole,
} from "@/constants/permissions";

export { PERMISSION_GROUPS };

interface EditUserDialogProps {
  open: boolean;
  onClose: () => void;
  user: User;
  isOwner?: boolean;
  onUpdateUser: (user: User, updates: UserUpdate, approvalCode?: string, supervisorId?: string) => Promise<boolean>;
  onInitiatePasswordReset: (user: User, approvalCode?: string, supervisorId?: string) => Promise<void>;
}

export const EditUserDialog: React.FC<EditUserDialogProps> = ({
  open,
  onClose,
  user,
  isOwner = false,
  onUpdateUser,
  onInitiatePasswordReset,
}) => {
  const { t, language } = useLanguage();
  const [email, setEmail] = useState(user.email || "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(user.role || "user");
  const [permissions, setPermissions] = useState<string[]>(user.permissions || []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showApprovalDialog, setShowApprovalDialog] = useState(false);
  const [approvalAction, setApprovalAction] = useState<'update' | 'reset' | null>(null);

  useEffect(() => {
    setEmail(user.email || "");
    setRole(user.role || "user");
    setPermissions(user.permissions || []);
    setPassword("");
    setError("");
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const updates: UserUpdate = {};
    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedEmail && trimmedEmail !== (user.email || "").toLowerCase()) {
      updates.email = trimmedEmail;
    }
    if (password) updates.password = password;
    if (role !== user.role) updates.role = role;

    // Check if permissions changed
    const currentPerms = [...(user.permissions || [])].sort();
    const sanitizedNewPerms = sanitizePermissionsForRole(role || 'admin', permissions);
    const newPerms = [...sanitizedNewPerms].sort();
    if (JSON.stringify(currentPerms) !== JSON.stringify(newPerms)) {
      updates.permissions = sanitizedNewPerms;
    }

    if (Object.keys(updates).length === 0) {
      onClose();
      return;
    }

    if (!isOwner) {
      setApprovalAction('update');
      setShowApprovalDialog(true);
      return;
    }

    await performUpdate(updates);
  };

  const performUpdate = async (updates: UserUpdate, approvalCode?: string, supervisorId?: string) => {
    try {
      setLoading(true);
      const success = await onUpdateUser(user, updates, approvalCode, supervisorId);
      if (success) {
        setPassword("");
        onClose();
      }
    } catch (err: any) {
      if (err.message === "APPROVAL_REQUIRED" && !showApprovalDialog) {
        setApprovalAction('update');
        setShowApprovalDialog(true);
      } else {
        setError(err.message || t('common', 'error'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!isOwner) {
      setApprovalAction('reset');
      setShowApprovalDialog(true);
      return;
    }
    await performReset();
  };

  const performReset = async (approvalCode?: string, supervisorId?: string) => {
    try {
      setLoading(true);
      await onInitiatePasswordReset(user, approvalCode, supervisorId);
      onClose();
    } catch (err: any) {
      if (err.message === "APPROVAL_REQUIRED" && !showApprovalDialog) {
        setApprovalAction('reset');
        setShowApprovalDialog(true);
      } else {
        setError(err.message || t('common', 'error'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleApprovalConfirm = async (code: string, supervisorId: string) => {
    setShowApprovalDialog(false);
    if (approvalAction === 'update') {
      const updates: UserUpdate = {};
      const trimmedEmail = email.trim().toLowerCase();
      if (trimmedEmail && trimmedEmail !== (user.email || "").toLowerCase()) {
        updates.email = trimmedEmail;
      }
      if (password) updates.password = password;
      if (role !== user.role) updates.role = role;
      // Include permissions if changed
      const currentPerms = [...(user.permissions || [])].sort();
      const newPerms = [...permissions].sort();
      if (JSON.stringify(currentPerms) !== JSON.stringify(newPerms)) {
        updates.permissions = sanitizePermissionsForRole(role || 'admin', permissions);
      }
      await performUpdate(updates, code, supervisorId);
    } else if (approvalAction === 'reset') {
      await performReset(code, supervisorId);
    }
    setApprovalAction(null);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl">
        <DialogHeader className="border-b pb-3">
          <DialogTitle className="text-lg font-extrabold text-noor-purple flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-noor-orange" />
            <span>{t('common', 'edit')}: {user.email}</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          {/* Visual Role Selector */}
          <div className="space-y-2">
            <Label className="font-bold text-sm">{t('common', 'role')}</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                {
                  id: 'admin',
                  icon: ShieldCheck,
                  titleAr: 'مشرف / مدير',
                  titleEn: 'Admin',
                  descAr: 'صلاحيات مخصصة (عرض وتعديل)',
                  descEn: 'Custom read & write permissions',
                },
                {
                  id: 'inspector',
                  icon: ClipboardCheck,
                  titleAr: 'مراقب ميداني',
                  titleEn: 'Field Inspector',
                  descAr: 'زيارات رقابية للمحطات المسندة فقط',
                  descEn: 'Field monitoring for assigned stations',
                },
                {
                  id: 'viewer',
                  icon: Eye,
                  titleAr: 'مشاهدة فقط',
                  titleEn: 'Read-Only Viewer',
                  descAr: 'عرض الصفحات المفتوحة له فقط',
                  descEn: 'View permitted pages only',
                },
                {
                  id: 'user',
                  icon: UserIcon,
                  titleAr: 'مستخدم عادي',
                  titleEn: 'User',
                  descAr: 'بدون صلاحيات لوحة التحكم',
                  descEn: 'No dashboard access',
                },
              ].map((r) => {
                const RIcon = r.icon;
                const active = role === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setRole(r.id);
                      if (r.id === 'viewer') {
                        setPermissions((prev) => sanitizePermissionsForRole('viewer', prev));
                      } else if (r.id === 'inspector') {
                        setPermissions(['view_field_monitoring', 'conduct_inspection']);
                      }
                    }}
                    className={`text-start p-3 rounded-xl border-2 transition-all flex items-start gap-2.5 ${
                      active
                        ? 'border-noor-purple bg-purple-50/80 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-purple-200'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        active ? 'bg-noor-purple text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <RIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-xs text-slate-900">
                        {language === 'ar' ? r.titleAr : r.titleEn}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {language === 'ar' ? r.descAr : r.descEn}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-xs font-bold">
                {language === 'ar' ? 'البريد الإلكتروني للدخول' : 'Login Email'}
              </Label>
              <Input
                id="email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.com"
                className="h-9"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-xs font-bold">
                {language === 'ar' ? 'كلمة المرور الجديدة (اختياري)' : 'New Password (Optional)'}
              </Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('common', 'password')}
                className="h-9"
              />
            </div>
          </div>

          {(role === 'admin' || role === 'viewer') && isOwner && (
            <div className="space-y-3 border p-4 rounded-2xl bg-slate-50/80 border-purple-100 max-h-[340px] overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                <Label className="font-extrabold text-sm text-slate-800">
                  {role === 'viewer'
                    ? language === 'ar'
                      ? 'الصفحات المسموح بمشاهدتها فقط'
                      : 'Allowed View-Only Pages'
                    : t('dashboard', 'detailedAdminPermissions')}
                </Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {role === 'admin' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px] px-2.5 font-bold border-orange-300 text-noor-orange bg-orange-50 hover:bg-orange-100"
                      onClick={() =>
                        setPermissions((prev) =>
                          Array.from(
                            new Set([
                              ...prev,
                              'view_field_monitoring',
                              'conduct_inspection',
                              'approve_inspection',
                            ])
                          )
                        )
                      }
                    >
                      {language === 'ar' ? 'تعيين كمشرف على المراقبين' : 'Set Monitoring Supervisor'}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-[11px] px-2.5 font-bold border-purple-200 text-noor-purple"
                    onClick={() =>
                      setPermissions(
                        role === 'viewer'
                          ? ALL_VIEW_PERMISSION_IDS
                          : PERMISSION_GROUPS.flatMap((g) => g.permissions.map((p) => p.id))
                      )
                    }
                  >
                    {language === 'ar' ? 'تحديد الكل' : 'Select All'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-[11px] px-2.5 text-rose-600 font-bold"
                    onClick={() => setPermissions([])}
                  >
                    {language === 'ar' ? 'إلغاء الكل' : 'Clear'}
                  </Button>
                </div>
              </div>

              {role === 'viewer' && (
                <p className="text-[11px] text-sky-800 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2 font-semibold">
                  {language === 'ar'
                    ? 'وضع المشاهدة فقط: يرى المستخدم التبويبات المحددة أدناه بدون أي أزرار إضافة أو تعديل أو حذف.'
                    : 'Read-only mode: user can only view the checked pages with zero edit/delete actions.'}
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {PERMISSION_GROUPS.map((group, idx) => {
                  const visiblePerms =
                    role === 'viewer'
                      ? group.permissions.filter((p) => p.isView || p.id.startsWith('view_'))
                      : group.permissions;
                  if (visiblePerms.length === 0) return null;

                  const allGroupChecked = visiblePerms.every((p) => permissions.includes(p.id));

                  return (
                    <div key={idx} className="bg-white p-3 rounded-xl shadow-2xs border border-slate-200/80">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2.5">
                        <h4 className="font-bold text-xs text-slate-800">
                          {language === 'ar' ? group.groupAr : group.groupEn}
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            const ids = visiblePerms.map((p) => p.id);
                            if (allGroupChecked) {
                              setPermissions((prev) => prev.filter((id) => !ids.includes(id)));
                            } else {
                              setPermissions((prev) => Array.from(new Set([...prev, ...ids])));
                            }
                          }}
                          className="text-[10px] font-bold text-noor-purple hover:underline"
                        >
                          {allGroupChecked
                            ? language === 'ar'
                              ? 'إلغاء'
                              : 'Uncheck'
                            : language === 'ar'
                              ? 'تحديد الكل'
                              : 'All'}
                        </button>
                      </div>
                      <div className="space-y-2">
                        {visiblePerms.map((perm) => (
                          <div key={perm.id} className="flex items-center space-x-2 space-x-reverse">
                            <Checkbox
                              id={`perm-edit-${perm.id}`}
                              checked={permissions.includes(perm.id)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setPermissions((prev) => [...prev, perm.id]);
                                } else {
                                  setPermissions((prev) => prev.filter((p) => p !== perm.id));
                                }
                              }}
                            />
                            <label
                              htmlFor={`perm-edit-${perm.id}`}
                              className="text-xs font-medium leading-none cursor-pointer text-slate-700"
                            >
                              {language === 'ar' ? perm.labelAr : perm.labelEn}
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <div className="text-red-500 text-sm">{error}</div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handlePasswordReset}
              disabled={loading}
            >
              {t('userManagement', 'resetPassword')}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={loading}
            >
              {t('common', 'cancel')}
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? t('common', 'save') : t('common', 'save')}
            </Button>
          </div>
        </form>
        <ApprovalCodeDialog
          open={showApprovalDialog}
          onClose={() => {
            setShowApprovalDialog(false);
            setApprovalAction(null);
          }}
          onApprove={handleApprovalConfirm}
          title={approvalAction === 'update'
            ? t('dashboard', 'confirmUserUpdate')
            : t('dashboard', 'confirmPasswordReset')}
          description={approvalAction === 'update'
            ? t('dashboard', 'approvalUpdateDesc')
            : t('dashboard', 'approvalResetDesc')}
          actionType={approvalAction === 'update' ? "USER_UPDATE" : "RESET_PASSWORD"}
          targetName={user.email}
        />
      </DialogContent>
    </Dialog>
  );
}; 