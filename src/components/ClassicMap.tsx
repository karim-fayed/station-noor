import React, { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { GasStation } from '@/types/station';
import { MAPBOX_TOKEN } from '@/utils/environment';

// Set Mapbox access token
mapboxgl.accessToken = MAPBOX_TOKEN;

interface ClassicMapProps {
  stations: GasStation[];
  selectedStation: GasStation | null;
  onSelectStation: (station: GasStation | null) => void;
}

const ClassicMap: React.FC<ClassicMapProps> = ({
  stations = [],
  selectedStation,
  onSelectStation
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  // Debug logging
  console.log('ClassicMap: stations received:', stations);
  console.log('ClassicMap: stations type:', typeof stations);
  console.log('ClassicMap: stations isArray:', Array.isArray(stations));
  console.log('ClassicMap: stations length:', stations?.length);

  // Early return if no stations data
  if (!stations || !Array.isArray(stations) || stations.length === 0) {
    console.log('ClassicMap: عرض شاشة عدم وجود بيانات');
    return (
      <div className="w-full h-96 bg-gray-50 border border-gray-200 rounded-lg flex items-center justify-center">
        <div className="text-center p-6">
          <div className="text-gray-400 text-4xl mb-4">📍</div>
          <h3 className="text-gray-600 font-bold text-lg mb-2">لا توجد بيانات محطات</h3>
          <p className="text-gray-500 text-sm">جاري تحميل بيانات المحطات...</p>
        </div>
      </div>
    );
  }

  // Saudi cities
  const saudiCities = [
    'الرياض', 'جدة', 'مكة المكرمة', 'المدينة المنورة', 'الدمام', 'الخبر', 'الظهران',
    'تبوك', 'بريدة', 'خميس مشيط', 'حائل', 'نجران', 'الجوف', 'عرعر', 'سكاكا',
    'أبها', 'الطائف', 'ينبع', 'القطيف', 'الأحساء', 'جازان', 'الباحة'
  ];

  // Filter stations based on search and city
  const filteredStations = React.useMemo(() => {
    if (!stations || !Array.isArray(stations)) {
      console.log('ClassicMap: stations غير صالح:', stations);
      return [];
    }

    return stations.filter(station => {
      if (!station) return false;

      const matchesSearch = searchTerm === '' ||
        (station.name && station.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (station.region && station.region.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (station.sub_region && station.sub_region.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesCity = selectedCity === '' ||
        (station.region && station.region.includes(selectedCity)) ||
        (station.sub_region && station.sub_region.includes(selectedCity));

      return matchesSearch && matchesCity;
    });
  }, [stations, searchTerm, selectedCity]);

  useEffect(() => {
    console.log('ClassicMap: بدء تحميل الخريطة...');
    
    if (!mapContainer.current || map.current) return;

    try {
      console.log('ClassicMap: إنشاء خريطة جديدة...');
      
      // Initialize map with simple configuration
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/streets-v11',
        center: [46.6753, 24.7136], // Riyadh coordinates
        zoom: 6
      });

      // Handle map load
      map.current.on('load', () => {
        console.log('ClassicMap: تم تحميل الخريطة بنجاح');
        setMapLoaded(true);
        setError(null);
      });

      // Handle map errors
      map.current.on('error', (e) => {
        console.error('ClassicMap: خطأ في الخريطة:', e);
        setError(`خطأ في تحميل الخريطة: ${e.error?.message || 'خطأ غير معروف'}`);
      });

      // Add navigation controls
      map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

    } catch (error) {
      console.error('ClassicMap: خطأ في إنشاء الخريطة:', error);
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
    if (!map.current || !mapLoaded || !filteredStations || !Array.isArray(filteredStations) || !filteredStations.length) {
      console.log('ClassicMap: تخطي إضافة العلامات - الشروط غير مستوفاة');
      return;
    }

    console.log('ClassicMap: إضافة العلامات للمحطات...', filteredStations.length);

    // Clear existing markers
    markersRef.current.forEach(marker => marker.remove());
    markersRef.current = [];

    // Add markers for each station
    filteredStations.forEach((station) => {
      // Create marker element
      const markerElement = document.createElement('div');
      markerElement.className = 'classic-marker';
      markerElement.style.cssText = `
        width: 30px;
        height: 30px;
        background: #10b981;
        border: 2px solid white;
        border-radius: 50%;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        color: white;
        box-shadow: 0 2px 4px rgba(0,0,0,0.3);
        transition: transform 0.2s ease;
      `;
      markerElement.innerHTML = '⛽';

      // Add hover effect
      markerElement.addEventListener('mouseenter', () => {
        markerElement.style.transform = 'scale(1.2)';
      });
      markerElement.addEventListener('mouseleave', () => {
        markerElement.style.transform = 'scale(1)';
      });

      // Create popup
      const popup = new mapboxgl.Popup({
        offset: 25,
        closeButton: true,
        closeOnClick: false
      }).setHTML(`
        <div style="font-family: 'Cairo', sans-serif; direction: rtl; min-width: 200px;">
          <h3 style="font-size: 16px; font-weight: bold; margin-bottom: 8px; color: #1f2937;">${station.name}</h3>
          <p style="font-size: 14px; color: #6b7280; margin-bottom: 8px;">${station.region}${station.sub_region ? ' - ' + station.sub_region : ''}</p>
          ${station.fuel_types ? `
            <div style="margin-bottom: 8px;">
              <strong style="font-size: 12px; color: #374151;">أنواع الوقود:</strong>
              <p style="font-size: 12px; color: #6b7280;">${station.fuel_types}</p>
            </div>
          ` : ''}
          ${station.additional_info ? `
            <div style="margin-bottom: 8px;">
              <strong style="font-size: 12px; color: #374151;">معلومات إضافية:</strong>
              <p style="font-size: 12px; color: #6b7280;">${station.additional_info}</p>
            </div>
          ` : ''}
          <div style="font-size: 11px; color: #9ca3af; margin-top: 8px;">
            📍 ${station.latitude.toFixed(4)}, ${station.longitude.toFixed(4)}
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

    console.log('ClassicMap: تم إضافة', filteredStations.length, 'علامة');
  }, [mapLoaded, filteredStations, onSelectStation]);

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
    <div className="w-full h-full flex flex-col">
      {/* Search and Filter Controls */}
      <div className="bg-white p-4 border-b border-gray-200 space-y-4">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search Input */}
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              البحث عن محطة
            </label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث عن اسم المحطة أو العنوان..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* City Filter */}
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              اختر المنطقة
            </label>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              title="اختر المنطقة"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">جميع المناطق</option>
              {saudiCities.map(city => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Results Count */}
        <div className="text-sm text-gray-600">
          عدد المحطات المعروضة: {filteredStations?.length || 0} من أصل {stations?.length || 0}
        </div>
      </div>

      {/* Map Container */}
      <div className="relative flex-1">
        <div
          ref={mapContainer}
          className="w-full h-full min-h-96"
        />
        
        {!mapLoaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">جاري تحميل الخريطة...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ClassicMap;
