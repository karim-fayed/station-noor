import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default markers in Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface Station {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  city: string;
  address: string;
}

interface OpenStreetMapProps {
  stations: Station[];
  selectedStation?: Station | null;
  onSelectStation?: (station: Station) => void;
}

const OpenStreetMap: React.FC<OpenStreetMapProps> = ({
  stations,
  selectedStation,
  onSelectStation
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const [mapLoaded, setMapLoaded] = useState(false);

  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    console.log('🗺️ إنشاء خريطة OpenStreetMap...');

    // Create map
    map.current = L.map(mapContainer.current).setView([24.7136, 46.6753], 6);

    // Add OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(map.current);

    setMapLoaded(true);
    console.log('✅ تم تحميل خريطة OpenStreetMap');

    return () => {
      if (map.current) {
        map.current.remove();
        map.current = null;
        setMapLoaded(false);
      }
    };
  }, []);

  // Add markers when stations change
  useEffect(() => {
    if (!map.current || !mapLoaded || !stations.length) return;

    console.log(`🗺️ إضافة ${stations.length} علامة للخريطة...`);

    // Clear existing markers
    markersRef.current.forEach(marker => marker.remove());
    markersRef.current = [];

    // Add new markers
    stations.forEach(station => {
      if (station.latitude && station.longitude) {
        const marker = L.marker([station.latitude, station.longitude])
          .addTo(map.current!)
          .bindPopup(`
            <div style="direction: rtl; text-align: right;">
              <h3 style="margin: 0 0 8px 0; color: #2563eb;">${station.name}</h3>
              <p style="margin: 4px 0; color: #6b7280;">📍 ${station.address}</p>
              <p style="margin: 4px 0; color: #6b7280;">🏙️ ${station.city}</p>
            </div>
          `);

        marker.on('click', () => {
          if (onSelectStation) {
            onSelectStation(station);
          }
        });

        markersRef.current.push(marker);
      }
    });

    console.log(`✅ تم إضافة ${markersRef.current.length} علامة`);
  }, [stations, mapLoaded, onSelectStation]);

  // Handle selected station
  useEffect(() => {
    if (!map.current || !selectedStation) return;

    const { latitude, longitude } = selectedStation;
    if (latitude && longitude) {
      map.current.setView([latitude, longitude], 15);
      
      // Find and open popup for selected station
      const selectedMarker = markersRef.current.find(marker => {
        const pos = marker.getLatLng();
        return Math.abs(pos.lat - latitude) < 0.001 && Math.abs(pos.lng - longitude) < 0.001;
      });
      
      if (selectedMarker) {
        selectedMarker.openPopup();
      }
    }
  }, [selectedStation]);

  return (
    <div className="w-full h-full flex flex-col min-h-96">
      {/* Map Container */}
      <div className="relative flex-1 min-h-96">
        <div 
          ref={mapContainer} 
          className="w-full h-full absolute inset-0"
          style={{ minHeight: '500px' }}
        />
        
        {mapLoaded && (
          <div className="absolute top-4 left-4 bg-green-500 text-white px-3 py-1 rounded-md text-sm z-[1000]">
            ✅ تم تحميل {markersRef.current.length} محطة
          </div>
        )}
      </div>
    </div>
  );
};

export default OpenStreetMap;
