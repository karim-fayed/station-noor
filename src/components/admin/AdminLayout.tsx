import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Bell,
  Users,
  Database,
  Star,
  Activity,
  Mail,
  Menu,
  X,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Home,
  Shield,
  Sparkles,
  ExternalLink
} from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { cn } from '@/lib/utils';
import { adminLogout } from '@/services/stationService';
import { useToast } from '@/hooks/use-toast';

interface AdminLayoutProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children, title, subtitle }) => {
  const { language } = useLanguage();
  const isAr = language === 'ar';
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { toast } = useToast();

  // The 7 Standardized Admin Sections
  const menuSections = [
    {
      id: 'management',
      path: '/admin/dashboard',
      icon: LayoutDashboard,
      label: isAr ? 'الإدارة' : 'Management',
      description: isAr ? 'إدارة محطات الوقود والبيانات' : 'Manage fuel stations'
    },
    {
      id: 'notifications',
      path: '/admin/notifications',
      icon: Bell,
      label: isAr ? 'الإشعارات' : 'Notifications',
      description: isAr ? 'إرسال وتتبع إشعارات FCM' : 'FCM push notifications'
    },
    {
      id: 'users',
      path: '/admin/users',
      icon: Users,
      label: isAr ? 'المستخدمين' : 'Users',
      description: isAr ? 'حسابات المشرفين والأمان' : 'Admin users & permissions'
    },
    {
      id: 'database',
      path: '/admin/database',
      icon: Database,
      label: isAr ? 'قواعد البيانات' : 'Databases',
      description: isAr ? 'صحة الجداول والهجرات' : 'Table health & diagnostics'
    },
    {
      id: 'feedbacks',
      path: '/admin/feedbacks',
      icon: Star,
      label: isAr ? 'التقييمات' : 'Feedbacks',
      description: isAr ? 'تقييمات وآراء العملاء' : 'Customer ratings & reviews'
    },
    {
      id: 'activity-reports',
      path: '/admin/activity-reports',
      icon: Activity,
      label: isAr ? 'النظام والبيانات' : 'System & Data',
      description: isAr ? 'سجلات النشاط والتحليلات العميقة' : 'Activity logs & analytics'
    },
    {
      id: 'contact-messages',
      path: '/admin/contact-messages',
      icon: Mail,
      label: isAr ? 'الرسائل' : 'Messages',
      description: isAr ? 'رسائل واستفسارات الزوار' : 'Inquiries & support messages'
    }
  ];

  const handleLogout = async () => {
    try {
      await adminLogout();
      navigate('/admin/login', { replace: true });
      toast({
        title: isAr ? 'تم تسجيل الخروج بنجاح' : 'Logged out successfully',
        description: isAr ? 'تم تسجيل خروجك من لوحة الإدارة' : 'You have been logged out from admin'
      });
    } catch (err) {
      navigate('/admin/login', { replace: true });
    }
  };

  const isActive = (path: string) => {
    if (path === '/admin/dashboard') {
      return location.pathname === '/admin/dashboard';
    }
    return location.pathname.startsWith(path);
  };

  return (
    <div
      className="min-h-screen bg-gradient-to-br from-slate-50 via-purple-50/20 to-orange-50/20 flex flex-col lg:flex-row"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar Navigation */}
      <aside
        className={cn(
          'fixed inset-y-0 z-50 w-72 bg-white/95 backdrop-blur-md border-slate-200/80 shadow-xl lg:shadow-xs lg:static lg:block transition-transform duration-300 ease-in-out',
          isAr ? 'right-0 border-l' : 'left-0 border-r',
          sidebarOpen ? 'translate-x-0' : (isAr ? 'translate-x-full lg:translate-x-0' : '-translate-x-full lg:translate-x-0')
        )}
      >
        <div className="flex flex-col h-full">
          {/* Sidebar Brand Header */}
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <Link to="/admin/dashboard" className="flex items-center gap-3">
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-noor-purple to-noor-orange rounded-full blur-md opacity-40 animate-pulse" />
                <img
                  src="https://noor.com.sa/wp-content/themes/noor/images/apple-touch-icon-72x72.png"
                  alt="Noor Logo"
                  className="h-10 w-10 relative z-10 drop-shadow"
                />
              </div>
              <div>
                <span className="font-black text-base bg-gradient-to-r from-noor-purple to-noor-orange bg-clip-text text-transparent">
                  {isAr ? 'محطات نور' : 'Noor Stations'}
                </span>
                <span className="block text-2xs font-semibold text-slate-400">
                  {isAr ? 'لوحة الإدارة الموحدة' : 'Admin Control Center'}
                </span>
              </div>
            </Link>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 h-8 w-8 text-slate-400 hover:text-slate-600 rounded-lg"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          {/* Quick System Badge */}
          <div className="px-4 pt-4 pb-2">
            <div className="p-3 rounded-xl bg-gradient-to-r from-purple-50/80 to-orange-50/80 border border-purple-100/60 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-slate-700">
                  {isAr ? 'النظام متصل ونشط' : 'System Operational'}
                </span>
              </div>
              <Badge variant="outline" className="text-2xs bg-white text-noor-purple border-purple-200 font-bold px-2 py-0">
                v2.6
              </Badge>
            </div>
          </div>

          {/* Nav Items List */}
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
            <p className="px-3 pb-1 text-2xs font-bold text-slate-400 uppercase tracking-wider">
              {isAr ? 'الأقسام الرئيسية' : 'Main Sections'}
            </p>

            {menuSections.map((item) => {
              const active = isActive(item.path);
              const Icon = item.icon;

              return (
                <Link
                  key={item.id}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    'group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-200',
                    active
                      ? 'bg-gradient-to-r from-noor-purple to-noor-orange text-white shadow-md shadow-purple-500/15'
                      : 'text-slate-600 hover:bg-purple-50/60 hover:text-noor-purple'
                  )}
                >
                  <Icon className={cn('w-4 h-4 shrink-0 transition-transform group-hover:scale-110', active ? 'text-white' : 'text-slate-400 group-hover:text-noor-purple')} />
                  <div className="flex-1 truncate">
                    <span>{item.label}</span>
                  </div>
                  {active && (
                    <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0 animate-ping" />
                  )}
                </Link>
              );
            })}
          </div>

          {/* Footer Navigation Actions */}
          <div className="p-3 border-t border-slate-100 space-y-1">
            <Link
              to="/"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <ExternalLink className="w-4 h-4 text-slate-400" />
              <span>{isAr ? 'عرض الموقع العام' : 'View Public Site'}</span>
            </Link>

            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4 text-red-500" />
              <span>{isAr ? 'تسجيل الخروج' : 'Logout'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 text-slate-600 hover:text-noor-purple rounded-xl"
              >
                <Menu className="w-5 h-5" />
              </Button>

              <div>
                <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {title || (isAr ? 'لوحة تحكم نور خوي' : 'Noor Admin Dashboard')}
                </h1>
                {subtitle && (
                  <p className="text-2xs sm:text-xs text-slate-500 hidden sm:block truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <LanguageSwitcher
                variant="ghost"
                size="sm"
                className="text-slate-600 hover:text-noor-purple hover:bg-purple-50 h-8 text-xs rounded-xl"
              />

              <div className="h-6 w-px bg-slate-200 hidden sm:block" />

              <div className="flex items-center gap-2 pl-1">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-noor-purple to-noor-orange flex items-center justify-center text-white text-xs font-black shadow-xs">
                  <span>A</span>
                </div>
                <div className="hidden md:block text-right">
                  <span className="block text-xs font-bold text-slate-800 leading-tight">
                    {isAr ? 'المشرف المسؤول' : 'Administrator'}
                  </span>
                  <span className="block text-2xs text-slate-400">
                    {isAr ? 'صلاحيات كاملة' : 'Full Permissions'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
