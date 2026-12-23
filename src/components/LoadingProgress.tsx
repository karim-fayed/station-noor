import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

interface LoadingProgressProps {
  isLoading: boolean;
  progress?: number;
  message?: string;
}

const LoadingProgress: React.FC<LoadingProgressProps> = ({
  isLoading,
  progress = 0,
  message = 'جاري التحميل...'
}) => {
  const [displayProgress, setDisplayProgress] = useState(0);

  useEffect(() => {
    if (isLoading) {
      // محاكاة تقدم التحميل
      const interval = setInterval(() => {
        setDisplayProgress(prev => {
          if (prev >= 90) return prev;
          return prev + Math.random() * 10;
        });
      }, 200);

      return () => clearInterval(interval);
    } else {
      // إكمال التحميل
      setDisplayProgress(100);
      setTimeout(() => setDisplayProgress(0), 500);
    }
  }, [isLoading]);

  if (!isLoading && displayProgress === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-sm"
    >
      <div className="h-1 bg-gray-200">
        <motion.div
          className="h-full bg-gradient-to-r from-noor-purple to-noor-orange"
          initial={{ width: 0 }}
          animate={{ width: `${displayProgress}%` }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        />
      </div>
      
      {message && (
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-center py-2 text-sm text-gray-600"
        >
          {message}
        </motion.div>
      )}
    </motion.div>
  );
};

export default LoadingProgress;
