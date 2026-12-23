import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wifi, WifiOff, AlertCircle } from 'lucide-react';

const ConnectionStatus: React.FC = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showStatus, setShowStatus] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowStatus(true);
      setTimeout(() => setShowStatus(false), 3000);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowStatus(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // إظهار الحالة في البداية إذا كان غير متصل
    if (!navigator.onLine) {
      setShowStatus(true);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <AnimatePresence>
      {showStatus && (
        <motion.div
          initial={{ opacity: 0, y: -50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -50 }}
          transition={{ duration: 0.3 }}
          className={`
            fixed top-4 right-4 z-50 px-4 py-2 rounded-lg shadow-lg
            flex items-center space-x-2 rtl:space-x-reverse
            ${isOnline 
              ? 'bg-green-500 text-white' 
              : 'bg-red-500 text-white'
            }
          `}
        >
          {isOnline ? (
            <>
              <Wifi className="w-4 h-4" />
              <span className="text-sm font-medium">متصل بالإنترنت</span>
            </>
          ) : (
            <>
              <WifiOff className="w-4 h-4" />
              <span className="text-sm font-medium">غير متصل بالإنترنت</span>
            </>
          )}
        </motion.div>
      )}
      
      {/* مؤشر دائم صغير في الزاوية */}
      {!isOnline && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="fixed bottom-4 right-4 z-40 w-3 h-3 bg-red-500 rounded-full animate-pulse"
          title="غير متصل بالإنترنت"
        />
      )}
    </AnimatePresence>
  );
};

export default ConnectionStatus;
