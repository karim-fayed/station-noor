import React from 'react';
import { motion } from 'framer-motion';

interface OptimizedLoadingProps {
  message?: string;
  showProgress?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const OptimizedLoading: React.FC<OptimizedLoadingProps> = ({
  message = 'جاري التحميل...',
  showProgress = false,
  size = 'md'
}) => {
  const sizeClasses = {
    sm: 'w-6 h-6',
    md: 'w-8 h-8',
    lg: 'w-12 h-12'
  };

  const containerSizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-12 h-12',
    lg: 'w-16 h-16'
  };

  return (
    <div className="flex flex-col items-center justify-center space-y-3">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.3 }}
        className={`${containerSizeClasses[size]} bg-gradient-to-r from-noor-purple to-noor-orange rounded-full flex items-center justify-center`}
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className={`${sizeClasses[size]} border-2 border-white border-t-transparent rounded-full`}
        />
      </motion.div>
      
      {message && (
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="text-gray-600 font-medium text-center"
        >
          {message}
        </motion.p>
      )}
      
      {showProgress && (
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: '100%' }}
          transition={{ duration: 2, ease: "easeInOut" }}
          className="h-1 bg-gradient-to-r from-noor-purple to-noor-orange rounded-full"
          style={{ maxWidth: '200px' }}
        />
      )}
    </div>
  );
};

export default OptimizedLoading;
