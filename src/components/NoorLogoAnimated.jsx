import { motion } from "framer-motion";

const NoorLogoAnimated = ({ scrolled }) => {
    return (
        <div className="flex items-center gap-3">
            <motion.svg
                viewBox="0 0 200 200"
                width="60"
                height="60"
                initial="hidden"
                animate="visible"
            >
                <defs>
                    <linearGradient id="noorGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#6B21A8" />
                        <stop offset="100%" stopColor="#F97316" />
                    </linearGradient>
                </defs>

                {/* الجزء البنفسجي (ن) */}
                <motion.path
                    d="M140 30 
             Q170 30 170 60 
             L170 110 
             Q170 140 140 140"
                    stroke="#5B21B6"
                    strokeWidth="14"
                    fill="none"
                    strokeLinecap="round"
                    variants={{
                        hidden: { pathLength: 0 },
                        visible: {
                            pathLength: 1,
                            transition: { duration: 1.4, ease: "easeInOut" }
                        }
                    }}
                />

                {/* النقطة */}
                <motion.circle
                    cx="170"
                    cy="25"
                    r="8"
                    fill="#5B21B6"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 1.2, type: "spring" }}
                />

                {/* الجزء البرتقالي */}
                <motion.path
                    d="M60 30 
             Q40 60 60 90 
             Q80 120 60 150"
                    stroke="#EA580C"
                    strokeWidth="14"
                    fill="none"
                    strokeLinecap="round"
                    variants={{
                        hidden: { pathLength: 0 },
                        visible: {
                            pathLength: 1,
                            transition: { duration: 1.4, delay: 0.3, ease: "easeInOut" }
                        }
                    }}
                />

                {/* الخط السفلي */}
                <motion.rect
                    x="95"
                    y="155"
                    width="40"
                    height="12"
                    rx="4"
                    fill="#EA580C"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: 1.4, duration: 0.5 }}
                    style={{ originX: 0 }}
                />

                {/* نبضة احترافية */}
                <motion.circle
                    cx="100"
                    cy="100"
                    r="70"
                    stroke="url(#noorGrad)"
                    strokeWidth="2"
                    fill="transparent"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{
                        scale: [0, 1.1, 1],
                        opacity: [0, 0.3, 0]
                    }}
                    transition={{
                        delay: 1.6,
                        duration: 1.5
                    }}
                />
            </motion.svg>

            {/* النص */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.3, duration: 0.6 }}
            >
                <h1
                    className={`font-bold text-xl lg:text-2xl ${scrolled
                            ? "bg-gradient-to-r from-purple-700 to-orange-500 bg-clip-text text-transparent"
                            : "text-white"
                        }`}
                >
                    نور خوي
                </h1>
            </motion.div>
        </div>
    );
};

export default NoorLogoAnimated;