import React, { useState } from 'react';
import { Lightbulb } from 'lucide-react'; // أيقونة اللمبة من lucide-react
import { useLanguage } from '@/i18n/LanguageContext';
import { motion } from 'framer-motion';
import QuickTips from './QuickTips';

interface FloatingQuickTipsButtonProps {
  className?: string;
  iconClass?: string;
}

const FloatingQuickTipsButton: React.FC<FloatingQuickTipsButtonProps> = ({
  className = "relative bg-gradient-to-r from-purple-600 to-orange-400 text-white w-10 h-10 lg:w-14 lg:h-14 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 group flex items-center justify-center",
  iconClass = "w-5 h-5 lg:w-6 lg:h-6"
}) => {
  const { language } = useLanguage();
  const [showQuickTips, setShowQuickTips] = useState(false);

  const toggleQuickTips = () => {
    setShowQuickTips(!showQuickTips);
  };

  return (
    <>
      {/* الزر العائم */}
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{
          delay: 0.5,
          type: "spring",
          stiffness: 260,
          damping: 20
        }}
        className="fixed bottom-14 left-3 md:bottom-5 md:left-4 z-40"
      >
        <motion.button
          onClick={toggleQuickTips}
          whileHover={{ scale: 1.1, y: -3 }}
          whileTap={{ scale: 0.95 }}
          animate={{
            // أنيميشن نبض خفيف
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
          className={`${className} ${showQuickTips ? 'ring-4 ring-white/30' : ''}`}
          title={language === 'ar' ? 'النصائح السريعة' : 'Quick Tips'}
          type="button"
        >
          {/* أيقونة اللمبة */}
          <motion.div
            className="relative z-10"
            animate={showQuickTips ? { rotate: [0, 15, -15, 0] } : {}}
            transition={{ duration: 0.5, repeat: showQuickTips ? Infinity : 0 }}
          >
            <Lightbulb
              className={`${iconClass} text-white drop-shadow-sm`}
            />
          </motion.div>

          {/* تأثير الهالة عند الـ hover */}
          <motion.div
            className="absolute inset-0 -z-10 bg-gradient-to-r from-purple-400 to-orange-300 rounded-full opacity-0 group-hover:opacity-30 transition-opacity duration-300"
            animate={{
              scale: [1, 1.15, 1]
            }}
            transition={{
              duration: 2.5,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          />

          {/* تأثير النبض الخلفي (لا يغطي الأيقونة) */}
          {!showQuickTips && (
            <motion.div
              className="absolute inset-0 -z-10 bg-gradient-to-r from-purple-500 to-orange-400 rounded-full"
              animate={{
                scale: [1, 1.28, 1],
                opacity: [0.45, 0, 0.45]
              }}
              transition={{
                duration: 2.2,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            />
          )}
        </motion.button>

        {/* تلميح نصي عند الـ hover */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8, x: -10 }}
          whileHover={{ opacity: 1, scale: 1, x: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="absolute top-1/2 transform -translate-y-1/2 right-16 bg-gradient-to-r from-gray-800 to-gray-700 text-white text-sm px-4 py-2 rounded-xl shadow-xl whitespace-nowrap pointer-events-none border border-gray-600"
        >
          <span className="font-medium">{language === 'ar' ? 'النصائح السريعة' : 'Quick Tips'}</span>
          {/* سهم التلميح */}
          <div
            className="absolute top-1/2 transform -translate-y-1/2 w-3 h-3 bg-gradient-to-br from-gray-800 to-gray-700 rotate-45 -left-1.5 border-r border-b border-gray-600"
          />
        </motion.div>
      </motion.div>

      {/* مكون النصائح */}
      <QuickTips
        isVisible={showQuickTips}
        onClose={() => setShowQuickTips(false)}
      />
    </>
  );
};

export default FloatingQuickTipsButton;
