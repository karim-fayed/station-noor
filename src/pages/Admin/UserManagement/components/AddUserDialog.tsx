import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ALL_VIEW_PERMISSION_IDS,
  PERMISSION_GROUPS,
  sanitizePermissionsForRole,
} from "@/constants/permissions";
import { NewUser } from "../types";
import { useLanguage } from "@/i18n/LanguageContext";

interface AddUserDialogProps {
  open: boolean;
  onClose: () => void;
  onAddUser: (user: NewUser) => Promise<boolean>;
}

export const AddUserDialog: React.FC<AddUserDialogProps> = ({
  open,
  onClose,
  onAddUser,
}) => {
  const { t, language } = useLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("user");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const finalPermissions =
        role === 'admin' || role === 'viewer'
          ? sanitizePermissionsForRole(role, permissions)
          : undefined;
      const success = await onAddUser({ email, password, role, name, permissions: finalPermissions });
      if (success) {
        setEmail("");
        setPassword("");
        setRole("user");
        setName("");
        setPermissions([]);
        onClose();
      }
    } catch (err: any) {
      setError(err.message || t('common', 'error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('userManagement', 'addUser')}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">{t('common', 'name')}</Label>
            <Input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder={t('common', 'name')}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">{t('common', 'email')}</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder={t('common', 'email')}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">{t('common', 'password')}</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder={t('common', 'password')}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">{t('common', 'role')}</Label>
            <Select
              value={role}
              onValueChange={(val) => {
                setRole(val);
                if (val === 'viewer') {
                  setPermissions((prev) => sanitizePermissionsForRole('viewer', prev));
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t('common', 'role')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="user">{t('userManagement', 'user')}</SelectItem>
                <SelectItem value="viewer">
                  {language === 'ar' ? 'مشاهدة فقط (حسب الصفحات)' : 'Read-Only Viewer'}
                </SelectItem>
                <SelectItem value="admin">{t('userManagement', 'admin')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {(role === 'admin' || role === 'viewer') && (
            <div className="space-y-3 border p-4 rounded-lg bg-gray-50 border-purple-100 max-h-80 overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                <Label className="font-bold text-sm">
                  {role === 'viewer'
                    ? language === 'ar'
                      ? 'الصفحات المسموح بمشاهدتها فقط'
                      : 'Allowed View-Only Pages'
                    : t('dashboard', 'detailedAdminPermissions')}
                </Label>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-[11px] px-2"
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
                    className="h-7 text-[11px] px-2 text-rose-600"
                    onClick={() => setPermissions([])}
                  >
                    {language === 'ar' ? 'إلغاء الكل' : 'Clear'}
                  </Button>
                </div>
              </div>
              {PERMISSION_GROUPS.map((group, idx) => {
                const visiblePerms =
                  role === 'viewer'
                    ? group.permissions.filter((p) => p.isView || p.id.startsWith('view_'))
                    : group.permissions;
                if (visiblePerms.length === 0) return null;

                return (
                  <div key={idx} className="bg-white p-3 rounded shadow-sm border border-gray-100">
                    <h4 className="font-semibold text-sm text-gray-800 mb-2.5">
                      {language === 'ar' ? group.groupAr : group.groupEn}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {visiblePerms.map((perm) => (
                        <div key={perm.id} className="flex items-center space-x-2 space-x-reverse">
                        <Checkbox
                          id={`perm-add-${perm.id}`}
                          checked={permissions.includes(perm.id)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setPermissions([...permissions, perm.id]);
                            } else {
                              setPermissions(permissions.filter(p => p !== perm.id));
                            }
                          }}
                        />
                        <label
                          htmlFor={`perm-add-${perm.id}`}
                          className="text-xs font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer text-gray-600"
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
          )}

          {error && (
            <div className="text-red-500 text-sm">{error}</div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={loading}
            >
              {t('common', 'cancel')}
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? t('common', 'loading') : t('common', 'add')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}; 