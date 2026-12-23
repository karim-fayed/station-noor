
import { useLanguage } from "@/i18n/LanguageContext";
import { motion } from "framer-motion";

const LoginHeader = () => {
  const { language } = useLanguage();
  const isRTL = language === 'ar';

  const textVariants = {
    hidden: { opacity: 0, y: -20 },
    visible: (i: number) => ({
      opacity: 1,
      y: 0,
      transition: {
        delay: 0.3 + i * 0.1,
        duration: 0.8,
        ease: "easeOut"
      }
    })
  };

  return (
    <div className={`text-center mb-8 ${isRTL ? 'rtl' : 'ltr'}`}>
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{
          type: "spring",
          stiffness: 100,
          damping: 10,
          delay: 0.2
        }}
        className="flex justify-center relative mb-6"
      >
        <div className="absolute inset-0 bg-white/20 blur-3xl rounded-full scale-150 animate-pulse"></div>
        <img
          src="/lovable-uploads/7d04d515-ba22-4ed7-9bba-9b93a0f1eba3.png"
          alt="Noor Stations Logo"
          className="h-32 w-auto drop-shadow-2xl relative z-10 hover:scale-105 transition-transform duration-500"
        />
      </motion.div>

      <motion.h2
        custom={0}
        initial="hidden"
        animate="visible"
        variants={textVariants}
        className="mt-6 text-3xl md:text-4xl font-extrabold text-white tracking-tight"
      >
        {isRTL ? 'لوحة المشرفين' : 'Admin Portal'}
      </motion.h2>

      <motion.div
        custom={1}
        initial="hidden"
        animate="visible"
        variants={textVariants}
        className="mt-3 flex items-center justify-center gap-2"
      >
        <span className="h-px w-8 bg-white/40"></span>
        <p className="text-white/90 font-medium text-lg">
          {isRTL ? 'محطات نور خوي للوقود' : 'Noor Khoy Fuel Stations'}
        </p>
        <span className="h-px w-8 bg-white/40"></span>
      </motion.div>
    </div>
  );
};

export default LoginHeader;
