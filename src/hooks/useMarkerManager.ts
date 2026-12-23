
import { useCallback, useEffect, useState, useRef } from 'react';
import * as mapboxgl from 'mapbox-gl';
import { GasStation } from '@/types/station';
import { createMarkerElement, stylePopupCloseButton, getPopup, handleMarkerHover } from '@/components/map/utils/markerUtils';
import { addMarkerPositionTracking } from '@/utils/markerAnimationUtils';
import '@/components/map/marker-styles.css';

// Detect if device is likely low performance
const detectLowPerformanceDevice = (): boolean => {
  // Check for various indicators of low-performance devices
  const isSlowCPU = navigator.hardwareConcurrency !== undefined && navigator.hardwareConcurrency <= 4;
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

  return isSlowCPU || isMobile;
};

// Detect iOS/Safari where Mapbox marker positioning needs a forced recalculation
const detectIOSSafari = (): boolean => {
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
  const safari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
  return iOS || safari;
};

interface MarkerManagerOptions {
  map: mapboxgl.Map | null;
  stations: GasStation[];
  selectedStation: GasStation | null;
  onSelectStation: (station: GasStation | null) => void;
  language: 'ar' | 'en';
  createPopupContent: (station: GasStation) => HTMLElement;
}

interface StationMarker {
  marker: mapboxgl.Marker;
  popup: mapboxgl.Popup;
  stationId: string;
}

export const useMarkerManager = ({
  map,
  stations,
  selectedStation,
  onSelectStation,
  language,
  createPopupContent
}: MarkerManagerOptions) => {
  const markersRef = useRef<StationMarker[]>([]);
  const activePopupRef = useRef<mapboxgl.Popup | null>(null);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const iosFixAppliedRef = useRef(false);
  const [mapLoaded, setMapLoaded] = useState(false);

  // Check if map is loaded
  useEffect(() => {
    if (!map) return;

    if (map.loaded()) {
      setMapLoaded(true);
    } else {
      const onLoadHandler = () => {
        console.log("Map loaded in MarkerManager");
        setMapLoaded(true);
      };

      map.on('load', onLoadHandler);
      return () => {
        map.off('load', onLoadHandler);
      };
    }
  }, [map]);

  // Clear all markers from the map
  const clearMarkers = useCallback(() => {
    if (markersRef.current.length > 0) {
      markersRef.current.forEach(({ marker }) => {
        marker.remove();
      });
      markersRef.current = [];
    }
  }, []);

  // Update markers on the map with optimized performance
  const updateMarkers = useCallback(() => {
    if (!map || !mapLoaded) {
      return;
    }

    const container = map.getContainer();
    if (!container || container.offsetWidth === 0 || container.offsetHeight === 0) {
      console.warn("Skipping marker update, map container has 0 size (Safari iOS bug)");
      return;
    }

    console.log(`Updating ${stations.length} markers on map`);

    // Check if we're on a low-performance device
    const lowPerformance = detectLowPerformanceDevice();

    // Get current map bounds to only render visible markers
    const bounds = map.getBounds();

    // Clear existing markers
    clearMarkers();

    // Use batch processing for better performance with large datasets
    const processBatch = (startIndex: number, batchSize: number) => {
      // Process only a batch of stations at a time
      const endIndex = Math.min(startIndex + batchSize, stations.length);
      const visibleStations = stations.slice(startIndex, endIndex).filter(station => {
        // If we have a reasonable number of stations, show all of them to ensure they appear during transitions
        if (stations.length < 500) return true;

        // Only create markers for stations in the current viewport (with padding)
        return bounds.contains([station.longitude, station.latitude]);
      });


      // Add markers for this batch
      visibleStations.forEach(station => {
        try {
          // Create marker element with optimized styling
          const el = createMarkerElement(station, selectedStation?.id || null);

          // Get popup from cache or create a new one
          const popup = getPopup(station.id, createPopupContent(station));

          // Create the marker with error handling
          let marker;
          try {
            // Check if map is valid before adding marker
            if (map && map.getContainer()) {
              // Create a wrapper for Mapbox to control
              const wrapper = document.createElement('div');
              wrapper.className = 'marker-wrapper';
              wrapper.style.width = '28px';
              wrapper.style.height = '28px';
              wrapper.style.zIndex = '100';
              wrapper.appendChild(el);

              marker = new mapboxgl.Marker({
                element: wrapper,
                // Optimize for performance
                anchor: 'bottom',
                offset: [0, 0],
                // Disable dragging for better performance
                draggable: false,
              })
                .setLngLat([station.longitude, station.latitude]);

              // Safely add marker to map
              marker.addTo(map);
            } else {
              console.warn(`Map not ready for station ${station.id}, skipping marker creation`);
              return; // Skip this marker if map is not ready
            }
          } catch (err) {
            console.error(`Error adding marker for station ${station.id}:`, err);
            return; // Skip this marker if there's an error
          }

          // Add hover event for desktop devices only
          if (!lowPerformance && window.innerWidth > 768) {
            el.addEventListener('mouseenter', () => {
              // Use optimized hover handler
              handleMarkerHover(el, popup, map, activePopupRef, hoverTimeoutRef);
            });

            el.addEventListener('mouseleave', () => {
              // Clear hover timeout
              if (hoverTimeoutRef.current) {
                clearTimeout(hoverTimeoutRef.current);
                hoverTimeoutRef.current = null;
              }

              // Remove hover styling
              el.classList.remove('marker-hover');

              // Don't remove the popup right away to allow clicking on it
              setTimeout(() => {
                // Only close if it's not being interacted with
                const popupEl = popup.getElement();
                if (popupEl && !popupEl.matches(':hover')) {
                  popup.remove();
                  if (activePopupRef.current === popup) {
                    activePopupRef.current = null;
                  }
                }
              }, 300);
            });
          }

          // Add click event with optimized handler - select only, fixed overlay handled by InteractiveMap
          el.addEventListener('click', (e) => {
            e.stopPropagation();

            // Select the station - this will trigger the fixed overlay in InteractiveMap
            onSelectStation(station);

            // Just remove any active popups to avoid clutter
            if (activePopupRef.current) {
              activePopupRef.current.remove();
              activePopupRef.current = null;
            }
          });

          // Store the marker reference for later cleanup
          markersRef.current.push({
            marker,
            popup,
            stationId: station.id
          });
        } catch (err) {
          console.error(`Error creating marker for station ${station.id}:`, err);
        }
      });

      // Process next batch if needed
      if (endIndex < stations.length) {
        // Use requestAnimationFrame for smoother UI during batch processing
        window.requestAnimationFrame(() => {
          processBatch(endIndex, batchSize);
        });
      }
    };

    // Start batch processing with appropriate batch size based on device performance
    const batchSize = lowPerformance ? 10 : 30;
    processBatch(0, batchSize);

  }, [map, stations, selectedStation, onSelectStation, clearMarkers, createPopupContent, mapLoaded]);

  // Handle flying to selected station separately to avoid recursion
  useEffect(() => {
    if (selectedStation && map && mapLoaded) {
      // Only fly if the map isn't already moving (user interaction)
      const isUserInteracting = map.isMoving() || map.isZooming();
      if (!isUserInteracting) {
        const stationLngLat: [number, number] = [selectedStation.longitude, selectedStation.latitude];

        map.flyTo({
          center: stationLngLat,
          zoom: 14,
          essential: true,
          duration: 1000
        });
      }
    }
  }, [selectedStation, map, mapLoaded]);

  // Clear markers when component unmounts
  useEffect(() => {
    return () => {
      clearMarkers();
    };
  }, [clearMarkers]);

  // Update markers when map moves or zooms (NO resize event - would cause infinite loop)
  useEffect(() => {
    if (!map || !mapLoaded) return;

    const onMapChange = () => {
      updateMarkers();
    };

    map.on('moveend', onMapChange);
    map.on('zoomend', onMapChange);

    return () => {
      map.off('moveend', onMapChange);
      map.off('zoomend', onMapChange);
    };
  }, [map, mapLoaded, updateMarkers]);

  // iOS one-time fix: on first idle, force a resize + setCenter to reposition all markers.
  // This runs ONCE via a ref flag to prevent infinite loops.
  useEffect(() => {
    if (!map || !mapLoaded) return;
    if (!detectIOSSafari()) return;
    if (iosFixAppliedRef.current) return;

    const applyFix = () => {
      if (iosFixAppliedRef.current) return;
      iosFixAppliedRef.current = true;
      const center = map.getCenter();
      map.resize();
      requestAnimationFrame(() => {
        map.setCenter(center);
      });
    };

    if (map.loaded() && !map.isMoving()) {
      applyFix();
    } else {
      map.once('idle', applyFix);
    }

    return () => {
      map.off('idle', applyFix);
    };
  }, [map, mapLoaded]);

  return {
    updateMarkers
  };
};
