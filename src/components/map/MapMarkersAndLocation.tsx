
import React, { useState, useEffect, useRef } from 'react';
import MapMarkerManager from './MapMarkerManager';
import ClusteredMarkers from './ClusteredMarkers';
import UserLocationMarker from './UserLocationMarker';
import { GasStation } from '@/types/station';
import * as mapboxgl from 'mapbox-gl';
import './cluster-styles.css';

interface MapMarkersAndLocationProps {
  map: mapboxgl.Map;
  filteredStations: GasStation[];
  selectedStation: GasStation | null;
  onSelectStation: (station: GasStation | null) => void;
  language: 'ar' | 'en';
  userLocation: { latitude: number; longitude: number } | null;
  createPopupContent: (station: GasStation) => HTMLElement;
}

const isIOSSafari = (): boolean => {
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
  const safari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
  return iOS || safari;
};

const MapMarkersAndLocation: React.FC<MapMarkersAndLocationProps> = ({
  map,
  filteredStations,
  selectedStation,
  onSelectStation,
  language,
  userLocation,
  createPopupContent
}) => {
  // Determine whether to use clustering based on station count
  const [useClustering, setUseClustering] = useState(false);

  // On iOS Safari, defer marker rendering until map stops moving
  const [mapIsReady, setMapIsReady] = useState(() => !isIOSSafari());
  const pendingStationsRef = useRef<GasStation[]>(filteredStations);

  // Enable clustering when there are many stations
  useEffect(() => {
    setUseClustering(filteredStations.length > 20);
  }, [filteredStations.length]);

  // iOS fix: wait for map to stop moving before rendering markers
  useEffect(() => {
    if (!isIOSSafari()) return;

    pendingStationsRef.current = filteredStations;

    if (map.isMoving() || map.isZooming()) {
      // Map is animating - wait for it to stop
      setMapIsReady(false);

      const onMoveEnd = () => {
        // Give one animation frame for Safari to finish layout
        requestAnimationFrame(() => {
          map.resize();
          setMapIsReady(true);
        });
      };

      map.once('moveend', onMoveEnd);
      return () => {
        map.off('moveend', onMoveEnd);
      };
    } else {
      // Map is already idle - safe to show markers
      requestAnimationFrame(() => {
        map.resize();
        setMapIsReady(true);
      });
    }
  }, [filteredStations, map]);

  // On non-iOS, always ready
  const stationsToRender = isIOSSafari()
    ? (mapIsReady ? filteredStations : [])
    : filteredStations;

  return (
    <>
      {/* Use either clustered markers or regular markers based on station count */}
      {useClustering ? (
        <ClusteredMarkers
          map={map}
          stations={stationsToRender}
          selectedStation={selectedStation}
          onSelectStation={onSelectStation}
          language={language}
        />
      ) : (
        <MapMarkerManager
          map={map}
          stations={stationsToRender}
          selectedStation={selectedStation}
          onSelectStation={onSelectStation}
          language={language}
          createPopupContent={createPopupContent}
        />
      )}

      <UserLocationMarker
        map={map}
        userLocation={userLocation}
      />
    </>
  );
};

export default MapMarkersAndLocation;
