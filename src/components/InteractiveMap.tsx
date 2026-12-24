
import React, { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { GasStation } from '@/types/station';
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from '@/i18n/LanguageContext';
import { Fuel, MapPin, Navigation, Compass } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { inferAdminRegion } from '@/constants/saudiHierarchy';

// Import custom hooks
import { useMapInitialization } from '@/hooks/useMapInitialization';
import { useMapLocation } from '@/hooks/useMapLocation';
import { useMapSearch } from '@/hooks/useMapSearch';
import { useCityFilter } from '@/hooks/useCityFilter';
import { useMapLocalization } from './map/useMapLocalization';
import { useSaudiCities } from './map/useSaudiCities';

// Import essential components immediately
import TopControls from './map/TopControls';
import MapContainer from './map/MapContainer';
import MapOverlays from './map/MapOverlays';
import DesktopMapControls from './map/DesktopMapControls';
import StationPopup from './map/StationPopup';

// Lazy load non-essential components
const MapControls = lazy(() => import('./map/MapControls'));
import MapMarkersAndLocation from './map/MapMarkersAndLocation';


// Import utils
import { createPopupContent, resetMap } from '@/utils/mapUtils';

interface InteractiveMapProps {
  selectedStation: GasStation | null;
  onSelectStation: (station: GasStation | null) => void;
  language?: 'ar' | 'en';
  stations: GasStation[];
  initBackgroundLocation?: boolean;
  onLocationInitialized?: () => void;
  onDisplayedCountChange?: (count: number) => void;
}

type FuelFilter = 'all' | '91' | '95' | 'diesel';

function calcDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const InteractiveMap: React.FC<InteractiveMapProps> = ({
  selectedStation,
  onSelectStation,
  language: propLanguage,
  stations,
  initBackgroundLocation = false,
  onLocationInitialized,
  onDisplayedCountChange,
}) => {
  const { language: contextLanguage } = useLanguage();
  const language = propLanguage || contextLanguage;
  const [componentError, setComponentError] = useState<string | null>(null);
  const [selectedAdminRegion, setSelectedAdminRegion] = useState<string>('all');
  const [selectedCity, setSelectedCity] = useState<string>('');
  const { toast } = useToast();

  const texts = useMapLocalization(language);
  const { cities, refreshCities } = useSaudiCities();

  const mapInit = useMapInitialization(language);
  const mapContainer = mapInit.mapContainer;
  const map = mapInit.map;
  const mapLoaded = mapInit.mapLoaded;

  const {
    searchTerm,
    setSearchTerm,
    debouncedSearchTerm,
    setDebouncedSearchTerm,
    filteredStations,
    setFilteredStations,
    isSearching,
    clearSearch
  } = useMapSearch(stations, cities, onSelectStation, map, language);

  const { filterStationsByCity, isLoadingCity, clearCityCache } = useCityFilter(
    stations,
    cities,
    language,
    map,
    setFilteredStations
  );

  const {
    userLocation,
    setUserLocation,
    isLoadingLocation,
    isLoadingNearest,
    getUserLocation,
    findNearestStation,
    showDirections,
    startBackgroundLocationTracking,
    stopBackgroundLocationTracking
  } = useMapLocation(map, onSelectStation, texts, language);

  const [isSafariOrIOS] = useState(() => {
    const safari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    return safari || iOS;
  });

  const [mapReadyForMarkers, setMapReadyForMarkers] = useState(false);
  const [hasMapInteraction, setHasMapInteraction] = useState(false);
  const [mapStyle, setMapStyle] = useState<'streets' | 'satellite'>('streets');
  const [fuelFilter, setFuelFilter] = useState<FuelFilter>('all');
  const [hoveredStationId, setHoveredStationId] = useState<string | null>(null);
  const hoverMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const [highAccLocation, setHighAccLocation] = useState<{
    latitude: number;
    longitude: number;
    accuracy: number;
  } | null>(null);
  const hasAutoFocusedNearestRef = useRef<boolean>(false);

  // High-accuracy real-time GPS tracking via watchPosition
  useEffect(() => {
    if (!navigator.geolocation) return;
    if (!userLocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const nextLoc = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        setHighAccLocation(nextLoc);
        setUserLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      () => {
        // fallback silently to existing userLocation
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [Boolean(userLocation)]);

  const effectiveGpsLocation = highAccLocation || userLocation;

  // Dismiss Quick-Start Card smoothly on map pan/zoom
  useEffect(() => {
    const mapInstance = map.current;
    if (!mapInstance || !mapLoaded) return;

    const markInteracted = () => setHasMapInteraction(true);
    mapInstance.once('dragstart', markInteracted);
    mapInstance.once('zoomstart', markInteracted);
    return () => {
      mapInstance.off('dragstart', markInteracted);
      mapInstance.off('zoomstart', markInteracted);
    };
  }, [mapLoaded]);

  // Ensure Mapbox resizes cleanly whenever container dimensions change
  useEffect(() => {
    const container = mapContainer.current;
    const mapInstance = map.current;
    if (!container || !mapInstance) return;

    mapInstance.resize();
    const ro = new ResizeObserver(() => {
      mapInstance.resize();
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [mapLoaded]);

  // Center map smoothly whenever a station is selected (e.g. nearest station or list click)
  useEffect(() => {
    if (
      selectedStation &&
      map.current &&
      mapLoaded &&
      selectedStation.latitude &&
      selectedStation.longitude
    ) {
      map.current.flyTo({
        center: [selectedStation.longitude, selectedStation.latitude],
        zoom: 14,
        duration: 900,
      });
    }
  }, [selectedStation, mapLoaded]);

  // Toggle Road / Satellite Mapbox style
  const handleToggleMapStyle = () => {
    const nextStyle = mapStyle === 'streets' ? 'satellite' : 'streets';
    setMapStyle(nextStyle);
    if (map.current) {
      map.current.setStyle(
        nextStyle === 'satellite'
          ? 'mapbox://styles/mapbox/satellite-streets-v12'
          : 'mapbox://styles/mapbox/streets-v11'
      );
    }
  };

  // Highlight hovered station pin on the map
  useEffect(() => {
    if (hoverMarkerRef.current) {
      hoverMarkerRef.current.remove();
      hoverMarkerRef.current = null;
    }
    if (!map.current || !mapLoaded || !hoveredStationId) return;

    const st = stations.find((s) => s.id === hoveredStationId);
    if (!st || !st.latitude || !st.longitude) return;

    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'pointer-events:none;';
    const dot = document.createElement('div');
    dot.style.cssText =
      'width:30px;height:30px;border-radius:9999px;background:rgba(241,123,33,0.35);border:3px solid #F17B21;box-shadow:0 0 18px rgba(241,123,33,0.9);';
    wrapper.appendChild(dot);

    hoverMarkerRef.current = new mapboxgl.Marker({ element: wrapper, anchor: 'center' })
      .setLngLat([Number(st.longitude), Number(st.latitude)])
      .addTo(map.current);

    return () => {
      hoverMarkerRef.current?.remove();
      hoverMarkerRef.current = null;
    };
  }, [hoveredStationId, stations, mapLoaded]);

  const baseDisplayStations = useMemo(() => {
    const source = filteredStations.length > 0 ? filteredStations : stations;
    const fuelFiltered =
      fuelFilter === 'all'
        ? source
        : source.filter((s) => {
            const f = (s.fuel_types || '').toLowerCase();
            if (fuelFilter === '91') return f.includes('91');
            if (fuelFilter === '95') return f.includes('95');
            if (fuelFilter === 'diesel') return f.includes('ديزل') || f.includes('diesel') || /\bd\b/.test(f);
            return true;
          });

    const withDistance = fuelFiltered.map((st) => {
      if (effectiveGpsLocation && st.latitude && st.longitude) {
        const d = calcDistanceKm(
          effectiveGpsLocation.latitude,
          effectiveGpsLocation.longitude,
          st.latitude,
          st.longitude
        );
        return { ...st, distanceKm: d };
      }
      return { ...st, distanceKm: undefined as number | undefined };
    });

    if (effectiveGpsLocation) {
      withDistance.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    }

    return withDistance;
  }, [filteredStations, stations, fuelFilter, effectiveGpsLocation]);

  // Auto-fly to the #1 nearest station when GPS is first activated
  useEffect(() => {
    if (
      effectiveGpsLocation &&
      !hasAutoFocusedNearestRef.current &&
      baseDisplayStations.length > 0 &&
      map.current &&
      mapLoaded
    ) {
      const nearest = baseDisplayStations[0];
      if (nearest.latitude && nearest.longitude) {
        hasAutoFocusedNearestRef.current = true;
        map.current.flyTo({
          center: [nearest.longitude, nearest.latitude],
          zoom: 13,
          duration: 1000,
        });
      }
    }
  }, [effectiveGpsLocation, baseDisplayStations, mapLoaded]);

  const mapVisibleStations = useMemo(() => {
    if (filteredStations.length === 0 && fuelFilter === 'all') {
      return stations;
    }
    return baseDisplayStations;
  }, [filteredStations.length, fuelFilter, stations, baseDisplayStations]);

  useEffect(() => {
    if (onDisplayedCountChange) {
      onDisplayedCountChange(mapVisibleStations.length);
    }
  }, [mapVisibleStations.length, onDisplayedCountChange]);

  const fuelBarRef = useRef<HTMLDivElement>(null);

  // Listen for QuickTips interactive actions
  useEffect(() => {
    const onFocusFuel = () => {
      setHasMapInteraction(true);
      fuelBarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      fuelBarRef.current?.classList.add('ring-2', 'ring-[#F17B21]');
      setTimeout(() => {
        fuelBarRef.current?.classList.remove('ring-2', 'ring-[#F17B21]');
      }, 1500);
    };
    const onExploreMap = () => {
      handleBrowseAll();
    };
    window.addEventListener('noor:focus-fuel-filter', onFocusFuel);
    window.addEventListener('noor:explore-map', onExploreMap);
    return () => {
      window.removeEventListener('noor:focus-fuel-filter', onFocusFuel);
      window.removeEventListener('noor:explore-map', onExploreMap);
    };
  }, [stations]);

  const handleBrowseAll = () => {
    setHasMapInteraction(true);
    setSelectedAdminRegion('all');
    setSelectedCity('');
    setFilteredStations(stations);
    if (map.current) {
      map.current.flyTo({ center: [45.0, 24.2], zoom: 5, duration: 900 });
    }
  };

  useEffect(() => {
    if (!map.current || !mapLoaded) {
      setMapReadyForMarkers(false);
      return;
    }

    if (!isSafariOrIOS) {
      setMapReadyForMarkers(true);
      return;
    }

    // iOS Safari: Poll until the map container has non-zero dimensions before
    // enabling markers. This is the only reliable fix for the iOS (0,0) bug
    // where map.project() returns zeroes when container dimensions haven't settled.
    let cancelled = false;
    let rafId: number;

    const pollForSize = () => {
      if (cancelled) return;
      const container = map.current?.getContainer();
      if (container && container.offsetWidth > 0 && container.offsetHeight > 0) {
        // Container has real dimensions - force Mapbox to recalculate its transform
        map.current!.resize();
        // One rAF later: resize again with confirmed layout, then unlock markers
        rafId = requestAnimationFrame(() => {
          if (cancelled) return;
          map.current?.resize();
          setMapReadyForMarkers(true);
        });
      } else {
        // Not ready yet, try again next frame
        rafId = requestAnimationFrame(pollForSize);
      }
    };

    rafId = requestAnimationFrame(pollForSize);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [map.current, mapLoaded, isSafariOrIOS]);

  useEffect(() => {
    // Prevent automatic background tracking on Safari/iOS to avoid permission prompt suppression
    if (initBackgroundLocation && map.current && mapLoaded && !isSafariOrIOS) {
      startBackgroundLocationTracking();
      if (onLocationInitialized) {
        onLocationInitialized();
      }
    }
    return () => stopBackgroundLocationTracking();
  }, [initBackgroundLocation, map.current, mapLoaded, isSafariOrIOS]);

  const handleCreatePopupContent = (station: GasStation) => {
    return createPopupContent(station, texts, language, onSelectStation);
  };

  const handleAdminRegionChange = (adminRegion: string) => {
    setHasMapInteraction(true);
    setSelectedAdminRegion(adminRegion);
    setSelectedCity('');

    if (!adminRegion || adminRegion === 'all') {
      setFilteredStations(stations);
      if (map.current) {
        map.current.flyTo({ center: [45.0, 24.2], zoom: 5, duration: 900 });
      }
      return;
    }

    const matched = stations.filter((s) => {
      const reg = s.administrative_region || inferAdminRegion(s.region, Number(s.latitude), Number(s.longitude));
      return reg === adminRegion;
    });

    setFilteredStations(matched);

    if (matched.length > 0 && map.current) {
      const valid = matched.filter((s) => Number(s.latitude) !== 0 && Number(s.longitude) !== 0);
      if (valid.length > 0) {
        const avgLat = valid.reduce((acc, s) => acc + Number(s.latitude), 0) / valid.length;
        const avgLng = valid.reduce((acc, s) => acc + Number(s.longitude), 0) / valid.length;
        map.current.flyTo({ center: [avgLng, avgLat], zoom: 7.5, duration: 900 });
      }
    }
  };

  const handleCityChange = (cityName: string) => {
    setSelectedCity(cityName);

    // For mobile specifically, ensure map container size is correct before filtering/moving
    if (window.innerWidth < 768 && map.current) {
      map.current.resize();
    }

    filterStationsByCity(cityName);
  };


  const handleResetMap = () => {
    resetMap(
      map.current,
      onSelectStation,
      setSearchTerm,
      setDebouncedSearchTerm,
      setUserLocation,
      setSelectedCity,
      setFilteredStations,
      language,
      toast
    );
    clearSearch();
    clearCityCache();
  };




  const LoadingFallback = () => (
    <div className="flex items-center justify-center p-4">
      <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-noor-purple"></div>
    </div>
  );

  if (componentError) {
    return (
      <div className="w-full h-[300px] bg-red-50 border-2 border-red-200 rounded-lg flex items-center justify-center p-6">
        <div className="text-center">
          <h3 className="text-red-700 font-bold mb-2">خطأ في مكون الخريطة</h3>
          <button onClick={() => window.location.reload()} className="bg-red-500 text-white px-4 py-2 rounded-lg">إعادة تحميل</button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col">
      <TopControls
        cities={cities}
        selectedAdminRegion={selectedAdminRegion}
        onAdminRegionChange={handleAdminRegionChange}
        selectedCity={selectedCity}
        onCityChange={handleCityChange}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        debouncedSearchTerm={debouncedSearchTerm}
        filteredStations={filteredStations}
        texts={texts}
        language={language}
        isSearching={isSearching}
        refreshCities={refreshCities}
      />

      <div className="lg:grid lg:grid-cols-[400px_1fr] gap-3 items-stretch">
        {/* Desktop Interactive Sidebar (400px) */}
        <aside
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          className="hidden lg:flex lg:flex-col h-[calc(100vh-285px)] min-h-[420px] bg-white/95 rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden"
        >
          <div ref={fuelBarRef} className="p-3 border-b border-slate-100 bg-slate-50/70 space-y-1.5 transition-all rounded-t-2xl">
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                { key: 'all', ar: 'الكل', en: 'All' },
                { key: '91', ar: '91', en: '91' },
                { key: '95', ar: '95', en: '95' },
                { key: 'diesel', ar: 'ديزل D', en: 'D' },
              ] as { key: FuelFilter; ar: string; en: string }[]).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFuelFilter(f.key)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                    fuelFilter === f.key
                      ? 'bg-gradient-to-r from-[#50266F] to-[#F17B21] text-white border-transparent shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-purple-300'
                  }`}
                >
                  {language === 'ar' ? f.ar : f.en}
                </button>
              ))}
              <span className="mr-auto text-[11px] font-bold text-slate-500">
                {baseDisplayStations.length} {language === 'ar' ? 'محطة' : 'stations'}
              </span>
            </div>
            {highAccLocation && (
              <div className="flex items-center justify-between text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200/80 rounded-lg px-2.5 py-1 font-semibold">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  {language === 'ar'
                    ? `دقة الموقع: ${Math.round(highAccLocation.accuracy)} متر`
                    : `GPS Accuracy: ${Math.round(highAccLocation.accuracy)} m`}
                </span>
                <span>{language === 'ar' ? 'مرتبة من الأقرب' : 'Sorted Nearest'}</span>
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
            {baseDisplayStations.map((st, idx) => {
              const dist = st.distanceKm ?? null;
              const isSelected = selectedStation?.id === st.id;
              const isFirstNearest = Boolean(effectiveGpsLocation && idx === 0 && dist !== null);
              const formattedDistance =
                dist === null
                  ? null
                  : dist < 1
                    ? `${Math.round(dist * 1000)} ${language === 'ar' ? 'م' : 'm'}`
                    : `${dist.toFixed(1)} ${language === 'ar' ? 'كم' : 'km'}`;

              return (
                <div
                  key={st.id}
                  onMouseEnter={() => setHoveredStationId(st.id)}
                  onMouseLeave={() => setHoveredStationId(null)}
                  onClick={() => {
                    onSelectStation(st);
                    map.current?.flyTo({
                      center: [st.longitude, st.latitude],
                      zoom: 14,
                      duration: 850,
                    });
                  }}
                  className={`px-3 py-1.5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-purple-50/90 border-r-4 border-[#50266F]'
                      : isFirstNearest
                        ? 'bg-emerald-50/60 hover:bg-emerald-50 border-r-4 border-emerald-500'
                        : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-slate-900 truncate flex items-center gap-1.5">
                        <MapPin className={`w-3.5 h-3.5 shrink-0 ${isFirstNearest ? 'text-emerald-600' : 'text-[#50266F]'}`} />
                        <span className="truncate">{st.name}</span>
                        {isFirstNearest && (
                          <Badge className="bg-emerald-600 text-white text-[9px] px-1.5 py-0 h-4 shrink-0">
                            {language === 'ar' ? 'الأقرب إليك #1' : '#1 Nearest'}
                          </Badge>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {[st.region, st.sub_region].filter(Boolean).join(' — ')}
                      </div>
                    </div>
                    {formattedDistance && (
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-bold shrink-0 ${
                          isFirstNearest
                            ? 'text-emerald-700 border-emerald-300 bg-white'
                            : 'text-[#50266F] border-purple-200'
                        }`}
                      >
                        {formattedDistance}
                      </Badge>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">
                      {st.fuel_types ? (
                        st.fuel_types
                          .split(/[,،/|]+/)
                          .slice(0, 3)
                          .map((ft, i) => (
                            <span
                              key={i}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold"
                            >
                              {ft.trim()}
                            </span>
                          ))
                      ) : (
                        <span className="text-[10px] text-slate-400">
                          <Fuel className="w-3 h-3 inline mr-0.5" />-
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${st.latitude},${st.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700"
                        title="Google Maps"
                      >
                        <Navigation className="w-3 h-3" />
                      </a>
                      <a
                        href={`https://waze.com/ul?ll=${st.latitude},${st.longitude}&navigate=yes`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-700"
                        title="Waze"
                      >
                        <Compass className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Map Area */}
        <div className="min-w-0 flex flex-col">
          <MapContainer
            mapContainerRef={mapContainer}
            onResetMap={handleResetMap}
            language={language}
            onSelectStation={onSelectStation}
            stations={stations}
            mapStyle={mapStyle}
            onToggleMapStyle={handleToggleMapStyle}
          >
            <MapOverlays
              isLoadingLocation={isLoadingLocation}
              isLoadingNearest={isLoadingNearest}
              isLoadingCity={isLoadingCity}
              selectedCity={selectedCity}
              filteredStations={filteredStations}
              totalStationsCount={stations.length}
              cities={cities}
              language={language}
              hasSearchTerm={Boolean(searchTerm && searchTerm.trim().length > 0)}
              hasSelectedStation={Boolean(selectedStation)}
              hasUserLocation={Boolean(userLocation)}
              hasMapInteraction={hasMapInteraction}
              onSelectCity={handleCityChange}
              onRequestGps={() => getUserLocation()}
              onBrowseAll={handleBrowseAll}
            />

            {!selectedStation && (
              <DesktopMapControls
                onSelectStation={onSelectStation}
                stations={stations}
                className="hidden lg:flex justify-center absolute bottom-5 inset-x-0 z-20 pointer-events-none"
              />
            )}

            {selectedStation && (
              <div className="map-ui-overlay">
                <div className="fixed-selected-marker" title={selectedStation.name}></div>

                <StationPopup
                  station={selectedStation}
                  onSelectStation={onSelectStation}
                  language={language}
                  texts={texts}
                  onShowDirections={() => showDirections(selectedStation)}
                  onReset={handleResetMap}
                  userLocation={userLocation}
                />
              </div>
            )}
          </MapContainer>
        </div>
      </div>

      <Suspense fallback={<LoadingFallback />}>
        <MapControls
          onSelectStation={onSelectStation}
          texts={texts}
          language={language}
        />
      </Suspense>

      {map.current && mapLoaded && mapReadyForMarkers && (


        <Suspense fallback={null}>
          <MapMarkersAndLocation
            map={map.current}
            filteredStations={mapVisibleStations}
            selectedStation={selectedStation}
            onSelectStation={onSelectStation}
            language={language}
            userLocation={userLocation}
            createPopupContent={handleCreatePopupContent}
          />
        </Suspense>
      )}
    </div>
  );
};

export default InteractiveMap;
