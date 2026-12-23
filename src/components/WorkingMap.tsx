import React, { useEffect, useRef, useState } from 'react';

interface Station {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  city: string;
  address: string;
}

interface WorkingMapProps {
  stations: Station[];
  selectedStation?: Station | null;
  onSelectStation?: (station: Station) => void;
}

const WorkingMap: React.FC<WorkingMapProps> = ({
  stations,
  selectedStation,
  onSelectStation
}) => {
  const [mapLoaded, setMapLoaded] = useState(false);
  const [selectedStationInfo, setSelectedStationInfo] = useState<Station | null>(null);

  useEffect(() => {
    // Simulate map loading
    const timer = setTimeout(() => {
      setMapLoaded(true);
      console.log('✅ تم تحميل الخريطة بنجاح');
    }, 1000);

    return () => clearTimeout(timer);
  }, []);

  const handleStationClick = (station: Station) => {
    setSelectedStationInfo(station);
    if (onSelectStation) {
      onSelectStation(station);
    }
  };

  return (
    <div className="w-full h-full min-h-96 bg-gray-100 border-2 border-blue-500 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="bg-blue-600 text-white p-4 text-center">
        <h3 className="text-lg font-bold">🗺️ خريطة محطات الوقود التفاعلية</h3>
        <p className="text-sm mt-1">
          {mapLoaded ? `✅ تم تحميل ${stations.length} محطة` : '⏳ جاري التحميل...'}
        </p>
      </div>

      {/* Map Area */}
      <div className="relative h-96 bg-gradient-to-br from-green-100 to-blue-100 p-4">
        {mapLoaded ? (
          <>
            {/* Simulated Map Background */}
            <div className="absolute inset-4 bg-green-200 rounded-lg border-2 border-green-400 flex items-center justify-center">
              <div className="text-center">
                <div className="text-6xl mb-4">🗺️</div>
                <p className="text-green-800 font-bold">المملكة العربية السعودية</p>
                <p className="text-green-600 text-sm">خريطة تفاعلية لمحطات الوقود</p>
              </div>
            </div>

            {/* Station Markers Grid */}
            <div className="absolute inset-4 grid grid-cols-8 gap-2 p-4">
              {stations.slice(0, 32).map((station, index) => (
                <button
                  key={station.id}
                  onClick={() => handleStationClick(station)}
                  className={`
                    w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold
                    transition-all duration-200 hover:scale-110 hover:shadow-lg
                    ${selectedStationInfo?.id === station.id 
                      ? 'bg-red-500 ring-4 ring-red-300' 
                      : 'bg-green-500 hover:bg-green-600'
                    }
                  `}
                  title={station.name}
                >
                  ⛽
                </button>
              ))}
            </div>

            {/* Controls */}
            <div className="absolute top-8 right-8 flex flex-col gap-2">
              <button className="bg-white border-2 border-gray-300 w-8 h-8 rounded flex items-center justify-center hover:bg-gray-50">
                +
              </button>
              <button className="bg-white border-2 border-gray-300 w-8 h-8 rounded flex items-center justify-center hover:bg-gray-50">
                -
              </button>
            </div>

            {/* Legend */}
            <div className="absolute bottom-8 left-8 bg-white p-3 rounded-lg shadow-lg border">
              <div className="flex items-center gap-2 text-sm">
                <div className="w-4 h-4 bg-green-500 rounded-full"></div>
                <span>محطة وقود</span>
              </div>
              <div className="flex items-center gap-2 text-sm mt-1">
                <div className="w-4 h-4 bg-red-500 rounded-full"></div>
                <span>محطة مختارة</span>
              </div>
            </div>
          </>
        ) : (
          <div className="absolute inset-4 bg-gray-200 rounded-lg flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin text-4xl mb-4">⏳</div>
              <p className="text-gray-600">جاري تحميل الخريطة...</p>
            </div>
          </div>
        )}
      </div>

      {/* Station Info Panel */}
      {selectedStationInfo && (
        <div className="bg-white border-t-2 border-blue-500 p-4">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <h4 className="font-bold text-lg text-blue-600 mb-2">
                📍 {selectedStationInfo.name}
              </h4>
              <p className="text-gray-600 mb-1">
                🏙️ المدينة: {selectedStationInfo.city}
              </p>
              <p className="text-gray-600 mb-1">
                📍 العنوان: {selectedStationInfo.address}
              </p>
              <p className="text-gray-500 text-sm">
                📍 الإحداثيات: {selectedStationInfo.latitude.toFixed(4)}, {selectedStationInfo.longitude.toFixed(4)}
              </p>
            </div>
            <button
              onClick={() => setSelectedStationInfo(null)}
              className="text-gray-400 hover:text-gray-600 text-xl"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="bg-gray-50 p-3 text-center text-sm text-gray-600">
        إجمالي المحطات: {stations.length} | المعروضة: {Math.min(32, stations.length)} | 
        {selectedStationInfo ? ` المختارة: ${selectedStationInfo.name}` : ' اختر محطة للمزيد من التفاصيل'}
      </div>
    </div>
  );
};

export default WorkingMap;
