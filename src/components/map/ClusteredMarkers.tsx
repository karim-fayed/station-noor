import React, { useEffect } from 'react';
import * as mapboxgl from 'mapbox-gl';
import { GasStation } from '@/types/station';
import { useMarkerClustering } from '@/hooks/useMarkerClustering';
import './cluster-styles.css';

interface ClusteredMarkersProps {
  map: mapboxgl.Map;
  stations: GasStation[];
  selectedStation: GasStation | null;
  onSelectStation: (station: GasStation | null) => void;
  language: 'ar' | 'en';
}

const ClusteredMarkers: React.FC<ClusteredMarkersProps> = ({
  map,
  stations,
  selectedStation,
  onSelectStation,
  language
}) => {
  // Use the marker clustering hook
  const { updateMarkers } = useMarkerClustering({
    map,
    stations,
    selectedStation,
    onSelectStation,
    language
  });

  // Update markers when components properties change
  useEffect(() => {
    if (map && map.loaded()) {
      updateMarkers();
    }
  }, [stations, selectedStation, updateMarkers, map]);

  return null;
};

export default ClusteredMarkers;
