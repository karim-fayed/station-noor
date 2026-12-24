
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClipboardCheck, Loader2, ShieldCheck, UserCog } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NewUser } from "../hooks/useUserManagement";

interface CreateUserDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateUser: (user: NewUser) => Promise<boolean>;
}

const CreateUserDialog: React.FC<CreateUserDialogProps> = ({
  isOpen,
  onOpenChange,
  onCreateUser,
}) => {
  const [newUser, setNewUser] = useState<NewUser>({
    email: "",
    password: "",
    name: "",
    role: "admin",
    permissions: [],
  });
  const [accountPreset, setAccountPreset] = useState<"admin" | "inspector" | "monitoring_supervisor">("admin");
  const [isCreating, setIsCreating] = useState(false);

  const handleSelectPreset = (preset: "admin" | "inspector" | "monitoring_supervisor") => {
    setAccountPreset(preset);
    if (preset === "inspector") {
      setNewUser((prev) => ({
        ...prev,
        role: "inspector",
        permissions: ["view_field_monitoring", "conduct_inspection"],
      }));
    } else if (preset === "monitoring_supervisor") {
      setNewUser((prev) => ({
        ...prev,
        role: "admin",
        permissions: ["view_field_monitoring", "conduct_inspection", "approve_inspection"],
      }));
    } else {
      setNewUser((prev) => ({
        ...prev,
        role: "admin",
        permissions: [],
      }));
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);

    const success = await onCreateUser(newUser);
    
    if (success) {
      // Reset form and close dialog
      setNewUser({ email: "", password: "", name: "", role: "admin", permissions: [] });
      setAccountPreset("admin");
      onOpenChange(false);
    }
    
    setIsCreating(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>إضافة مستخدم جديد</DialogTitle>
          <DialogDescription>
            قم بإنشاء حساب مستخدم جديد للوصول إلى لوحة التحكم
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCreateUser} className="space-y-4 mt-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium block">نوع الحساب والصلاحية</label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleSelectPreset("inspector")}
                className={`p-2 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                  accountPreset === "inspector"
                    ? "border-noor-purple bg-purple-50 text-noor-purple font-bold"
                    : "border-slate-200 text-slate-600 hover:border-purple-200"
                }`}
              >
                <ClipboardCheck className="h-4 w-4" />
                <span className="text-[11px]">مراقب ميداني</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectPreset("monitoring_supervisor")}
                className={`p-2 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                  accountPreset === "monitoring_supervisor"
                    ? "border-noor-orange bg-orange-50 text-noor-orange font-bold"
                    : "border-slate-200 text-slate-600 hover:border-orange-200"
                }`}
              >
                <UserCog className="h-4 w-4" />
                <span className="text-[11px]">مشرف على المراقبين</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectPreset("admin")}
                className={`p-2 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                  accountPreset === "admin"
                    ? "border-noor-purple bg-purple-50 text-noor-purple font-bold"
                    : "border-slate-200 text-slate-600 hover:border-purple-200"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span className="text-[11px]">مدير / مخصص</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium">
              البريد الإلكتروني
            </label>
            <Input
              id="email"
              type="email"
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              placeholder="admin@example.com"
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="name" className="text-sm font-medium">
              الاسم
            </label>
            <Input
              id="name"
              type="text"
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
              placeholder="اسم المستخدم"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="text-sm font-medium">
              كلمة المرور
            </label>
            <Input
              id="password"
              type="password"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              placeholder="********"
              required
              minLength={6}
            />
          </div>

          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              إلغاء
            </Button>
            <Button 
              type="submit" 
              className="bg-noor-purple hover:bg-noor-purple/90"
              disabled={isCreating}
            >
              {isCreating ? (
                <>
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  جاري الإنشاء...
                </>
              ) : "إنشاء المستخدم"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CreateUserDialog;
