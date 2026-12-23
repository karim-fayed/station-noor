import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { motion } from "framer-motion";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-tr from-purple-700 via-pink-500 to-orange-400">
      {/* Particles floating in the background */}
      <div className="absolute inset-0">
        {[...Array(30)].map((_, i) => (
          <motion.div
            key={i}
            animate={{
              y: ["-10vh", "110vh"],
              x: [`${Math.random() * 100}vw`, `${Math.random() * 100}vw`],
              opacity: [0, 1, 0],
              scale: [0.5, 1, 0.5],
            }}
            transition={{
              duration: 10 + Math.random() * 10,
              repeat: Infinity,
              ease: "linear",
              delay: Math.random() * 5,
            }}
            className="absolute text-white text-2xl select-none"
          >
            ✨
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: -50, scale: 0.8 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="relative text-center p-8 bg-white/10 backdrop-blur-3xl rounded-3xl shadow-2xl"
      >
        {/* الرقم 404 بتأثير ثلاثي الأبعاد */}
        <motion.h1
          initial={{ rotateY: 0, scale: 0 }}
          animate={{ rotateY: 360, scale: 1 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          className="text-[8rem] md:text-[10rem] font-extrabold text-white drop-shadow-xl mb-4"
          style={{ textShadow: "0 0 20px rgba(255,255,255,0.7)" }}
        >
          404
        </motion.h1>

        {/* الرسالة */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 1 }}
          className="text-lg md:text-2xl text-white/90 mb-6 font-medium"
        >
          يبدو أنك ضللت الطريق! هذه الصفحة غير موجودة.
        </motion.p>

        {/* زر العودة */}
        <motion.div
          whileHover={{ scale: 1.1, rotate: [0, 5, -5, 0] }}
          whileTap={{ scale: 0.95 }}
          className="inline-block"
        >
          <Link
            to="/"
            className="px-8 py-4 bg-white/90 text-purple-700 font-bold rounded-xl shadow-2xl hover:bg-white hover:text-purple-900 transition-all duration-300"
          >
            العودة للرئيسية
          </Link>
        </motion.div>

        {/* نجوم متوهجة إضافية */}
        <motion.div
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute top-10 left-1/4 text-white/50 text-6xl select-none"
        >
          🌟
        </motion.div>
        <motion.div
          animate={{ rotate: [360, 0] }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className="absolute bottom-20 right-1/3 text-white/40 text-7xl select-none"
        >
          ✨
        </motion.div>
      </motion.div>
    </div>
  );
};

export default NotFound;