
import { useCallback, useState, useEffect } from 'react';
import { GasStation, SaudiCity } from '@/types/station';
import { useToast } from "@/hooks/use-toast";
import * as mapboxgl from 'mapbox-gl';

export const useCityFilter = (
  stations: GasStation[],
  cities: SaudiCity[],
  language: 'ar' | 'en',
  map: React.MutableRefObject<mapboxgl.Map | null>,
  setFilteredStations: (stations: GasStation[]) => void
) => {
  const { toast } = useToast();
  const [isLoadingCity, setIsLoadingCity] = useState<boolean>(false);
  const [cityStationsCache, setCityStationsCache] = useState<{ [cityName: string]: GasStation[] }>({});

  // Detect if device is likely low performance
  const detectLowPerformanceDevice = useCallback(() => {
    // Check for various indicators of low-performance devices
    const isSlowCPU = navigator.hardwareConcurrency !== undefined && navigator.hardwareConcurrency <= 4;
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

    return isSlowCPU || isMobile;
  }, []);

  // Calculate distance between two geographic points
  const calculateDistance = useCallback((lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Earth radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c; // Distance in km
    return distance;
  }, []);

  // Helper to handle city filter errors
  const handleCityError = useCallback((error: any) => {
    toast({
      title: language === 'ar' ? 'خطأ في تصفية المحطات' : 'Error filtering stations',
      description: error instanceof Error ? error.message : "حدث خطأ غير معروف",
      variant: "destructive",
    });
  }, [language, toast]);

  // Clear cache when stations or cities change to ensure data consistency
  useEffect(() => {
    setCityStationsCache({});
  }, [stations, cities]);

  // Enhanced function to move map to city with faster response
  const moveMapToCity = useCallback((cityName: string, cityStations: GasStation[]) => {
    const normalizedCityName = cityName.trim();
    const city = cities.find(c =>
      (c.nameAr && c.nameAr.trim() === normalizedCityName) ||
      (c.nameEn && c.nameEn.trim() === normalizedCityName)
    );

    if (!map.current || !city) {
      console.error("Cannot move map: map instance or city not found", {
        mapExists: !!map.current,
        cityFound: !!city,
        cityName
      });
      return;
    }

    // If we have stations, fit bounds to show all of them
    if (cityStations && cityStations.length > 0) {
      try {
        const bounds = new mapboxgl.LngLatBounds();

        // Always include city coordinates to ensure the city itself is the focal point
        bounds.extend([city.longitude, city.latitude]);

        // Add all stations to bounds
        cityStations.forEach(station => {
          bounds.extend([station.longitude, station.latitude]);
        });


        // Fit map to bounds with padding optimized for device
        const isMobile = window.innerWidth < 768;
        const padding = isMobile
          ? { top: 80, bottom: 40, left: 20, right: 20 }
          : { top: 100, bottom: 60, left: 60, right: 60 };


        // Ensure map layout is up to date before fitting bounds
        map.current.resize();

        map.current.fitBounds(bounds, {
          padding,
          maxZoom: 15,
          duration: 1000,
          essential: true
        });


        console.log(`Map fitted to ${cityStations.length} stations in ${cityName}`);

        // Show toast notification
        toast({
          title: language === 'ar' ? `${city?.nameAr}` : `${city?.nameEn}`,
          description: language === 'ar'
            ? `تم العثور على ${cityStations.length} محطة في/بالقرب من المدينة`
            : `Found ${cityStations.length} stations in/near the city`,
        });
        return;
      } catch (error) {
        console.warn("Error fitting bounds, falling back to city center:", error);
      }
    }

    console.log(`Moving map to city center: ${cityName} at coordinates: ${city.longitude}, ${city.latitude}`);

    // Fallback to city center if no stations or error
    let zoomLevel = city.zoom || 11;

    // Adjust zoom level based on station count for better visibility
    if (cityStations.length > 100) {
      zoomLevel -= 0.5; // Zoom out a bit for many stations
    } else if (cityStations.length < 10) {
      zoomLevel += 0.5; // Zoom in a bit for few stations
    }

    // Apply performance adjustments if needed
    if (detectLowPerformanceDevice()) {
      zoomLevel = Math.max(zoomLevel - 1, 8);
    }

    // Check if map is already at this location to avoid unnecessary movement
    const currentCenter = map.current.getCenter();
    const currentZoom = map.current.getZoom();
    const isAlreadyAtLocation =
      Math.abs(currentCenter.lng - city.longitude) < 0.01 &&
      Math.abs(currentCenter.lat - city.latitude) < 0.01 &&
      Math.abs(currentZoom - zoomLevel) < 0.5;

    // If already at location, just update the UI without moving the map
    if (isAlreadyAtLocation) {
      console.log(`Map already at ${cityName}, skipping movement`);

      // Just trigger a repaint to ensure markers are displayed correctly
      map.current.triggerRepaint();

      // Show toast notification
      toast({
        title: language === 'ar' ? `${city?.nameAr}` : `${city?.nameEn}`,
        description: language === 'ar'
          ? `تم العثور على ${cityStations.length} محطة في/بالقرب من المدينة`
          : `Found ${cityStations.length} stations in/near the city`,
      });

      return;
    }

    // Use faster animation for better responsiveness
    map.current.flyTo({
      center: [city.longitude, city.latitude],
      zoom: zoomLevel,
      essential: true,
      duration: 800, // Reduced from 1500 for faster response
      easing: (t) => t // Linear easing for faster movement
    });

    // Force map update and ensure markers are displayed correctly
    map.current.once('moveend', () => {
      if (map.current) {
        console.log(`Map movement completed to: ${cityName}`);

        // Trigger immediate repaint to show markers faster
        window.requestAnimationFrame(() => {
          map.current?.triggerRepaint();
        });
      }
    });

    // Show toast notification
    toast({
      title: language === 'ar' ? `${city?.nameAr}` : `${city?.nameEn}`,
      description: language === 'ar'
        ? `تم العثور على ${cityStations.length} محطة في/بالقرب من المدينة`
        : `Found ${cityStations.length} stations in/near the city`,
    });
  }, [cities, map, language, toast, detectLowPerformanceDevice]);

  // Helper to normalize Arabic strings for reliable comparison
  const normalizeString = (str: string): string => {
    if (!str) return '';
    return str.trim()
      .normalize('NFC')
      .replace(/أ|إ|آ/g, 'ا') // Normalize different ALEF forms
      .replace(/ة/g, 'ه')    // Normalize TAA MARBUTA
      .replace(/ى/g, 'ي');   // Normalize ALEF MAKSURA
  };

  // Filter stations by city name with optimized performance
  const filterStationsByCity = useCallback(async (cityName: string) => {
    try {
      if (!cityName || cityName === '') {
        // If no city is selected, return empty list to avoid showing all stations at once
        setFilteredStations([]);
        return;
      }

      setIsLoadingCity(true);

      // Move map to city immediately for better perceived performance
      // Normalized lookup to handle potential whitespace and Unicode issues
      const normalizedCityNameInput = normalizeString(cityName);
      const city = cities.find(c =>
        normalizeString(c.nameAr || '') === normalizedCityNameInput ||
        normalizeString(c.nameEn || '') === normalizedCityNameInput
      );

      if (!city) {
        console.error(`City not found: "${cityName}" (normalized: "${normalizedCityNameInput}")`);
        throw new Error(`City ${cityName} not found`);
      }

      // Note: We don't fly to the city immediately anymore to avoid fighting with fitBounds
      // which will be called in moveMapToCity

      const currentStations = stations; // Capture current stations

      // Check cache first for better performance
      if (cityStationsCache[cityName]) {
        // Use cached results immediately
        setFilteredStations(cityStationsCache[cityName]);
        // Just update the map with station count
        moveMapToCity(cityName, cityStationsCache[cityName]);
        setIsLoadingCity(false);
        return;
      }

      // Pre-allocate memory for results to avoid garbage collection
      const cityStationsResult: GasStation[] = [];
      const stationsWithDistance: (GasStation & { distanceFromCity?: number })[] = [];

      // Find all stations in the selected city - use indexed lookup for better performance
      const targetCityAr = normalizeString(city.nameAr || '');
      const targetCityEn = normalizeString(city.nameEn || '');

      for (let i = 0; i < currentStations.length; i++) {
        const station = currentStations[i];
        const stationRegion = normalizeString(station.region || '');

        if (stationRegion === targetCityAr || stationRegion === targetCityEn) {
          cityStationsResult.push(station);
        }
      }


      // If we found exact matches, use them
      if (cityStationsResult.length > 0) {
        // Update cache
        setCityStationsCache(prev => ({ ...prev, [cityName]: cityStationsResult }));
        setFilteredStations(cityStationsResult);
        moveMapToCity(cityName, cityStationsResult);
        setIsLoadingCity(false);
        return;
      }

      // If no exact matches, use proximity search with optimized algorithm
      // Use spatial indexing approach for better performance
      const cityLat = city.latitude;
      const cityLng = city.longitude;

      // Pre-calculate constants for distance calculation
      const cosLat = Math.cos(cityLat * Math.PI / 180);
      const MAX_DISTANCE = 50; // km

      // Process all stations with optimized distance calculation
      for (let i = 0; i < stations.length; i++) {
        const station = stations[i];

        // Quick filter using bounding box (much faster than full distance calculation)
        // 1 degree of latitude is approximately 111km
        // 1 degree of longitude varies with latitude
        const latDiff = Math.abs(station.latitude - cityLat);
        if (latDiff > (MAX_DISTANCE / 111)) continue;

        const lngDiff = Math.abs(station.longitude - cityLng);
        if (lngDiff > (MAX_DISTANCE / (111 * cosLat))) continue;

        // Now do the more expensive precise calculation
        const distance = calculateDistance(
          station.latitude,
          station.longitude,
          cityLat,
          cityLng
        );

        if (distance <= MAX_DISTANCE) {
          stationsWithDistance.push({ ...station, distanceFromCity: distance });
        }
      }

      // Sort by distance and limit results
      stationsWithDistance.sort((a, b) => (a.distanceFromCity || 0) - (b.distanceFromCity || 0));

      // Take only the closest 500 stations for performance
      const nearbyStations = stationsWithDistance.slice(0, 500);

      // Update cache
      setCityStationsCache(prev => ({ ...prev, [cityName]: nearbyStations }));
      setFilteredStations(nearbyStations);
      moveMapToCity(cityName, nearbyStations);
      setIsLoadingCity(false);

      // Trigger a repaint to ensure markers appear on Safari
      if (map.current) {
        map.current.triggerRepaint();
        window.requestAnimationFrame(() => {
          map.current?.resize();
          map.current?.triggerRepaint();
        });
      }
    } catch (error) {
      console.error("Error filtering stations by city:", error);
      setFilteredStations([]);
      handleCityError(error);
      setIsLoadingCity(false);
    }
  }, [stations, cities, language, setFilteredStations, calculateDistance, cityStationsCache, moveMapToCity, handleCityError]);

  // Clear city filter cache
  const clearCityCache = useCallback(() => {
    setCityStationsCache({});
  }, []);

  return {
    filterStationsByCity,
    calculateDistance,
    isLoadingCity,
    clearCityCache
  };
};
