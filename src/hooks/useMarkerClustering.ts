import { useEffect, useRef, useState, useCallback } from 'react';
import * as mapboxgl from 'mapbox-gl';
import Supercluster from 'supercluster';
import { GasStation } from '@/types/station';
import { createMarkerElement } from '@/components/map/utils/markerUtils';

// Detect iOS/Safari where Mapbox marker positioning needs a forced recalculation
const detectIOSSafari = (): boolean => {
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
  const safari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
  return iOS || safari;
};

interface ClusterMarker {
  marker: mapboxgl.Marker;
  id: number | string;
  isCluster: boolean;
  count?: number;
  stationId?: string;
  element: HTMLDivElement;
}

interface UseMarkerClusteringProps {
  map: mapboxgl.Map | null;
  stations: GasStation[];
  selectedStation: GasStation | null;
  onSelectStation: (station: GasStation | null) => void;
  language: 'ar' | 'en';
}

export const useMarkerClustering = ({
  map,
  stations,
  selectedStation,
  onSelectStation,
  language
}: UseMarkerClusteringProps) => {
  const superclusterRef = useRef<Supercluster | null>(null);

  // Use a Map to track active markers by ID for recycling
  // Key: "cluster-{id}" or "station-{id}"
  const markersMapRef = useRef<Map<string, ClusterMarker>>(new Map());

  const [mapLoaded, setMapLoaded] = useState(false);

  // Check if map is loaded
  useEffect(() => {
    if (!map) return;

    if (map.loaded()) {
      setMapLoaded(true);
    } else {
      const onLoadHandler = () => {
        console.log("Map loaded in MarkerClustering");
        setMapLoaded(true);
      };

      map.on('load', onLoadHandler);
      return () => {
        map.off('load', onLoadHandler);
      };
    }
  }, [map]);

  // Main function to update markers efficiently
  const updateMarkers = useCallback(() => {
    if (!map || !superclusterRef.current) return;

    const container = map.getContainer();
    if (!container || container.offsetWidth === 0 || container.offsetHeight === 0) {
      console.warn("Skipping cluster update, map container has 0 size (Safari iOS bug)");
      return;
    }

    // Get current map bounds
    const bounds = map.getBounds();
    const bbox: [number, number, number, number] = [
      bounds.getWest(),
      bounds.getSouth(),
      bounds.getEast(),
      bounds.getNorth()
    ];

    // Get current zoom level
    const zoom = Math.floor(map.getZoom());

    // Get clusters for current view - use world bounds if total stations are limited
    const searchBbox = stations.length < 500 ? [-180, -90, 180, 90] as [number, number, number, number] : bbox;
    const clusters = superclusterRef.current.getClusters(searchBbox, zoom);

    // Track which markers are currently visible to handle removals
    const currentVisibleIds = new Set<string>();

    // Process each cluster/point
    clusters.forEach(cluster => {
      const [longitude, latitude] = cluster.geometry.coordinates;
      const { cluster: isCluster, point_count: count, stationId } = cluster.properties;

      // Generate a unique ID for the marker
      const uniqueId = isCluster
        ? `cluster-${cluster.id}`
        : `station-${stationId}`;

      currentVisibleIds.add(uniqueId);

      // Check if we already have this marker
      let existingMarkerObj = markersMapRef.current.get(uniqueId);

      if (existingMarkerObj) {
        // RECYCLE: Update position if needed
        const currentLngLat = existingMarkerObj.marker.getLngLat();
        if (currentLngLat.lng !== longitude || currentLngLat.lat !== latitude) {
          existingMarkerObj.marker.setLngLat([longitude, latitude]);
        }
      } else {
        // CREATE: New marker needed
        let el: HTMLDivElement;

        if (isCluster) {
          // Create cluster marker wrapper (Mapbox controls this)
          el = document.createElement('div');
          el.className = 'cluster-marker-wrapper';

          // Create the actual visible cluster (We animate this)
          const inner = document.createElement('div');
          inner.className = 'cluster-marker';
          inner.style.width = `${Math.min(count! * 5 + 30, 60)}px`;
          inner.style.height = `${Math.min(count! * 5 + 30, 60)}px`;
          inner.style.borderRadius = '50%';
          inner.style.backgroundColor = '#7c3aed'; // Purple color
          inner.style.display = 'flex';
          inner.style.alignItems = 'center';
          inner.style.justifyContent = 'center';
          inner.style.color = 'white';
          inner.style.fontWeight = 'bold';
          inner.style.boxShadow = '0 0 10px rgba(0, 0, 0, 0.3)';
          inner.textContent = count!.toString();

          el.appendChild(inner);

          // Add click event to zoom in on cluster
          el.addEventListener('click', () => {
            const expansionZoom = Math.min(
              superclusterRef.current!.getClusterExpansionZoom(cluster.id as number),
              20
            );
            map.flyTo({
              center: [longitude, latitude],
              zoom: expansionZoom,
              speed: 1.5,
              essential: true
            });
          });
        } else {
          // Find the station for this marker
          const station = stations.find(s => s.id === stationId);
          if (!station) return; // Skip if station not found

          // Create regular marker wrapper
          el = document.createElement('div');
          el.className = 'marker-wrapper';
          el.style.width = '28px';
          el.style.height = '28px';
          el.style.zIndex = '100';

          // Create regular marker (MapMarkerManager will handle this for non-clustered, 
          // but we need it here for clusters that decomposed)
          const inner = createMarkerElement(station, null);
          el.appendChild(inner);

          // Add click event to select station
          el.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent map click
            onSelectStation(station);
          });
        }

        // Create and add marker to map
        const marker = new mapboxgl.Marker({ element: el })
          .setLngLat([longitude, latitude])
          .addTo(map);

        // Store marker reference
        const newMarkerObj: ClusterMarker = {
          marker,
          id: isCluster ? cluster.id as number : stationId,
          isCluster: !!isCluster,
          count: count,
          stationId: stationId as string,
          element: el
        };

        markersMapRef.current.set(uniqueId, newMarkerObj);
      }
    });

    // CLEANUP: Remove markers that are no longer visible
    const idsToRemove: string[] = [];
    markersMapRef.current.forEach((_, id) => {
      if (!currentVisibleIds.has(id)) {
        idsToRemove.push(id);
      }
    });

    idsToRemove.forEach(id => {
      const markerObj = markersMapRef.current.get(id);
      if (markerObj) {
        markerObj.marker.remove();
        markersMapRef.current.delete(id);
      }
    });
  }, [map, stations, onSelectStation, mapLoaded]);

  // In useMarkerClustering, after updateMarkers runs, force iOS recalculation
  useEffect(() => {
    if (!map || !mapLoaded) return;
    if (!detectIOSSafari()) return;

    const handleUpdateDone = () => {
      const currentCenter = map.getCenter();
      requestAnimationFrame(() => {
        map.resize();
        map.setCenter(currentCenter);
      });
    };

    // Listen to the first moveend after map becomes ready
    map.once('idle', handleUpdateDone);
    return () => {
      map.off('idle', handleUpdateDone);
    };
  }, [map, mapLoaded]);

  // Initialize supercluster
  useEffect(() => {
    if (!stations.length) return;

    superclusterRef.current = new Supercluster({
      radius: 60,
      maxZoom: 16,
      minPoints: 3,
    });

    const points = stations.map(station => ({
      type: 'Feature' as const,
      properties: {
        id: station.id,
        name: station.name,
        cluster: false,
        stationId: station.id,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: [station.longitude, station.latitude] as [number, number]
      }
    }));

    superclusterRef.current.load(points);

    if (map && mapLoaded) {
      updateMarkers();
    }
  }, [stations, map, mapLoaded, updateMarkers]);

  // Update markers when map moves or zoom changes (NO resize event to avoid infinite loops)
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

  // Efficiently highlight selected station marker
  useEffect(() => {
    if (!map) return;

    markersMapRef.current.forEach(markerObj => {
      if (!markerObj.isCluster && markerObj.element) {
        const inner = markerObj.element.querySelector('.marker-pin');
        if (inner) {
          inner.classList.remove('selected');
        }
        markerObj.element.style.zIndex = '1';
      }
    });

    if (!selectedStation) return;

    const selectedId = `station-${selectedStation.id}`;
    const selectedMarkerObj = markersMapRef.current.get(selectedId);

    if (selectedMarkerObj) {
      // Fly to station position
      const isUserInteracting = map.isMoving() || map.isZooming();
      if (!isUserInteracting) {
        map.flyTo({
          center: selectedMarkerObj.marker.getLngLat(),
          zoom: 14,
          essential: true,
          duration: 1000
        });
      }

      const inner = selectedMarkerObj.element.querySelector('.marker-pin');
      if (inner) {
        inner.classList.add('selected');
      }
      selectedMarkerObj.element.style.zIndex = '999';
    }
  }, [selectedStation, map, mapLoaded]);

  return { updateMarkers };
};

