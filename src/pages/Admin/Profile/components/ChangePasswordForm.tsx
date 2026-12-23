import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Eye, EyeOff, Lock, ShieldCheck, KeyRound } from "lucide-react";
import { directPasswordChange } from "@/api/directPasswordChange";
import { cn } from "@/lib/utils";

interface ChangePasswordFormProps {
  userId: string;
}

const ChangePasswordForm: React.FC<ChangePasswordFormProps> = ({ userId }) => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { toast } = useToast();

  const preventSpaces = (value: string) => {
    return value.replace(/\s/g, '');
  };

  const handleCurrentPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = preventSpaces(e.target.value);
    setCurrentPassword(value);
  };

  const handleNewPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = preventSpaces(e.target.value);
    setNewPassword(value);
  };

  const handleConfirmPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = preventSpaces(e.target.value);
    setConfirmPassword(value);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (!currentPassword || !newPassword || !confirmPassword) {
        toast({
          title: "خطأ في البيانات",
          description: "الرجاء إدخال جميع الحقول المطلوبة",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      if (newPassword !== confirmPassword) {
        toast({
          title: "خطأ في البيانات",
          description: "كلمة المرور الجديدة وتأكيدها غير متطابقين",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      if (newPassword.length < 6) {
        toast({
          title: "خطأ في البيانات",
          description: "يجب أن تكون كلمة المرور الجديدة 6 أحرف على الأقل",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      const result = await directPasswordChange(currentPassword, newPassword);

      if (!result.success) {
        toast({
          title: "خطأ في تغيير كلمة المرور",
          description: result.error || "حدث خطأ أثناء تغيير كلمة المرور",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      toast({
        title: "تم تغيير كلمة المرور بنجاح",
        description: result.message || "تم تحديث كلمة المرور الخاصة بك",
      });

      setTimeout(() => {
        window.location.reload();
      }, 2000);
    } catch (error: any) {
      toast({
        title: "خطأ في تغيير كلمة المرور",
        description: error.message || "حدث خطأ أثناء تغيير كلمة المرور",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-5">
        <div className="space-y-2">
          <label htmlFor="currentPassword" title="Current Password" className="flex items-center gap-2 text-sm font-bold text-gray-700">
            <Lock className="h-4 w-4 text-noor-purple" />
            كلمة المرور الحالية
          </label>
          <div className="relative group">
            <Input
              id="currentPassword"
              name="currentPassword"
              type={showCurrentPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={handleCurrentPasswordChange}
              className="w-full pl-10 pr-4 h-12 rounded-xl bg-gray-50 border-gray-100 focus:bg-white focus:ring-2 focus:ring-noor-purple/20 transition-all duration-200"
              dir="ltr"
            />
            <button
              type="button"
              onClick={() => setShowCurrentPassword(!showCurrentPassword)}
              className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400 hover:text-noor-purple transition-colors"
            >
              {showCurrentPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <div className="h-px bg-gradient-to-r from-transparent via-gray-100 to-transparent my-2" />

        <div className="space-y-2">
          <label htmlFor="newPassword" title="New Password" className="flex items-center gap-2 text-sm font-bold text-gray-700">
            <KeyRound className="h-4 w-4 text-noor-purple" />
            كلمة المرور الجديدة
          </label>
          <div className="relative group">
            <Input
              id="newPassword"
              name="newPassword"
              type={showNewPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={newPassword}
              onChange={handleNewPasswordChange}
              className="w-full pl-10 pr-4 h-12 rounded-xl bg-gray-50 border-gray-100 focus:bg-white focus:ring-2 focus:ring-noor-purple/20 transition-all duration-200"
              dir="ltr"
              minLength={6}
            />
            <button
              type="button"
              onClick={() => setShowNewPassword(!showNewPassword)}
              className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400 hover:text-noor-purple transition-colors"
            >
              {showNewPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          <p className="text-[10px] text-gray-400 mr-1 italic">6 أحرف على الأقل</p>
        </div>

        <div className="space-y-2">
          <label htmlFor="confirmPassword" title="Confirm Password" className="flex items-center gap-2 text-sm font-bold text-gray-700">
            <ShieldCheck className="h-4 w-4 text-noor-purple" />
            تأكيد كلمة المرور الجديدة
          </label>
          <div className="relative group">
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={handleConfirmPasswordChange}
              className="w-full pl-10 pr-4 h-12 rounded-xl bg-gray-50 border-gray-100 focus:bg-white focus:ring-2 focus:ring-noor-purple/20 transition-all duration-200"
              dir="ltr"
              minLength={6}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400 hover:text-noor-purple transition-colors"
            >
              {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      <Button
        type="submit"
        disabled={isLoading}
        className={cn(
          "w-full h-12 rounded-xl text-base font-bold transition-all duration-300 overflow-hidden relative group",
          "bg-gradient-to-r from-noor-purple to-purple-600 text-white shadow-lg hover:shadow-purple-200 active:scale-95 disabled:opacity-70"
        )}
      >
        <span className="relative z-10 flex items-center justify-center gap-2">
          {isLoading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              جاري التحديث...
            </>
          ) : (
            <>
              تحديث كلمة المرور
            </>
          )}
        </span>
        <div className="absolute inset-0 bg-white/10 translate-x-full group-hover:translate-x-0 transition-transform duration-500 ease-in-out" />
      </Button>
    </form>
  );
};

export default ChangePasswordForm;
