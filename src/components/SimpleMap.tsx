import React, { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

// Set Mapbox access token from environment
mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN || '';

const SimpleMap: React.FC = () => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    console.log('SimpleMap: بدء تحميل الخريطة...');
    
    if (!mapContainer.current || map.current) return;

    try {
      console.log('SimpleMap: إنشاء خريطة جديدة...');
      
      // Initialize map with minimal configuration
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/streets-v11',
        center: [46.6753, 24.7136], // Riyadh coordinates
        zoom: 10
      });

      // Handle map load
      map.current.on('load', () => {
        console.log('SimpleMap: تم تحميل الخريطة بنجاح');
        setMapLoaded(true);
        setError(null);
      });

      // Handle map errors
      map.current.on('error', (e) => {
        console.error('SimpleMap: خطأ في الخريطة:', e);
        setError(`خطأ في تحميل الخريطة: ${e.error?.message || 'خطأ غير معروف'}`);
      });

      // Add navigation controls
      map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

    } catch (error) {
      console.error('SimpleMap: خطأ في إنشاء الخريطة:', error);
      setError(`خطأ في إنشاء الخريطة: ${error}`);
    }

    // Cleanup function
    return () => {
      if (map.current) {
        map.current.remove();
        map.current = null;
        setMapLoaded(false);
      }
    };
  }, []);

  if (error) {
    return (
      <div className="w-full h-96 bg-red-50 border-2 border-red-200 rounded-lg flex items-center justify-center">
        <div className="text-center p-6">
          <div className="text-red-500 text-4xl mb-4">⚠️</div>
          <h3 className="text-red-700 font-bold text-lg mb-2">خطأ في تحميل الخريطة</h3>
          <p className="text-red-600 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-96">
      <div 
        ref={mapContainer} 
        className="w-full h-full rounded-lg"
      />
      
      {!mapLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 rounded-lg">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">جاري تحميل الخريطة...</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default SimpleMap;
