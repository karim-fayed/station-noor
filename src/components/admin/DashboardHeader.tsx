import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LogOut, User, Home, Languages } from "lucide-react";
import { Link } from "react-router-dom";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/i18n/LanguageContext";

interface DashboardHeaderProps {
  onLogout: () => void;
  userRole?: string | null;
}

const DashboardHeader = ({ onLogout, userRole }: DashboardHeaderProps) => {
  const { language, setLanguage } = useLanguage();
  const isAr = language === "ar";

  const getRoleBadgeLabel = () => {
    if (!userRole) return null;
    if (userRole === "owner") return isAr ? "مالك النظام" : "Owner";
    if (userRole === "inspector") return isAr ? "مراقب ميداني" : "Inspector";
    if (userRole === "admin") return isAr ? "مشرف / مدير" : "Admin";
    if (userRole === "viewer") return isAr ? "مشاهدة فقط" : "Viewer";
    return userRole;
  };

  const roleLabel = getRoleBadgeLabel();

  return (
    <header
      className="sticky top-0 z-30 bg-white/95 backdrop-blur-md shadow-xs border-b border-purple-100/90 mb-3 sm:mb-4"
      dir={isAr ? "rtl" : "ltr"}
    >
      <div className="h-1 bg-gradient-to-r from-noor-purple via-purple-500 to-noor-orange" />
      <div className="px-3 py-2.5 sm:px-6 sm:py-3.5 flex items-center justify-between gap-2 bg-gradient-to-l from-purple-50/40 via-white to-orange-50/40">
        {/* Brand & Status */}
        <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 flex-1">
          <div className="relative shrink-0">
            <div className="absolute inset-0 bg-gradient-to-r from-noor-purple to-noor-orange rounded-full blur-md opacity-25" />
            <img
              src="https://noor.com.sa/wp-content/themes/noor/images/apple-touch-icon-72x72.png"
              alt="Noor Logo"
              className="h-9 w-9 sm:h-12 sm:w-12 relative z-10 animate-spin-slow drop-shadow-md rounded-xl"
              style={{ animationDuration: "24s" }}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h1 className="text-[13px] sm:text-xl md:text-2xl font-black bg-gradient-to-r from-noor-purple to-noor-orange bg-clip-text text-transparent tracking-tight truncate">
                {isAr ? "لوحة تحكم نور خوي" : "Noor Khoy Dashboard"}
              </h1>
              {roleLabel && (
                <Badge
                  variant="outline"
                  className="hidden sm:inline-flex text-[10px] font-bold px-2 py-0.5 bg-purple-50 text-noor-purple border-purple-200 shrink-0"
                >
                  {roleLabel}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="text-[10px] sm:text-xs text-slate-500 font-semibold truncate">
                {isAr ? "النظام يعمل بكفاءة" : "System Operational"}
              </span>
              {roleLabel && (
                <span className="sm:hidden text-[10px] font-bold px-1.5 py-0 rounded bg-purple-50 text-noor-purple border border-purple-200/70 whitespace-nowrap shrink-0">
                  {roleLabel}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Compact Action Controls */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Compact Language Toggle on Mobile */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setLanguage(isAr ? "en" : "ar")}
            title={isAr ? "Switch to English" : "التبديل للعربية"}
            className="sm:hidden text-slate-600 hover:text-noor-purple hover:bg-purple-50 h-8 w-8 p-0 font-bold rounded-lg border border-slate-200/80 bg-white shadow-2xs"
          >
            <Languages size={15} className="text-noor-purple" />
          </Button>

          {/* Full Language Switcher on Desktop */}
          <div className="hidden sm:block">
            <LanguageSwitcher
              variant="ghost"
              size="sm"
              className="text-slate-600 hover:text-noor-purple hover:bg-purple-50 h-10 px-3 rounded-xl border border-slate-200/80 bg-white shadow-2xs"
            />
          </div>

          <div className="h-6 w-px bg-slate-200 mx-0.5 hidden md:block" />

          <Link to="/admin/dashboard" title={isAr ? "الرئيسية" : "Home"}>
            <Button
              variant="ghost"
              size="sm"
              className="text-slate-600 hover:text-noor-purple hover:bg-purple-50 gap-1.5 h-8 w-8 sm:w-auto sm:h-10 p-0 sm:px-3 font-bold rounded-lg sm:rounded-xl border border-slate-200/80 bg-white shadow-2xs"
            >
              <Home size={15} className="text-noor-purple shrink-0" />
              <span className="hidden md:inline text-xs">
                {isAr ? "الرئيسية" : "Home"}
              </span>
            </Button>
          </Link>

          <Link to="/admin/profile" title={isAr ? "الملف الشخصي" : "Profile"}>
            <Button
              variant="ghost"
              size="sm"
              className="text-slate-600 hover:text-noor-purple hover:bg-purple-50 gap-1.5 h-8 w-8 sm:w-auto sm:h-10 p-0 sm:px-3 font-bold rounded-lg sm:rounded-xl border border-slate-200/80 bg-white shadow-2xs"
            >
              <User size={15} className="text-noor-purple shrink-0" />
              <span className="hidden md:inline text-xs">
                {isAr ? "الملف الشخصي" : "Profile"}
              </span>
            </Button>
          </Link>

          <Button
            variant="ghost"
            size="sm"
            title={isAr ? "خروج" : "Logout"}
            className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 gap-1.5 h-8 w-8 sm:w-auto sm:h-10 p-0 sm:px-3 font-bold rounded-lg sm:rounded-xl border border-rose-200/70 bg-rose-50/40 shadow-2xs"
            onClick={onLogout}
          >
            <LogOut size={15} className="shrink-0" />
            <span className="hidden md:inline text-xs">
              {isAr ? "خروج" : "Logout"}
            </span>
          </Button>
        </div>
      </div>
    </header>
  );
};

export default DashboardHeader;
