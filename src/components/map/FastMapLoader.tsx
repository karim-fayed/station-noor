import React, { useState, useEffect, lazy, Suspense, memo } from 'react';
import { EmergencyLoading } from '@/components/ui/emergency-loading';
import ErrorBoundary from '@/components/ErrorBoundary';

// Import the map component directly to avoid lazy loading issues
// Lazy load the map component to avoid blocking the main thread
const InteractiveMap = lazy(() => import('../InteractiveMap'));

interface FastMapLoaderProps {
  selectedStation?: any;
  onSelectStation?: (station: any) => void;
  stations?: any[];
  initBackgroundLocation?: boolean;
  onLocationInitialized?: () => void;
  onDisplayedCountChange?: (count: number) => void;
}

const FastMapLoader: React.FC<FastMapLoaderProps> = memo((props) => {
  const [shouldLoadMap, setShouldLoadMap] = useState(true);
  const [isVisible, setIsVisible] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    // مراقبة ظهور المكون في الشاشة مع تحسين الأداء
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          setShouldLoadMap(true);
        }
      },
      {
        threshold: 0.1,
        rootMargin: '50px' // تحميل مبكر قبل ظهور المكون
      }
    );

    const mapElement = document.getElementById('map-container');
    if (mapElement) {
      observer.observe(mapElement);
    }

    return () => observer.disconnect();
  }, []);

  console.log('🔍 FastMapLoader: shouldLoadMap =', shouldLoadMap);

  if (!shouldLoadMap) {
    console.log('⏳ FastMapLoader: عرض شاشة التحميل');
    return (
      <div
        id="map-container"
        className="w-full h-[400px] bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg flex items-center justify-center border border-gray-200"
      >
        <div className="text-center">
          <div className="w-12 h-12 bg-gradient-to-r from-noor-purple to-noor-orange rounded-full flex items-center justify-center mx-auto mb-3">
            <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          </div>
          <p className="text-gray-600 font-medium">جاري تحميل الخريطة...</p>
          <p className="text-gray-400 text-sm mt-1">يرجى الانتظار</p>
        </div>
      </div>
    );
  }

  console.log('🗺️ FastMapLoader: تحميل مكون InteractiveMap...');

  // Error boundary component
  const ErrorFallback = () => (
    <div className="w-full h-[400px] bg-red-50 border-2 border-red-200 rounded-lg flex items-center justify-center">
      <div className="text-center p-6">
        <div className="text-red-500 text-4xl mb-4">⚠️</div>
        <h3 className="text-red-700 font-bold text-lg mb-2">خطأ في تحميل الخريطة</h3>
        <p className="text-red-600 text-sm mb-4">فشل في تحميل مكون الخريطة</p>
        <button
          type="button"
          onClick={() => {
            setHasError(false);
            setShouldLoadMap(false);
            setTimeout(() => setShouldLoadMap(true), 1000);
          }}
          className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition-colors"
        >
          إعادة المحاولة
        </button>
      </div>
    </div>
  );

  if (hasError) {
    return <ErrorFallback />;
  }

  return (
    <ErrorBoundary
      fallback={<ErrorFallback />}
    >
      <Suspense fallback={<div className="w-full h-full flex items-center justify-center bg-gray-50"><div className="w-8 h-8 border-2 border-noor-purple border-t-transparent rounded-full animate-spin"></div></div>}>
        <InteractiveMap
          {...props}
          selectedStation={props.selectedStation || null}
          onSelectStation={props.onSelectStation || (() => { })}
          stations={props.stations || []}
        />
      </Suspense>
    </ErrorBoundary>
  );
});

export default FastMapLoader;
