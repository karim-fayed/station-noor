import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from "@/components/ui/sheet";
import { Menu, Home, Info, Phone, Settings, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/i18n/LanguageContext";
import { motion, AnimatePresence } from "framer-motion";
import LanguageSwitcher from "./LanguageSwitcher";

interface FloatingMenuButtonProps {
  onClose?: () => void;
}

const FloatingMenuButton: React.FC<FloatingMenuButtonProps> = ({ onClose }) => {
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
      icon: <Settings size={20} />,
      label: language === 'ar' ? 'لوحة التحكم' : 'Admin Panel',
      href: '/admin/dashboard',
    },
  ];

  return (
    <>
      {/* الزر العائم - ظاهر على جميع الشاشات */}
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{
          delay: 0.5,
          type: "spring",
          stiffness: 260,
          damping: 20
        }}
        className="fixed top-3.5 right-3 sm:right-5 z-50"
      >
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <motion.button
              whileHover={{ scale: 1.1, rotate: 5 }}
              whileTap={{ scale: 0.95 }}
              animate={{
                // أنيميشن نبض خفيف مطابق لزر النصائح
                scale: [1, 1.03, 1],
                boxShadow: [
                  "0 8px 20px rgba(0,0,0,0.15)",
                  "0 12px 30px rgba(139, 92, 246, 0.25)",
                  "0 8px 20px rgba(0,0,0,0.15)"
                ]
              }}
              transition={{
                duration: 2.5,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className="bg-gradient-to-r from-noor-purple to-noor-orange text-white w-10 h-10 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 flex items-center justify-center"
              title={language === 'ar' ? 'القائمة الرئيسية' : 'Main Menu'}
              type="button"
            >
              {/* أيقونة متحركة */}
              <motion.div
                animate={open ? { rotate: 180 } : { rotate: 0 }}
                transition={{ duration: 0.3 }}
              >
                <AnimatePresence mode="wait">
                  {open ? (
                    <motion.div
                      key="close"
                      initial={{ rotate: -90, opacity: 0 }}
                      animate={{ rotate: 0, opacity: 1 }}
                      exit={{ rotate: 90, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <X className="w-4 h-4" />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="menu"
                      initial={{ rotate: 90, opacity: 0 }}
                      animate={{ rotate: 0, opacity: 1 }}
                      exit={{ rotate: -90, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Menu className="w-4 h-4" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>


            </motion.button>
          </SheetTrigger>

          <SheetContent
            side={language === 'ar' ? 'left' : 'right'}
            className="p-0 w-[280px] bg-gradient-to-b from-white to-purple-50"
          >
            <div className="sr-only">
              <SheetHeader>
                <SheetTitle>{language === 'ar' ? 'القائمة الرئيسية' : 'Main Menu'}</SheetTitle>
                <SheetDescription>{language === 'ar' ? 'الوصول السريع لخدمات محطات نور خوي' : 'Quick access to Noor Khoy Stations services'}</SheetDescription>
              </SheetHeader>
            </div>
            <div className="flex flex-col h-full">
              {/* رأس القائمة */}
              <div className="p-4 border-b border-gray-100">
                <div className="flex justify-center items-center mb-4">
                  <div>
                    <h3 className="font-bold text-lg bg-gradient-to-r from-noor-purple to-noor-orange bg-clip-text text-transparent flex items-center justify-center">
                      {language === 'ar' ? (
                        <>
                          <span>محطات نور خوي</span>
                          <div className="relative mr-2">
                            <motion.img
                              animate={{ rotate: 360 }}
                              transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                              src="https://noor.com.sa/wp-content/themes/noor/images/apple-touch-icon-72x72.png"
                              alt="Noor Logo"
                              className="h-10 w-10"
                            />
                            <motion.div
                              animate={{
                                scale: [1, 1.2, 1],
                                opacity: [0.3, 0.6, 0.3]
                              }}
                              transition={{ duration: 3, repeat: Infinity }}
                              className="absolute inset-0 bg-gradient-to-r from-noor-purple to-noor-orange rounded-full blur-md opacity-30"
                            />
                          </div>
                        </>
                      ) : (
                        <>
                          <span>Noor Khoy Stations</span>
                          <div className="relative ml-2">
                            <motion.img
                              animate={{ rotate: 360 }}
                              transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                              src="https://noor.com.sa/wp-content/themes/noor/images/apple-touch-icon-72x72.png"
                              alt="Noor Logo"
                              className="h-10 w-10"
                            />
                            <motion.div
                              animate={{
                                scale: [1, 1.2, 1],
                                opacity: [0.3, 0.6, 0.3]
                              }}
                              transition={{ duration: 3, repeat: Infinity }}
                              className="absolute inset-0 bg-gradient-to-r from-noor-purple to-noor-orange rounded-full blur-md opacity-30"
                            />
                          </div>
                        </>
                      )}
                    </h3>
                  </div>
                </div>
              </div>

              {/* عناصر القائمة */}
              <div className="flex-1 overflow-auto py-4">
                <nav className="px-2 space-y-2">
                  {menuItems.map((item, index) => (
                    <Link
                      key={index}
                      to={item.href}
                      onClick={handleClose}
                    >
                      <motion.div
                        initial={{ opacity: 0, x: language === 'ar' ? 20 : -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.1 * index }}
                        whileHover={{ scale: 1.02, x: language === 'ar' ? -5 : 5 }}
                        whileTap={{ scale: 0.98 }}
                        className="flex items-center gap-3 p-3 rounded-lg hover:bg-gradient-to-r hover:from-purple-50 hover:to-orange-50 transition-all duration-200 group"
                      >
                        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-white/10 group-hover:bg-gradient-to-r group-hover:from-noor-purple/20 group-hover:to-noor-orange/20 transition-all duration-200">
                          <span className="text-noor-purple group-hover:text-noor-orange transition-colors duration-200">{item.icon}</span>
                        </div>
                        <div>
                          <span className="font-medium text-gray-700 group-hover:text-noor-purple transition-colors duration-200">{item.label}</span>
                        </div>
                      </motion.div>
                    </Link>
                  ))}
                </nav>
              </div>

              {/* زر اللغة */}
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

        {/* تلميح نصي عند الـ hover */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8, x: 10 }}
          whileHover={{ opacity: 1, scale: 1, x: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="absolute top-1/2 transform -translate-y-1/2 left-16 bg-gradient-to-r from-gray-800 to-gray-700 text-white text-sm px-4 py-2 rounded-xl shadow-xl whitespace-nowrap pointer-events-none border border-gray-600"
        >
          <span className="font-medium">{language === 'ar' ? 'القائمة الرئيسية' : 'Main Menu'}</span>
          {/* سهم التلميح */}
          <div
            className="absolute top-1/2 transform -translate-y-1/2 w-3 h-3 bg-gradient-to-br from-gray-800 to-gray-700 rotate-45 -right-1.5 border-l border-t border-gray-600"
          />
        </motion.div>
      </motion.div>
    </>
  );
};

export default FloatingMenuButton;
