import React, { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { GasStation } from '@/types/station';

// Set Mapbox access token from environment
mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN || '';

interface SimpleInteractiveMapProps {
  stations: GasStation[];
  selectedStation: GasStation | null;
  onSelectStation: (station: GasStation | null) => void;
}

const SimpleInteractiveMap: React.FC<SimpleInteractiveMapProps> = ({
  stations,
  selectedStation,
  onSelectStation
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  useEffect(() => {
    console.log('SimpleInteractiveMap: بدء تحميل الخريطة...');
    console.log('SimpleInteractiveMap: عدد المحطات:', stations.length);
    
    if (!mapContainer.current || map.current) return;

    try {
      console.log('SimpleInteractiveMap: إنشاء خريطة جديدة...');
      
      // Initialize map with minimal configuration
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/streets-v11',
        center: [46.6753, 24.7136], // Riyadh coordinates
        zoom: 10
      });

      // Handle map load
      map.current.on('load', () => {
        console.log('SimpleInteractiveMap: تم تحميل الخريطة بنجاح');
        setMapLoaded(true);
        setError(null);
      });

      // Handle map errors
      map.current.on('error', (e) => {
        console.error('SimpleInteractiveMap: خطأ في الخريطة:', e);
        setError(`خطأ في تحميل الخريطة: ${e.error?.message || 'خطأ غير معروف'}`);
      });

      // Add navigation controls
      map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

    } catch (error) {
      console.error('SimpleInteractiveMap: خطأ في إنشاء الخريطة:', error);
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

  // Add markers when map is loaded and stations change
  useEffect(() => {
    if (!map.current || !mapLoaded || !stations.length) return;

    console.log('SimpleInteractiveMap: إضافة العلامات للمحطات...');

    // Clear existing markers
    markersRef.current.forEach(marker => marker.remove());
    markersRef.current = [];

    // Add markers for each station
    stations.forEach((station) => {
      // Create marker element
      const markerElement = document.createElement('div');
      markerElement.className = 'custom-marker';
      markerElement.style.cssText = `
        width: 30px;
        height: 30px;
        background: ${station.isOpen ? '#10b981' : '#ef4444'};
        border: 2px solid white;
        border-radius: 50%;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        color: white;
        box-shadow: 0 2px 4px rgba(0,0,0,0.3);
      `;
      markerElement.innerHTML = '⛽';

      // Create popup
      const popup = new mapboxgl.Popup({
        offset: 25,
        closeButton: true,
        closeOnClick: false
      }).setHTML(`
        <div style="font-family: 'Cairo', sans-serif; direction: rtl; min-width: 200px;">
          <h3 style="font-size: 16px; font-weight: bold; margin-bottom: 8px; color: #1f2937;">${station.name}</h3>
          <p style="font-size: 14px; color: #6b7280; margin-bottom: 8px;">${station.address}</p>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <span style="font-size: 14px; color: #f59e0b;">⭐ ${station.rating}</span>
            <span style="font-size: 12px; padding: 2px 8px; border-radius: 12px; font-weight: bold; background: ${station.isOpen ? '#d1fae5' : '#fee2e2'}; color: ${station.isOpen ? '#065f46' : '#991b1b'};">
              ${station.isOpen ? 'مفتوح' : 'مغلق'}
            </span>
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 4px;">
            ${station.services.map(service => `<span style="font-size: 11px; background: #f3f4f6; color: #374151; padding: 2px 6px; border-radius: 8px;">${service}</span>`).join('')}
          </div>
        </div>
      `);

      // Create marker
      const marker = new mapboxgl.Marker(markerElement)
        .setLngLat([station.longitude, station.latitude])
        .setPopup(popup)
        .addTo(map.current!);

      // Handle marker click
      markerElement.addEventListener('click', () => {
        onSelectStation(station);
      });

      markersRef.current.push(marker);
    });

    console.log('SimpleInteractiveMap: تم إضافة', stations.length, 'علامة');
  }, [mapLoaded, stations, onSelectStation]);

  // Handle selected station change
  useEffect(() => {
    if (!map.current || !selectedStation) return;

    // Fly to selected station
    map.current.flyTo({
      center: [selectedStation.longitude, selectedStation.latitude],
      zoom: 15,
      duration: 1000
    });
  }, [selectedStation]);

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

export default SimpleInteractiveMap;
