
import { GasStation } from '@/types/station';
import { MapTexts } from '@/components/map/types';

export const createPopupContent = (station: GasStation, texts: MapTexts, language: 'ar' | 'en', onSelectStation: (station: GasStation) => void) => {
  const distance = station.distance_meters
    ? station.distance_meters > 1000
      ? `${(station.distance_meters / 1000).toFixed(2)} ${texts.kilometers}`
      : `${Math.round(station.distance_meters)} ${texts.meters}`
    : null;

  const content = document.createElement('div');
  content.className = 'px-3 py-2';
  content.dir = language === 'ar' ? 'rtl' : 'ltr';

  const isRTL = language === 'ar';

  const header = document.createElement('div');
  header.className = 'bg-gradient-to-r from-noor-purple to-noor-light-purple p-2 -mt-2 -mx-3 mb-2 rounded-t-lg';
  const title = document.createElement('div');
  title.className = 'font-bold text-white text-center';
  title.textContent = station.name || '';
  header.appendChild(title);
  content.appendChild(header);

  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-2 gap-1 text-center mb-2';

  const appendRow = (label: string, value: string) => {
    const labelEl = document.createElement('div');
    labelEl.className = isRTL
      ? 'text-xs font-medium text-noor-purple text-right'
      : 'text-xs font-medium text-noor-purple';
    labelEl.textContent = label;

    const valueEl = document.createElement('div');
    valueEl.className = isRTL
      ? 'text-xs text-gray-700 text-left'
      : 'text-xs text-gray-700';
    valueEl.textContent = value;

    if (isRTL) {
      grid.appendChild(valueEl);
      grid.appendChild(labelEl);
    } else {
      grid.appendChild(labelEl);
      grid.appendChild(valueEl);
    }
  };

  appendRow(texts.region, station.region || '');
  appendRow(texts.subRegion, station.sub_region || '');
  if (station.fuel_types) {
    appendRow(texts.fuelTypes, station.fuel_types);
  }
  if (distance) {
    appendRow(texts.distance, distance);
  }

  content.appendChild(grid);

  const button = document.createElement('button');
  button.className = 'w-full mt-1 px-2 py-1.5 text-xs bg-noor-orange text-white rounded hover:bg-noor-orange/90 transition-all font-medium';
  button.textContent = texts.clickForDetails;
  button.addEventListener('click', () => {
    onSelectStation(station);
  });
  content.appendChild(button);

  return content;
};

/**
 * استخراج الإحداثيات من رابط Google Maps
 * تدعم الروابط من نوع:
 * - https://www.google.com/maps/place/...
 * - https://goo.gl/maps/...
 * - روابط مشاركة الموقع
 * تعيد { latitude, longitude } أو null إذا لم تجد إحداثيات
 */
export function extractLatLngFromGoogleMapsUrl(url: string): { latitude: number; longitude: number } | null {
  // 1. روابط من نوع .../@lat,long,...
  const atPattern = /@(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)/;
  const atMatch = url.match(atPattern);
  if (atMatch) {
    return {
      latitude: parseFloat(atMatch[1]),
      longitude: parseFloat(atMatch[2])
    };
  }
  // 2. روابط مشاركة الموقع .../maps?q=lat,long
  const qPattern = /[?&]q=(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)/;
  const qMatch = url.match(qPattern);
  if (qMatch) {
    return {
      latitude: parseFloat(qMatch[1]),
      longitude: parseFloat(qMatch[2])
    };
  }
  // 3. روابط مباشرة lat,long
  const directPattern = /(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)/;
  const directMatch = url.match(directPattern);
  if (directMatch) {
    return {
      latitude: parseFloat(directMatch[1]),
      longitude: parseFloat(directMatch[2])
    };
  }
  return null;
}

// Reset map to default state
export const resetMap = (
  map: mapboxgl.Map | null, 
  onSelectStation: (station: GasStation | null) => void, 
  setSearchTerm: (term: string) => void,
  setDebouncedSearchTerm: (term: string) => void,
  setUserLocation: (location: { latitude: number; longitude: number } | null) => void,
  setSelectedCity: (city: string) => void,
  setFilteredStations: (stations: GasStation[]) => void,
  language: 'ar' | 'en',
  toast: any
) => {
  // Deselect station
  onSelectStation(null);

  // Reset search field
  setSearchTerm('');
  setDebouncedSearchTerm('');

  // Reset user location
  setUserLocation(null);

  // Reset city
  setSelectedCity('');
  
  // Clear filtered stations
  setFilteredStations([]);

  // Reset map to default position (Saudi Arabia)
  if (map) {
    // Center on Saudi Arabia
    map.flyTo({
      center: [45.079, 23.885], // Center of Saudi Arabia
      zoom: 5,
      essential: true,
      duration: 1500
    });

    toast({
      title: language === 'ar' ? 'تم إعادة تعيين الخريطة' : 'Map has been reset',
      description: language === 'ar' ? 'يمكنك اختيار مدينة لعرض المحطات فيها' : 'Choose a city to view its stations',
    });
  }
};
