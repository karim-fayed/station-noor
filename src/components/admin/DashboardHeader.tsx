import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { LogOut, Plus, UserCog, User, Home, AlertTriangle, Database, Shield, Trash2, Loader2, Activity, Bell } from "lucide-react";
import { Link } from "react-router-dom";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import DataMigrationButton from "./DataMigrationButton";
import { useLanguage } from "@/i18n/LanguageContext";

interface DashboardHeaderProps {
  onLogout: () => void;
}

const DashboardHeader = ({
  onLogout,
}: DashboardHeaderProps) => {
  const { language } = useLanguage();

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-purple-100/80 overflow-hidden mb-1 relative">
      <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-noor-purple via-purple-500 to-noor-orange" />
      <div className="p-5 md:p-6 flex flex-col md:flex-row justify-between items-center gap-4 bg-gradient-to-br from-purple-50/50 via-white to-orange-50/50">
        <div className="flex items-center">
          <div className="relative mr-5">
            <div className="absolute inset-0 bg-gradient-to-r from-noor-purple to-noor-orange rounded-full blur-xl opacity-30 animate-pulse"></div>
            <img
              src="https://noor.com.sa/wp-content/themes/noor/images/apple-touch-icon-72x72.png"
              alt="Noor Logo"
              className="h-14 w-14 md:h-16 md:w-16 relative z-10 animate-spin-slow drop-shadow-xl"
              style={{ animationDuration: "20s" }}
            />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-black bg-gradient-to-r from-noor-purple to-noor-orange bg-clip-text text-transparent tracking-tight">
              {language === 'ar' ? 'لوحة تحكم نور خوي' : 'Noor Khoy Dashboard'}
            </h1>
            <p className="text-sm md:text-base text-gray-500 font-bold flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse"></span>
              {language === 'ar' ? 'النظام يعمل بكفاءة' : 'System Operational'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <LanguageSwitcher
            variant="ghost"
            size="sm"
            className="text-gray-600 hover:text-noor-purple hover:bg-purple-50 h-10 shadow-sm"
          />

          <div className="h-8 w-px bg-gray-200 mx-1 hidden md:block"></div>

          <Link to="/admin/dashboard">
            <Button
              variant="ghost"
              size="sm"
              className="text-gray-600 hover:text-noor-purple hover:bg-purple-50 gap-2 h-10 font-bold rounded-full transition-all px-4"
            >
              <Home size={18} className="text-noor-purple" />
              <span className="hidden md:inline">{language === 'ar' ? 'الرئيسية' : 'Home'}</span>
            </Button>
          </Link>

          <Link to="/admin/profile">
            <Button
              variant="ghost"
              size="sm"
              className="text-gray-600 hover:text-noor-purple hover:bg-purple-50 gap-2 h-10 font-bold rounded-full transition-all px-4"
            >
              <User size={18} className="text-noor-purple" />
              <span className="hidden md:inline">{language === 'ar' ? 'الملف الشخصي' : 'Profile'}</span>
            </Button>
          </Link>

          <Button
            variant="ghost"
            size="sm"
            className="text-red-600 hover:text-red-700 hover:bg-red-50 gap-2 h-10 font-bold rounded-full transition-all px-4"
            onClick={onLogout}
          >
            <LogOut size={18} />
            <span className="hidden md:inline">{language === 'ar' ? 'خروج' : 'Logout'}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};


export default DashboardHeader;
