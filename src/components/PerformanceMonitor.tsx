import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, Clock, Zap, X } from 'lucide-react';

interface PerformanceMetrics {
  loadTime: number;
  memoryUsage: number;
  renderTime: number;
  networkLatency: number;
}

const PerformanceMonitor: React.FC = () => {
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    loadTime: 0,
    memoryUsage: 0,
    renderTime: 0,
    networkLatency: 0
  });
  const [isVisible, setIsVisible] = useState(false);
  const [isDev, setIsDev] = useState(false);

  useEffect(() => {
    // إظهار المراقب في وضع التطوير فقط
    setIsDev(import.meta.env.DEV);
    
    if (!import.meta.env.DEV) return;

    const updateMetrics = () => {
      // قياس وقت التحميل
      if (performance.getEntriesByType) {
        const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
        if (navigation) {
          setMetrics(prev => ({
            ...prev,
            loadTime: Math.round(navigation.loadEventEnd - navigation.navigationStart)
          }));
        }
      }

      // قياس استخدام الذاكرة
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        setMetrics(prev => ({
          ...prev,
          memoryUsage: Math.round(memory.usedJSHeapSize / 1048576) // MB
        }));
      }

      // قياس وقت الرسم
      if (performance.now) {
        const renderStart = performance.now();
        requestAnimationFrame(() => {
          const renderEnd = performance.now();
          setMetrics(prev => ({
            ...prev,
            renderTime: Math.round(renderEnd - renderStart)
          }));
        });
      }
    };

    // تحديث المقاييس كل ثانية
    const interval = setInterval(updateMetrics, 1000);
    updateMetrics(); // تحديث فوري

    return () => clearInterval(interval);
  }, []);

  // إظهار/إخفاء المراقب بالضغط على Ctrl+Shift+P
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'P') {
        setIsVisible(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, []);

  if (!isDev) return null;

  return (
    <>
      {/* زر إظهار المراقب */}
      {!isVisible && (
        <motion.button
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          onClick={() => setIsVisible(true)}
          className="fixed bottom-4 left-4 z-50 w-10 h-10 bg-gray-800 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-gray-700 transition-colors"
          title="مراقب الأداء (Ctrl+Shift+P)"
        >
          <Activity className="w-4 h-4" />
        </motion.button>
      )}

      {/* نافذة المراقب */}
      <AnimatePresence>
        {isVisible && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, x: -20, y: 20 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, x: -20, y: 20 }}
            className="fixed bottom-4 left-4 z-50 bg-gray-900 text-white rounded-lg p-4 shadow-2xl min-w-[250px]"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold flex items-center">
                <Activity className="w-4 h-4 mr-2" />
                مراقب الأداء
              </h3>
              <button
                onClick={() => setIsVisible(false)}
                className="text-gray-400 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center">
                  <Clock className="w-3 h-3 mr-1" />
                  وقت التحميل
                </span>
                <span className={`font-mono ${metrics.loadTime > 3000 ? 'text-red-400' : metrics.loadTime > 1000 ? 'text-yellow-400' : 'text-green-400'}`}>
                  {metrics.loadTime}ms
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center">
                  <Zap className="w-3 h-3 mr-1" />
                  الذاكرة
                </span>
                <span className={`font-mono ${metrics.memoryUsage > 50 ? 'text-red-400' : metrics.memoryUsage > 25 ? 'text-yellow-400' : 'text-green-400'}`}>
                  {metrics.memoryUsage}MB
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center">
                  <Activity className="w-3 h-3 mr-1" />
                  وقت الرسم
                </span>
                <span className={`font-mono ${metrics.renderTime > 16 ? 'text-red-400' : metrics.renderTime > 8 ? 'text-yellow-400' : 'text-green-400'}`}>
                  {metrics.renderTime}ms
                </span>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-gray-700 text-xs text-gray-400">
              اضغط Ctrl+Shift+P للإخفاء
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default PerformanceMonitor;
