
import React, { useRef, useState, useEffect } from 'react';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Button } from '@/components/ui/button';
import { RefreshCcw, Layers } from "lucide-react";
import { GasStation } from '@/types/station';

interface MapContainerProps {
  mapContainerRef: React.RefObject<HTMLDivElement>;
  onResetMap: () => void;
  language: 'ar' | 'en';
  children?: React.ReactNode;
  onSelectStation?: (station: GasStation | null) => void;
  stations?: GasStation[];
  mapStyle?: 'streets' | 'satellite';
  onToggleMapStyle?: () => void;
}

const MapContainer: React.FC<MapContainerProps> = ({
  mapContainerRef,
  onResetMap,
  language,
  children,
  onSelectStation,
  stations = [],
  mapStyle = 'streets',
  onToggleMapStyle,
}) => {
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 480;
    }
    return false;
  });
  const [isExpanded, setIsExpanded] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 480;
    }
    return false;
  });

  // التحقق مما إذا كانت الشاشة صغيرة
  useEffect(() => {
    const checkScreenSize = () => {
      const isMobileScreen = window.innerWidth < 480;
      setIsMobile(isMobileScreen);

      // إذا كانت الشاشة صغيرة، نجعل الخريطة موسعة تلقائيًا
      if (isMobileScreen) {
        setIsExpanded(true);
      }
    };

    // التحقق عند التحميل
    checkScreenSize();

    // التحقق عند تغيير حجم الشاشة
    window.addEventListener('resize', checkScreenSize);

    return () => {
      window.removeEventListener('resize', checkScreenSize);
    };
  }, []);

  // تبديل حالة التوسيع
  const toggleExpand = () => {
    setIsExpanded(!isExpanded);
  };

  return (
    <div className="relative flex-grow">
      <div
        ref={mapContainerRef}
        className={`map-container relative z-0 rounded-xl shadow-lg w-full h-[clamp(320px,54dvh,600px)] sm:h-[460px] lg:h-[calc(100vh-285px)] lg:min-h-[420px] ${isExpanded ? 'expanded' : ''}`}
      >
        {/* حاوية الخريطة المتجاوبة */}
      </div>

      {/* أزرار الخريطة (إعادة التعيين + التبديل بين الطرق والقمر الصناعي) */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          className="bg-white/95 hover:bg-white shadow-md rounded-xl h-9 w-9"
          onClick={onResetMap}
          title={language === 'ar' ? 'إعادة تعيين الخريطة' : 'Reset map'}
        >
          <RefreshCcw className="h-4 w-4 text-slate-700" />
        </Button>

        {onToggleMapStyle && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleMapStyle}
            className="bg-white/95 hover:bg-white shadow-md rounded-xl h-9 px-3 text-xs font-bold text-slate-700 gap-1.5"
          >
            <Layers className="h-3.5 w-3.5 text-[#50266F]" />
            <span>
              {mapStyle === 'satellite'
                ? language === 'ar'
                  ? 'خريطة الطرق'
                  : 'Road Map'
                : language === 'ar'
                  ? 'قمر صناعي'
                  : 'Satellite'}
            </span>
          </Button>
        )}
      </div>

      {children}
    </div>
  );
};

export default MapContainer;
