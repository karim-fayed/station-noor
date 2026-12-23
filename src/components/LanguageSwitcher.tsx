import React from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { Button } from '@/components/ui/button';
import { Languages, Check } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { motion } from 'framer-motion';

interface LanguageSwitcherProps {
  variant?: 'default' | 'outline' | 'ghost' | 'secondary' | 'destructive' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  className?: string;
  lightOnDark?: boolean;
}

const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'outline',
  size = 'default',
  className = '',
  lightOnDark = false,
}) => {
  const { language, setLanguage, t, dir } = useLanguage();

  const languages = [
    { code: 'ar', name: t('common', 'arabic'), flag: '🇸🇦' },
    { code: 'en', name: t('common', 'english'), flag: '🇺🇸' }
  ];

  const handleLanguageChange = (lang: 'ar' | 'en') => {
    setLanguage(lang);
    // إضافة صوت عند تغيير اللغة
    const audio = new Audio('/click-sound.mp3');
    audio.volume = 0.3;
    audio.play().catch(() => {});
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <motion.div
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <Button 
            variant={variant} 
            size={size} 
            className={`flex items-center gap-2 ${className}`}
            dir={dir}
          >
            <Languages size={16} className={lightOnDark ? "text-white" : "text-noor-purple"} />
            <span className="font-semibold">{t('common', 'language')}</span>
            <motion.span
              key={language}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
              className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                lightOnDark
                  ? 'bg-white/25 text-white'
                  : 'bg-noor-purple/10 text-noor-purple'
              }`}
            >
              {language === 'ar' ? 'العربية' : 'English'}
            </motion.span>
          </Button>
        </motion.div>
      </DropdownMenuTrigger>
      <DropdownMenuContent 
        align="end" 
        className="min-w-[140px]"
      >
        {languages.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => handleLanguageChange(lang.code as 'ar' | 'en')}
            className={`flex items-center justify-between px-3 py-2 cursor-pointer transition-all duration-200 ${
              language === lang.code
                ? 'bg-noor-purple/10 text-noor-purple font-semibold'
                : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-lg">{lang.flag}</span>
              <span className="text-sm">{lang.name}</span>
            </div>
            
            {language === lang.code && (
              <motion.div
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2 }}
                className="text-noor-purple"
              >
                <Check size={16} />
              </motion.div>
            )}
          </DropdownMenuItem>
        ))}
        
        {/* فاصل */}
        <div className="border-t border-gray-200 my-1" />
        
        {/* معلومات إضافية */}
        <div className="px-3 py-2 text-xs text-gray-500">
          {t('common', 'changeLanguage')}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default LanguageSwitcher;
