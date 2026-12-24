import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  ALL_VIEW_PERMISSION_IDS,
  PERMISSION_GROUPS,
  sanitizePermissionsForRole,
} from "@/constants/permissions";
import { NewUser } from "../types";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  UserPlus,
  ShieldCheck,
  ClipboardCheck,
  UserCheck,
  Eye,
  User as UserIcon,
  Mail,
  Lock,
  EyeOff,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

interface AddUserDialogProps {
  open: boolean;
  onClose: () => void;
  onAddUser: (user: NewUser) => Promise<boolean>;
}

type RolePreset = "inspector" | "monitoring_supervisor" | "admin" | "viewer" | "user";

const INSPECTOR_DEFAULT_PERMISSIONS = ["view_field_monitoring", "conduct_inspection"];
const SUPERVISOR_DEFAULT_PERMISSIONS = [
  "view_field_monitoring",
  "conduct_inspection",
  "approve_inspection",
];

export const AddUserDialog: React.FC<AddUserDialogProps> = ({
  open,
  onClose,
  onAddUser,
}) => {
  const { t, language } = useLanguage();
  const isAr = language === "ar";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [preset, setPreset] = useState<RolePreset>("inspector");
  const [role, setRole] = useState<string>("inspector");
  const [permissions, setPermissions] = useState<string[]>(INSPECTOR_DEFAULT_PERMISSIONS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSelectPreset = (nextPreset: RolePreset) => {
    setPreset(nextPreset);
    if (nextPreset === "inspector") {
      setRole("inspector");
      setPermissions(INSPECTOR_DEFAULT_PERMISSIONS);
    } else if (nextPreset === "monitoring_supervisor") {
      setRole("admin");
      setPermissions(SUPERVISOR_DEFAULT_PERMISSIONS);
    } else if (nextPreset === "admin") {
      setRole("admin");
      setPermissions([]);
    } else if (nextPreset === "viewer") {
      setRole("viewer");
      setPermissions((prev) => sanitizePermissionsForRole("viewer", prev));
    } else {
      setRole("user");
      setPermissions([]);
    }
  };

  const resetForm = () => {
    setName("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setPreset("inspector");
    setRole("inspector");
    setPermissions(INSPECTOR_DEFAULT_PERMISSIONS);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.trim().length < 6) {
      setError(isAr ? "كلمة المرور يجب أن تكون 6 أحرف على الأقل" : "Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    try {
      const finalPermissions =
        role === "inspector"
          ? INSPECTOR_DEFAULT_PERMISSIONS
          : role === "admin" || role === "viewer"
          ? sanitizePermissionsForRole(role, permissions)
          : undefined;

      const success = await onAddUser({
        email: email.trim(),
        password,
        role,
        name: name.trim(),
        permissions: finalPermissions,
      });

      if (success) {
        resetForm();
        onClose();
      }
    } catch (err: any) {
      setError(err.message || t("common", "error"));
    } finally {
      setLoading(false);
    }
  };

  const roleOptions: Array<{
    id: RolePreset;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      id: "inspector",
      titleAr: "مراقب ميداني",
      titleEn: "Field Inspector",
      descAr: "زيارات رقابية + تقييم قبل التعاقد (محطاته المسندة فقط)",
      descEn: "Field visits & pre-contract on assigned stations",
      icon: <ClipboardCheck className="w-4 h-4" />,
      accent: "border-purple-300 bg-purple-50/80 text-noor-purple",
    },
    {
      id: "monitoring_supervisor",
      titleAr: "مشرف على المراقبين",
      titleEn: "Monitoring Supervisor",
      descAr: "اعتماد التقييمات، قرارات الامتياز، وتوزيع المراقبين",
      descEn: "Approve evaluations, decisions & assign inspectors",
      icon: <UserCheck className="w-4 h-4" />,
      accent: "border-orange-300 bg-orange-50/80 text-orange-700",
    },
    {
      id: "admin",
      titleAr: "مدير / صلاحيات مخصصة",
      titleEn: "Admin / Custom",
      descAr: "تحديد صلاحيات إدارية مخصصة للوحة التحكم",
      descEn: "Custom administrative dashboard permissions",
      icon: <ShieldCheck className="w-4 h-4" />,
      accent: "border-blue-300 bg-blue-50/80 text-blue-700",
    },
    {
      id: "viewer",
      titleAr: "مشاهدة فقط",
      titleEn: "Read-Only Viewer",
      descAr: "عرض الصفحات المختارة دون صلاحية تعديل",
      descEn: "View selected pages without editing",
      icon: <Eye className="w-4 h-4" />,
      accent: "border-sky-300 bg-sky-50/80 text-sky-700",
    },
    {
      id: "user",
      titleAr: "مستخدم عادي",
      titleEn: "Standard User",
      descAr: "حساب أساسي بدون صلاحيات إدارية",
      descEn: "Basic account without admin permissions",
      icon: <UserIcon className="w-4 h-4" />,
      accent: "border-slate-300 bg-slate-100/80 text-slate-700",
    },
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent
        className="sm:max-w-2xl p-0 overflow-hidden rounded-2xl border-0 shadow-2xl bg-white max-h-[92vh] flex flex-col"
        dir={isAr ? "rtl" : "ltr"}
      >
        {/* Branded Header */}
        <DialogHeader className="bg-gradient-to-l from-noor-purple via-purple-700 to-noor-orange text-white px-6 py-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5 text-white" />
            </div>
            <div className={isAr ? "text-right" : "text-left"}>
              <DialogTitle className="text-lg font-black text-white">
                {t("userManagement", "addUser")}
              </DialogTitle>
              <p className="text-xs text-white/85 mt-0.5">
                {isAr
                  ? "إنشاء حساب جديد وتحديد الدور والصلاحيات مباشرة"
                  : "Create a new account and configure its role & permissions"}
              </p>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
            {/* Account Credentials Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="add-user-name" className="text-xs font-bold text-slate-700">
                  {t("common", "name")} <span className="text-rose-500">*</span>
                </Label>
                <div className="relative">
                  <UserIcon
                    className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 ${
                      isAr ? "right-3" : "left-3"
                    }`}
                  />
                  <Input
                    id="add-user-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder={isAr ? "مثال: أحمد محمد العتيبي" : "e.g. Ahmed Al-Otaibi"}
                    className={`h-10 rounded-xl border-slate-200 focus:border-noor-purple ${
                      isAr ? "pr-9" : "pl-9"
                    }`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="add-user-email" className="text-xs font-bold text-slate-700">
                  {t("common", "email")} <span className="text-rose-500">*</span>
                </Label>
                <div className="relative">
                  <Mail
                    className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 ${
                      isAr ? "right-3" : "left-3"
                    }`}
                  />
                  <Input
                    id="add-user-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    dir="ltr"
                    placeholder="name@noorstations.com"
                    className={`h-10 rounded-xl border-slate-200 focus:border-noor-purple ${
                      isAr ? "pr-9 text-right" : "pl-9 text-left"
                    }`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="add-user-password" className="text-xs font-bold text-slate-700">
                  {t("common", "password")} <span className="text-rose-500">*</span>
                </Label>
                <div className="relative">
                  <Lock
                    className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 ${
                      isAr ? "right-3" : "left-3"
                    }`}
                  />
                  <Input
                    id="add-user-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    dir="ltr"
                    placeholder={isAr ? "6 أحرف على الأقل" : "Min. 6 characters"}
                    className={`h-10 rounded-xl border-slate-200 focus:border-noor-purple ${
                      isAr ? "pr-9 pl-9 text-right" : "pl-9 pr-9 text-left"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 ${
                      isAr ? "left-3" : "right-3"
                    }`}
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Visual Role Presets */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-noor-orange" />
                  {isAr ? "الدور الوظيفي ونطاق الصلاحيات" : "Role & Access Preset"}
                </Label>
                <Badge variant="outline" className="text-[11px] font-mono bg-slate-50">
                  {role}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {roleOptions.map((opt) => {
                  const isSelected = preset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectPreset(opt.id)}
                      className={`p-3 rounded-xl border text-start transition-all flex items-start gap-2.5 ${
                        isSelected
                          ? `${opt.accent} ring-2 ring-noor-purple/20 shadow-xs`
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                      }`}
                    >
                      <div
                        className={`p-2 rounded-lg shrink-0 ${
                          isSelected ? "bg-white shadow-2xs" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {opt.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-black truncate">
                            {isAr ? opt.titleAr : opt.titleEn}
                          </span>
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          {isAr ? opt.descAr : opt.descEn}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Inspector Info Box */}
            {role === "inspector" && (
              <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-3.5 text-xs text-slate-700 space-y-1">
                <div className="font-bold text-noor-purple flex items-center gap-1.5">
                  <ClipboardCheck className="w-4 h-4" />
                  {isAr ? "صلاحيات المراقب الميداني التلقائية" : "Automatic Inspector Permissions"}
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {isAr
                    ? "سيتم منح الحساب صلاحية عرض تبويب الرقابة الميدانية وتنفيذ الزيارات الرقابية وتقييم ما قبل التعاقد تلقائياً. بعد إنشاء الحساب، يمكنك إسناد المحطات أو المناطق له من تبويب «توزيع المراقبين»."
                    : "Automatically grants Field Monitoring & Inspection permissions. After creation, assign stations or regions from the Inspector Assignments tab."}
                </p>
              </div>
            )}

            {/* Detailed Permissions Picker for Admin / Supervisor / Viewer */}
            {(role === "admin" || role === "viewer") && (
              <div className="space-y-3 border p-4 rounded-xl bg-slate-50/80 border-purple-100 max-h-64 overflow-y-auto">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Label className="font-bold text-xs text-slate-800">
                      {role === "viewer"
                        ? isAr
                          ? "الصفحات المسموح بمشاهدتها فقط"
                          : "Allowed View-Only Pages"
                        : t("dashboard", "detailedAdminPermissions")}
                    </Label>
                    <Badge className="bg-noor-purple/10 text-noor-purple border-0 font-mono text-[11px]">
                      {permissions.length}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px] px-2.5 rounded-lg bg-white"
                      onClick={() =>
                        setPermissions(
                          role === "viewer"
                            ? ALL_VIEW_PERMISSION_IDS
                            : PERMISSION_GROUPS.flatMap((g) => g.permissions.map((p) => p.id))
                        )
                      }
                    >
                      {isAr ? "تحديد الكل" : "Select All"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[11px] px-2.5 rounded-lg text-rose-600 hover:bg-rose-50"
                      onClick={() => setPermissions([])}
                    >
                      {isAr ? "إلغاء الكل" : "Clear"}
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {PERMISSION_GROUPS.map((group, idx) => {
                    const visiblePerms =
                      role === "viewer"
                        ? group.permissions.filter((p) => p.isView || p.id.startsWith("view_"))
                        : group.permissions;
                    if (visiblePerms.length === 0) return null;

                    return (
                      <div key={idx} className="bg-white p-3 rounded-xl shadow-2xs border border-slate-100">
                        <h4 className="font-bold text-xs text-slate-800 mb-2">
                          {isAr ? group.groupAr : group.groupEn}
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {visiblePerms.map((perm) => (
                            <div key={perm.id} className="flex items-center gap-2">
                              <Checkbox
                                id={`perm-add-${perm.id}`}
                                checked={permissions.includes(perm.id)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setPermissions((prev) =>
                                      prev.includes(perm.id) ? prev : [...prev, perm.id]
                                    );
                                  } else {
                                    setPermissions((prev) => prev.filter((p) => p !== perm.id));
                                  }
                                }}
                              />
                              <label
                                htmlFor={`perm-add-${perm.id}`}
                                className="text-xs font-medium leading-none cursor-pointer text-slate-600 select-none"
                              >
                                {isAr ? perm.labelAr : perm.labelEn}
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
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {error}
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={loading}
              className="rounded-xl h-10 px-4 text-xs font-bold"
            >
              {t("common", "cancel")}
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="rounded-xl h-10 px-5 text-xs font-bold bg-gradient-to-r from-noor-purple to-noor-orange text-white hover:opacity-95 shadow-sm"
            >
              {loading
                ? t("common", "loading")
                : isAr
                ? "إنشاء الحساب"
                : t("common", "add")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
