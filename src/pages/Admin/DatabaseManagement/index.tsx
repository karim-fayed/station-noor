import React from "react";
import { motion } from "framer-motion";
import AuthGuard from "@/components/admin/AuthGuard";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import DatabaseAdvisor from "@/components/admin/DatabaseAdvisor";
import { useToast } from "@/hooks/use-toast";
import { adminLogout } from "@/services/stationService";
import { useNavigate, Link } from "react-router-dom";
import { Database, Home, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n/LanguageContext";

const DatabaseManagement = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isAr = language === 'ar';

  const handleLogout = async () => {
    try {
      await adminLogout();
      navigate("/admin/login", { replace: true });
      toast({
        title: isAr ? "تم تسجيل الخروج بنجاح" : "Logged out successfully",
        description: isAr ? "تم تسجيل خروجك من النظام بنجاح" : "You have been logged out",
      });
    } catch (error) {
      console.error("Error logging out:", error);
      navigate("/admin/login", { replace: true });
    }
  };

  return (
    <AuthGuard requireOwner={true}>
      <div className="min-h-screen bg-gradient-to-br from-white via-purple-50 to-orange-50 rtl p-4 md:p-8" dir={isAr ? 'rtl' : 'ltr'}>
        <div className="w-full max-w-none">
          <AdminPageHeader
            title={isAr ? "إدارة ومراقبة قواعد البيانات" : "Database Management & Health"}
            description={isAr ? "فحص صحة الجداول، الاتصال، أدوات الفحص المتقدمة وحالة السلامة" : "Verify tables, database connection, diagnostics, and security"}
            icon={Database}
            badgeText={isAr ? "حالة النظام: نشط" : "Status: Active"}
            badgeVariant="purple"
            backUrl="/admin/dashboard"
            breadcrumbs={[
              { label: isAr ? "قواعد البيانات" : "Database" }
            ]}
            actions={
              <div className="flex items-center gap-2">
                <Link to="/admin/dashboard">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex items-center gap-1.5 border-purple-200 text-noor-purple hover:bg-purple-50 rounded-xl h-9 text-xs font-bold"
                  >
                    <Home size={15} /> {isAr ? "الرئيسية" : "Home"}
                  </Button>
                </Link>
                <Button
                  onClick={handleLogout}
                  variant="ghost"
                  size="sm"
                  className="flex items-center gap-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-xl h-9 text-xs font-bold"
                >
                  <LogOut size={15} /> {isAr ? "تسجيل الخروج" : "Logout"}
                </Button>
              </div>
            }
          />

          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="mt-6"
          >
            <DatabaseAdvisor />
          </motion.div>
        </div>
      </div>
    </AuthGuard>
  );
};

export default DatabaseManagement;
