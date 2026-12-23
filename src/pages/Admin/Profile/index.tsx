
import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ArrowLeft, Home, User, ShieldCheck } from "lucide-react";
import { motion } from "framer-motion";
import ChangePasswordForm from "./components/ChangePasswordForm";
import ProfileInfo from "./components/ProfileInfo";

interface UserProfile {
  id: string;
  email: string;
  profile?: {
    name?: string;
    role?: string;
    created_at?: string;
    updated_at?: string;
  };
}

const ProfilePage = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserProfile = async () => {
      setLoading(true);
      try {
        console.log("Fetching user session data");
        const { data: { user }, error: sessionError } = await supabase.auth.getUser();

        if (sessionError) {
          console.error("Error fetching session:", sessionError);
          toast({
            title: "خطأ في الجلسة",
            description: "حدثت مشكلة أثناء التحقق من جلسة المستخدم",
            variant: "destructive",
          });
          navigate("/admin/login");
          return;
        }

        if (!user) {
          console.log("No user found in session");
          toast({
            title: "غير مصرح",
            description: "يرجى تسجيل الدخول للوصول إلى هذه الصفحة",
            variant: "destructive",
          });
          navigate("/admin/login");
          return;
        }

        console.log("User found in session:", user.id);

        // Get user profile from admin_profiles table
        try {
          console.log("Fetching user profile data");
          const { data: userData, error: profileError } = await supabase
            .from("admin_users") // Changed from admin_profiles to admin_users
            .select("*")
            .eq("id", user.id)
            .single();

          if (profileError) {
            console.error("Error fetching user profile data:", profileError);

            // Try to create the profile if it doesn't exist
            if (profileError.code === 'PGRST116') {
              console.log("Profile doesn't exist, creating one");
              const { error: insertError } = await supabase
                .from("admin_users")
                .insert([{
                  id: user.id,
                  email: user.email,
                  name: user.user_metadata?.name || user.email,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString()
                }]);

              if (insertError) {
                console.error("Error creating profile:", insertError);
                toast({
                  title: "خطأ",
                  description: "تعذر إنشاء ملف المستخدم",
                  variant: "destructive",
                });
              } else {
                // Try fetching again
                const { data: newUserData, error: newError } = await supabase
                  .from("admin_users")
                  .select("*")
                  .eq("id", user.id)
                  .single();

                if (newError) {
                  console.error("Error fetching new profile:", newError);
                } else {
                  setUser({
                    id: user.id,
                    email: user.email || '',
                    profile: newUserData
                  });
                  return;
                }
              }
            }

            // If we reach here, we still have an error
            toast({
              title: "خطأ",
              description: "حدث خطأ أثناء جلب بيانات المستخدم",
              variant: "destructive",
            });

            // Still show the page with basic user information
            setUser({
              id: user.id,
              email: user.email || '',
            });
            return;
          }

          console.log("User profile data retrieved:", userData);
          setUser({
            id: user.id,
            email: user.email || '',
            profile: userData
          });
        } catch (dataError) {
          console.error("Exception fetching profile data:", dataError);
          toast({
            title: "خطأ",
            description: "حدث خطأ أثناء جلب بيانات المستخدم",
            variant: "destructive",
          });

          // Still show the page with basic user information
          setUser({
            id: user.id,
            email: user.email || '',
          });
        }
      } catch (error) {
        console.error("Unexpected error in fetchUserProfile:", error);
        toast({
          title: "خطأ",
          description: "حدث خطأ غير متوقع",
          variant: "destructive",
        });
        navigate("/admin/login");
      } finally {
        setLoading(false);
      }
    };

    fetchUserProfile();
  }, [navigate, toast]);

  return (
    <div className="min-h-screen bg-[#fcfaff] rtl">
      {/* Background Decorative Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[10%] -right-[10%] w-[40%] h-[40%] rounded-full bg-purple-50/50 blur-[120px]" />
        <div className="absolute -bottom-[10%] -left-[10%] w-[40%] h-[40%] rounded-full bg-orange-50/50 blur-[120px]" />
      </div>

      <div className="container mx-auto py-8 px-4 relative z-10">
        {/* Header Section */}
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="bg-white rounded-xl shadow-lg border-0 overflow-hidden mb-8 relative"
        >
          {/* Decorative Top Border */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-noor-purple via-purple-500 to-noor-orange"></div>

          <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row justify-between items-center gap-4 bg-gradient-to-br from-purple-50/50 via-white to-orange-50/50">
            <div className="flex items-center">
              <div className="relative mr-5">
                {/* Spinning Rings Effect */}
                <div className="absolute inset-0 bg-gradient-to-r from-noor-purple to-noor-orange rounded-full blur-lg opacity-40 animate-pulse"></div>
                <img
                  src="https://noor.com.sa/wp-content/themes/noor/images/apple-touch-icon-72x72.png"
                  alt="Noor Logo"
                  className="h-14 w-14 md:h-16 md:w-16 relative z-10 animate-spin-slow drop-shadow-md"
                  style={{ animationDuration: '20s' }}
                />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-extrabold bg-gradient-to-r from-noor-purple to-noor-orange bg-clip-text text-transparent tracking-tight">الملف الشخصي</h1>
                <p className="text-sm md:text-base text-gray-500 font-medium mt-1">إدارة معلومات الحساب وكلمة المرور</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mt-4 md:mt-0">
              <Link to="/">
                <Button
                  variant="ghost"
                  size="sm"
                  className="flex items-center gap-2 text-gray-600 hover:text-noor-purple hover:bg-purple-50"
                >
                  <Home size={16} /> الصفحة الرئيسية
                </Button>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                className="flex items-center gap-2 text-gray-600 hover:text-noor-purple hover:bg-purple-50"
                onClick={() => navigate("/admin/dashboard")}
              >
                <ArrowLeft size={16} /> لوحة التحكم
              </Button>
            </div>
          </div>
        </motion.div>

        {loading ? (
          <div className="flex flex-col justify-center items-center h-[400px] space-y-4">
            <div className="relative">
              <div className="h-16 w-16 rounded-full border-4 border-gray-100 animate-pulse"></div>
              <div className="absolute inset-0 h-16 w-16 rounded-full border-t-4 border-noor-purple animate-spin"></div>
            </div>
            <p className="text-gray-400 font-bold animate-pulse">جاري تحميل البيانات...</p>
          </div>
        ) : (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start"
          >
            {/* Account Info Card */}
            <div className="xl:col-span-5 space-y-6">
              <Card className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden group hover:shadow-xl transition-all duration-500">
                <CardHeader className="p-8 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-purple-50 flex items-center justify-center text-noor-purple group-hover:bg-noor-purple group-hover:text-white transition-colors duration-500">
                      <User className="h-5 w-5" />
                    </div>
                    <CardTitle className="text-xl font-black text-gray-900 tracking-tight">معلومات الحساب</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="p-8 pt-4">
                  <ProfileInfo user={user} />
                </CardContent>
              </Card>

              {/* Status Badge or Additional Info can go here */}
              <div className="bg-gradient-to-br from-noor-purple/5 to-purple-100/30 p-8 rounded-3xl border border-purple-100/50">
                <p className="text-xs font-black text-noor-purple/60 uppercase tracking-widest mb-4">حالة الحساب</p>
                <div className="flex items-center gap-3">
                  <div className="h-3 w-3 rounded-full bg-green-500 animate-pulse" />
                  <span className="font-bold text-gray-700">النشاط: مفعل بالكامل</span>
                </div>
              </div>
            </div>

            {/* Change Password Card */}
            <Card className="xl:col-span-7 bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden group hover:shadow-xl transition-all duration-500">
              <CardHeader className="p-8 pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-orange-50 flex items-center justify-center text-noor-orange group-hover:bg-noor-orange group-hover:text-white transition-colors duration-500">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-xl font-black text-gray-900 tracking-tight">تغيير كلمة المرور</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-8 pt-4">
                <div className="mb-6 p-4 bg-orange-50/50 rounded-2xl border border-orange-100/50">
                  <p className="text-sm text-orange-800 leading-relaxed font-medium">
                    للأمان وحماية حسابك، يرجى استخدام كلمة مرور قوية تتكون من مزيج من الأحرف والأرقام والرموز.
                  </p>
                </div>
                {user && <ChangePasswordForm userId={user.id} />}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default ProfilePage;
