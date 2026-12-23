import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Menu, Home, Info, Phone, Settings } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/i18n/LanguageContext";
import { motion } from "framer-motion";
import LanguageSwitcher from "./LanguageSwitcher";

interface HomeSidebarProps {
  onClose?: () => void;
}

const HomeSidebar: React.FC<HomeSidebarProps> = ({ onClose }) => {
  const [open, setOpen] = useState(false);
  const { t, language } = useLanguage();

  const handleClose = () => {
    setOpen(false);
    if (onClose) onClose();
  };

  const menuItems = [
    {
      icon: <Home size={20} />,
      label: t('common', 'home'),
      href: '/',
    },
    {
      icon: <Settings size={20} />,
      label: language === 'ar' ? 'الخدمات' : 'Services',
      href: '/services',
    },

    {
      icon: <Phone size={20} />,
      label: language === 'ar' ? 'اتصل بنا' : 'Contact Us',
      href: '/contact',
    },
    {
      icon: <Settings size={20} />, // يمكنك تغيير الأيقونة إذا رغبت
      label: language === 'ar' ? 'لوحة التحكم' : 'Admin Panel',
      href: '/admin/dashboard',
    },
  ];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="text-white hover:bg-white/20 rounded-lg h-10 w-10 shadow-md backdrop-blur-sm bg-white/10 border border-white/20 transition-all duration-300 hover:scale-105 flex items-center justify-center"
        >
          <Menu size={18} />
        </Button>
      </SheetTrigger>
      <SheetContent side={language === 'ar' ? 'left' : 'right'} className="p-0 w-[280px] bg-gradient-to-b from-white to-purple-50">
        <div className="sr-only">
          <SheetHeader>
            <SheetTitle>{language === 'ar' ? 'القائمة الرئيسية' : 'Main Menu'}</SheetTitle>
          </SheetHeader>
        </div>
        <div className="flex flex-col h-full">
          <div className="p-4 border-b border-gray-100">
            <div className="flex justify-center items-center mb-4">
              <div>
                <h3 className="font-bold text-lg bg-gradient-to-r from-noor-purple to-noor-orange bg-clip-text text-transparent flex items-center justify-center">
                  {language === 'ar' ? (
                    <>
                      <span>محطات نور خوي</span>
                      <div className="relative mr-2">
                        <img
                          src="https://noor.com.sa/wp-content/themes/noor/images/apple-touch-icon-72x72.png"
                          alt="Noor Logo"
                          className="h-10 w-10 animate-spin-slow"
                          style={{ animationDuration: '15s' }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-noor-purple to-noor-orange rounded-full blur-md opacity-30 animate-pulse" style={{ animationDuration: '3s' }}></div>
                      </div>
                    </>
                  ) : (
                    <>
                      <span>Noor Khoy Stations</span>
                      <div className="relative ml-2">
                        <img
                          src="https://noor.com.sa/wp-content/themes/noor/images/apple-touch-icon-72x72.png"
                          alt="Noor Logo"
                          className="h-10 w-10 animate-spin-slow"
                          style={{ animationDuration: '15s' }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-noor-purple to-noor-orange rounded-full blur-md opacity-30 animate-pulse" style={{ animationDuration: '3s' }}></div>
                      </div>
                    </>
                  )}
                </h3>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-auto py-4">
            <nav className="px-2 space-y-2">
              {menuItems.map((item, index) => (
                <Link
                  key={index}
                  to={item.href}
                  onClick={handleClose}
                  className="no-underline"
                >
                  <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-white/10 transition-all duration-200 group">
                    <div className="flex items-center justify-center w-10 h-10 rounded-full bg-white/10 group-hover:bg-white/20 transition-all duration-200">
                      <span className="text-noor-purple">{item.icon}</span>
                    </div>
                    <div>
                      <span className="font-medium">{item.label}</span>
                    </div>
                  </div>
                </Link>
              ))}

            </nav>
          </div>

          <div className="p-4 border-t border-gray-100 bg-gradient-to-r from-purple-50 to-orange-50">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="space-y-3"
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="w-2 h-2 bg-gradient-to-r from-noor-purple to-noor-orange rounded-full animate-pulse"></div>
                <span className="text-gray-600 text-sm font-medium">
                  {language === 'ar' ? 'تغيير اللغة' : 'Change Language'}
                </span>
              </div>
              <LanguageSwitcher
                variant="outline"
                className="w-full bg-white hover:bg-gradient-to-r hover:from-purple-50 hover:to-orange-50 border-2 border-gray-200 hover:border-noor-purple/30 transition-all duration-300 font-medium"
              />
            </motion.div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default HomeSidebar;
