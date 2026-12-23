
import React, { useState, useEffect } from "react";
import { useLanguage } from "@/i18n/LanguageContext";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Home, Phone, Briefcase } from "lucide-react";
import LanguageSwitcher from "./LanguageSwitcher";
import HomeSidebar from "./HomeSidebar";

const Header = () => {
  const { language, t, dir } = useLanguage();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  // تتبع التمرير لتغيير شكل الهيدر وحساب التقدم
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      setScrolled(scrollY > 20);

      // حساب نسبة التمرير
      const windowHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const progress = windowHeight > 0 ? (scrollY / windowHeight) * 100 : 0;
      setScrollProgress(progress);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // قائمة التنقل
  const navigationItems = [
    {
      path: '/',
      label: language === 'ar' ? 'الرئيسية' : 'Home',
      icon: Home
    },
    {
      path: '/services',
      label: language === 'ar' ? 'الخدمات' : 'Services',
      icon: Briefcase
    },
    {
      path: '/contact',
      label: language === 'ar' ? 'اتصل بنا' : 'Contact',
      icon: Phone
    }
  ];

  return (
    <motion.header
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className={`w-full sticky top-0 z-40 transition-all duration-700 ease-out ${scrolled
        ? 'bg-white/90 backdrop-blur-2xl backdrop-saturate-150 shadow-2xl border-b-2 border-purple-100 shadow-[0_8px_30px_rgba(139,92,246,0.12)]'
        : 'bg-gradient-to-t from-purple-600 via-purple-500 to-orange-400 shadow-2xl border-b-2 border-white/20'
        }`}
      dir={dir}
    >
      {/* شريط التقدم عند التمرير - باستخدام الألوان الأصلية */}
      <motion.div
        className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-noor-purple via-purple-600 to-noor-orange shadow-lg shadow-purple-500/20"
        style={{ width: `${scrollProgress}%` }}
        initial={{ opacity: 0 }}
        animate={{ opacity: scrolled ? 1 : 0 }}
        transition={{ duration: 0.3 }}
      />

      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4 pr-16 sm:pr-20">
          {/* الشعار والعنوان */}
          <Link to="/" className="flex items-center shrink-0">
            <motion.div
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 300 }}
              className="flex items-center gap-3 cursor-pointer"
            >
              <div className="w-10 h-10 bg-white/95 p-1.5 rounded-xl shadow-md flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src="./favicon.ico"
                  alt="Noor Khoy"
                  className="w-full h-full object-cover object-top scale-125 translate-y-0.5"
                />
              </div>
              <div className="leading-tight">
                <h1
                  className={`font-black text-lg lg:text-xl tracking-tight transition-colors duration-300 ${
                    scrolled
                      ? 'bg-gradient-to-r from-[#50266F] to-[#F17B21] bg-clip-text text-transparent'
                      : 'text-white drop-shadow-sm'
                  }`}
                >
                  {language === 'ar' ? 'نور خوي' : 'Noor Khoy'}
                </h1>
                <p
                  className={`text-[11px] lg:text-xs font-semibold transition-colors duration-300 ${
                    scrolled ? 'text-slate-500' : 'text-white/90'
                  }`}
                >
                  {language === 'ar' ? 'شريكك الموثوق للوقود' : 'Your Trusted Fuel Partner'}
                </p>
              </div>
            </motion.div>
          </Link>

          {/* التنقل للشاشات الكبيرة */}
          <nav className="hidden lg:flex items-center gap-1.5">
            {navigationItems.map((item) => {
              const isActive = location.pathname === item.path;
              const Icon = item.icon;

              return (
                <Link key={item.path} to={item.path} className="no-underline">
                  <div
                    className={`relative h-10 px-4 rounded-xl flex items-center gap-2 overflow-hidden transition-colors duration-200 ${
                      isActive
                        ? 'text-white'
                        : scrolled
                          ? 'text-slate-700 hover:bg-purple-50 hover:text-[#50266F]'
                          : 'text-white/85 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="headerActiveNavPill"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        className={`absolute inset-0 rounded-xl ${
                          scrolled
                            ? 'bg-gradient-to-r from-[#50266F] to-[#F17B21] shadow-md'
                            : 'bg-white/25 border border-white/30 backdrop-blur-sm shadow-sm'
                        }`}
                      />
                    )}
                    <Icon className="w-4 h-4 relative z-10 shrink-0" />
                    <span className="font-bold text-sm relative z-10 whitespace-nowrap">
                      {item.label}
                    </span>
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* أدوات الهيدر - زر اللغة */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSwitcher
              variant="ghost"
              lightOnDark={!scrolled}
              className={`${scrolled
                ? 'h-10 text-slate-700 bg-slate-100/80 hover:bg-purple-50 hover:text-[#50266F] border border-purple-200'
                : 'h-10 text-white bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/30'
                } transition-all duration-300 rounded-xl px-3 sm:px-4 text-xs sm:text-sm font-bold shadow-xs`}
            />
          </div>
        </div>
      </div>
    </motion.header>
  );
};

export default Header;
