import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from "recharts";
import {
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  Database,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  FilterX,
  Flame,
  Fuel,
  Globe,
  HardHat,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  Radar,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { clearStationsCache } from "@/services/stationService";
import { useLanguage } from "@/i18n/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  GEOGRAPHIC_SECTORS,
  GeographicSector,
  getMergedSectorPolygons,
} from "@/utils/saudiSectorsGIS";
import {
  clusterStationsByZoom,
  exportExecutiveExcelReport,
  exportExecutivePdfReport,
  formatPercent,
  getHeadingCardinalLabel,
  isValidCoordinate,
  mapRawRowToStation,
  MapStyleKey,
  NetworkStation,
  OperationStatus,
  OperationType,
} from "@/utils/networkMapHelpers";

interface NetworkMapDashboardProps {
  onStationsSaved?: () => void;
  isReadOnly?: boolean;
}

const SAUDI_CENTER: [number, number] = [24.2, 45.0];
const SAUDI_DEFAULT_ZOOM = 5;

const MAP_TILE_LAYERS: Record<
  MapStyleKey,
  { url: string; attribution: string; labelAr: string; labelEn: string; darkFilter?: boolean }
> = {
  light: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
    labelAr: "فاتح",
    labelEn: "Light",
  },
  dark: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
    labelAr: "داكن",
    labelEn: "Dark",
    darkFilter: true,
  },
  satellite: {
    url: "https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
    attribution: "&copy; Google Satellite",
    labelAr: "قمر صناعي",
    labelEn: "Satellite",
  },
};

const OPERATION_TYPES: {
  key: OperationType;
  labelEn: string;
  labelAr: string;
  color: string;
  barColor: string;
  bgClass: string;
  borderClass: string;
  activeClass: string;
  icon: React.ElementType;
  svgPath: string;
}[] = [
  {
    key: "COCO",
    labelEn: "COCO",
    labelAr: "تشغيل ذاتي",
    color: "#50266F",
    barColor: "#50266F",
    bgClass: "bg-white/80 hover:bg-purple-50/90",
    borderClass: "border-purple-200/80",
    activeClass: "ring-2 ring-[#50266F] bg-purple-100/90 border-[#50266F] shadow-md",
    icon: Building2,
    svgPath: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/>',
  },
  {
    key: "Franchise",
    labelEn: "Franchise",
    labelAr: "امتياز تجاري",
    color: "#F17B21",
    barColor: "#F17B21",
    bgClass: "bg-white/80 hover:bg-orange-50/90",
    borderClass: "border-orange-200/80",
    activeClass: "ring-2 ring-[#F17B21] bg-orange-100/90 border-[#F17B21] shadow-md",
    icon: Layers,
    svgPath: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  },
  {
    key: "Partners",
    labelEn: "Partners",
    labelAr: "شركاء",
    color: "#0ea5e9",
    barColor: "#0ea5e9",
    bgClass: "bg-white/80 hover:bg-sky-50/90",
    borderClass: "border-sky-200/80",
    activeClass: "ring-2 ring-sky-500 bg-sky-100/90 border-sky-500 shadow-md",
    icon: Users,
    svgPath: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  },
];

const OPERATION_STATUSES: {
  key: OperationStatus;
  labelEn: string;
  labelAr: string;
  color: string;
  bgClass: string;
  borderClass: string;
  activeClass: string;
  icon: React.ElementType;
}[] = [
  {
    key: "Operated",
    labelEn: "Operated",
    labelAr: "تعمل",
    color: "#10b981",
    bgClass: "bg-white/80 hover:bg-emerald-50/90",
    borderClass: "border-emerald-200/80",
    activeClass: "ring-2 ring-emerald-600 bg-emerald-100/90 border-emerald-500 shadow-md",
    icon: CheckCircle2,
  },
  {
    key: "Under Construction",
    labelEn: "Under Construction",
    labelAr: "تحت الإنشاء",
    color: "#f59e0b",
    bgClass: "bg-white/80 hover:bg-amber-50/90",
    borderClass: "border-amber-200/80",
    activeClass: "ring-2 ring-amber-500 bg-amber-100/90 border-amber-500 shadow-md",
    icon: HardHat,
  },
  {
    key: "Under Licensing",
    labelEn: "Under Licensing",
    labelAr: "تحت الترخيص",
    color: "#3b82f6",
    bgClass: "bg-white/80 hover:bg-blue-50/90",
    borderClass: "border-blue-200/80",
    activeClass: "ring-2 ring-blue-500 bg-blue-100/90 border-blue-500 shadow-md",
    icon: Clock,
  },
  {
    key: "Suspended",
    labelEn: "Suspended",
    labelAr: "موقوف",
    color: "#ef4444",
    bgClass: "bg-white/80 hover:bg-red-50/90",
    borderClass: "border-red-200/80",
    activeClass: "ring-2 ring-red-500 bg-red-100/90 border-red-500 shadow-md",
    icon: Ban,
  },
];

function getStatusColor(status: OperationStatus | null): string {
  if (status === "Operated") return "#10b981";
  if (status === "Under Construction") return "#f59e0b";
  if (status === "Under Licensing") return "#3b82f6";
  if (status === "Suspended") return "#ef4444";
  return "#64748b";
}

const NetworkMapDashboard: React.FC<NetworkMapDashboardProps> = ({
  onStationsSaved,
  isReadOnly = false,
}) => {
  const { language } = useLanguage();
  const isAr = language === "ar";
  const { toast } = useToast();

  // Data source state
  const [dataSource, setDataSource] = useState<"live" | "excel">("live");
  const [liveStations, setLiveStations] = useState<NetworkStation[]>([]);
  const [excelStations, setExcelStations] = useState<NetworkStation[]>([]);
  const [excelFileName, setExcelFileName] = useState<string>("");
  const [excelInvalidCount, setExcelInvalidCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSavingExcel, setIsSavingExcel] = useState<boolean>(false);

  // Filters & UI modes
  const [selectedOpType, setSelectedOpType] = useState<OperationType | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<OperationStatus | null>(null);
  const [selectedSector, setSelectedSector] = useState<GeographicSector | null>(null);
  const [showStatusCards, setShowStatusCards] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // GIS Intelligence Tools
  const [mapStyle, setMapStyle] = useState<MapStyleKey>("light");
  const [isHeatmapMode, setIsHeatmapMode] = useState<boolean>(false);
  const [coverageRadiusKm, setCoverageRadiusKm] = useState<0 | 5 | 15 | 30>(0);
  const [useClustering, setUseClustering] = useState<boolean>(true);
  const [currentZoom, setCurrentZoom] = useState<number>(SAUDI_DEFAULT_ZOOM);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedStation, setSelectedStation] = useState<NetworkStation | null>(null);
  const [isStationFocusMode, setIsStationFocusMode] = useState<boolean>(false);
  const previousViewRef = useRef<{ center: L.LatLng; zoom: number; style: MapStyleKey } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const appliedMapStyleRef = useRef<MapStyleKey>("light");
  const sectorsLayerRef = useRef<L.LayerGroup | null>(null);
  const sectorGeoJsonLayersRef = useRef<Partial<Record<GeographicSector, L.GeoJSON>>>({});
  const coverageLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const fetchLiveStations = useCallback(async () => {
    setIsLoading(true);
    try {
      const fetchFromSource = async (tableOrView: string) => {
        const rows: Record<string, unknown>[] = [];
        let from = 0;
        const limit = 1000;
        let hasMore = true;

        while (hasMore) {
          const { data, error } = await (supabase as any)
            .from(tableOrView)
            .select("*")
            .or("status.neq.deleted,status.is.null")
            .range(from, from + limit - 1);

          if (error) throw error;

          if (data && data.length > 0) {
            rows.push(...(data as Record<string, unknown>[]));
            hasMore = data.length === limit;
            from += limit;
          } else {
            hasMore = false;
          }
        }
        return rows;
      };

      let rawRows: Record<string, unknown>[];
      try {
        rawRows = await fetchFromSource("stations_analytics_view");
      } catch {
        rawRows = await fetchFromSource("stations");
      }

      const mapped = rawRows
        .map((row, idx) => mapRawRowToStation(row, idx))
        .filter((s): s is NetworkStation => s !== null && s.rawStatus?.toLowerCase() !== "deleted");

      setLiveStations(mapped);
    } catch (err) {
      console.error("NetworkMapDashboard: error loading stations", err);
      toast({
        title: isAr ? "خطأ في تحميل بيانات الخريطة" : "Failed to load map data",
        description: isAr
          ? "تعذر جلب المحطات من قاعدة البيانات المباشرة"
          : "Could not fetch stations from Supabase",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [isAr, toast]);

  useEffect(() => {
    fetchLiveStations();
  }, [fetchLiveStations]);

  const activeStations = dataSource === "excel" ? excelStations : liveStations;

  const filteredStations = useMemo(() => {
    return activeStations.filter((s) => {
      if (selectedOpType && s.operationType !== selectedOpType) return false;
      if (selectedStatus && s.operationStatus !== selectedStatus) return false;
      if (selectedSector && s.sector !== selectedSector) return false;
      return true;
    });
  }, [activeStations, selectedOpType, selectedStatus, selectedSector]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return activeStations
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.region && s.region.toLowerCase().includes(q)) ||
          (s.sub_region && s.sub_region.toLowerCase().includes(q)) ||
          (s.fuel_types && s.fuel_types.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [activeStations, searchQuery]);

  const hasActiveFilter = Boolean(selectedOpType || selectedStatus || selectedSector);

  const clearAllFilters = () => {
    setSelectedOpType(null);
    setSelectedStatus(null);
    setSelectedSector(null);
  };

  // Card totals computed on activeStations so counts & percentages always stay visible
  const totalCount = activeStations.length;

  const opTypeCounts = useMemo(() => {
    const counts: Record<OperationType, number> = { COCO: 0, Franchise: 0, Partners: 0 };
    activeStations.forEach((s) => {
      if (s.operationType) counts[s.operationType] += 1;
    });
    return counts;
  }, [activeStations]);

  const statusCounts = useMemo(() => {
    const counts: Record<OperationStatus, number> = {
      Operated: 0,
      "Under Construction": 0,
      "Under Licensing": 0,
      Suspended: 0,
    };
    activeStations.forEach((s) => {
      if (s.operationStatus) counts[s.operationStatus] += 1;
    });
    return counts;
  }, [activeStations]);

  const sectorCounts = useMemo(() => {
    const counts: Record<GeographicSector, number> = {
      North: 0,
      Central: 0,
      West: 0,
      East: 0,
      South: 0,
    };
    activeStations.forEach((s) => {
      if (s.sector) counts[s.sector] += 1;
    });
    return counts;
  }, [activeStations]);

  const sectorOpBreakdown = useMemo(() => {
    const breakdown: Record<GeographicSector, Record<OperationType, number>> = {
      North: { COCO: 0, Franchise: 0, Partners: 0 },
      Central: { COCO: 0, Franchise: 0, Partners: 0 },
      West: { COCO: 0, Franchise: 0, Partners: 0 },
      East: { COCO: 0, Franchise: 0, Partners: 0 },
      South: { COCO: 0, Franchise: 0, Partners: 0 },
    };
    activeStations.forEach((s) => {
      if (s.sector && s.operationType) {
        breakdown[s.sector][s.operationType] += 1;
      }
    });
    return breakdown;
  }, [activeStations]);

  const miniChartData = useMemo(
    () =>
      GEOGRAPHIC_SECTORS.map((sec) => ({
        name: sec.key,
        value: sectorCounts[sec.key],
        color: sec.fillColor,
      })),
    [sectorCounts]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: SAUDI_CENTER,
      zoom: SAUDI_DEFAULT_ZOOM,
      maxZoom: 21,
      zoomSnap: 0.5,
      zoomControl: true,
    });

    const tileCfg = MAP_TILE_LAYERS.light;
    const tileLayer = L.tileLayer(tileCfg.url, {
      attribution: tileCfg.attribution,
      maxNativeZoom: 19,
      maxZoom: 21,
    }).addTo(map);

    const sectorsLayer = L.layerGroup().addTo(map);
    const coverageLayer = L.layerGroup().addTo(map);
    const markersLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    sectorsLayerRef.current = sectorsLayer;
    coverageLayerRef.current = coverageLayer;
    markersLayerRef.current = markersLayer;

    map.on("zoomend", () => {
      setCurrentZoom(map.getZoom());
    });

    // Render 5 merged Saudi Arabia GeoJSON sector polygons
    const mergedPolygons = getMergedSectorPolygons();
    GEOGRAPHIC_SECTORS.forEach((sec) => {
      const feature = mergedPolygons[sec.key];
      if (!feature) return;

      const geoLayer = L.geoJSON(feature, {
        style: {
          color: sec.strokeColor,
          weight: 1.5,
          opacity: 0.75,
          fillColor: sec.fillColor,
          fillOpacity: 0.12,
        },
        onEachFeature: (_feat, layer) => {
          layer.bindTooltip(`${sec.labelEn} — ${sec.labelAr}`, {
            sticky: true,
            direction: "top",
          });
          layer.on("click", () => {
            setSelectedSector((prev) => (prev === sec.key ? null : sec.key));
          });
          layer.on("mouseover", () => {
            (layer as L.Path).setStyle({ fillOpacity: 0.25, weight: 2.5 });
          });
          layer.on("mouseout", () => {
            (layer as L.Path).setStyle({ fillOpacity: 0.12, weight: 1.5 });
          });
        },
      }).addTo(sectorsLayer);

      sectorGeoJsonLayersRef.current[sec.key] = geoLayer;
    });

    const timer = setTimeout(() => map.invalidateSize(), 250);
    const resizeObserver = new ResizeObserver(() => map.invalidateSize());
    resizeObserver.observe(mapContainerRef.current);

    return () => {
      clearTimeout(timer);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      sectorsLayerRef.current = null;
      sectorGeoJsonLayersRef.current = {};
      coverageLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Switch map tile style (Light / Dark / Satellite)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const tilePane = map.getPane("tilePane");
    const cfg = MAP_TILE_LAYERS[mapStyle];

    if (tilePane) {
      tilePane.style.filter = cfg.darkFilter
        ? "invert(100%) hue-rotate(180deg) brightness(92%) contrast(92%)"
        : "none";
    }

    if (appliedMapStyleRef.current === mapStyle) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxNativeZoom: mapStyle === "satellite" ? 20 : 19,
      maxZoom: 21,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
    appliedMapStyleRef.current = mapStyle;
  }, [mapStyle]);

  // Invalidate map size when toggling fullscreen or status cards
  useEffect(() => {
    const timer = setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 200);
    return () => clearTimeout(timer);
  }, [isFullscreen, showStatusCards]);

  // Highlight selected sector polygon & zoom to its bounds
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    GEOGRAPHIC_SECTORS.forEach((sec) => {
      const geoLayer = sectorGeoJsonLayersRef.current[sec.key];
      if (!geoLayer) return;
      const isSelected = selectedSector === sec.key;
      geoLayer.setStyle({
        color: sec.strokeColor,
        weight: isSelected ? 3 : 1.5,
        opacity: isSelected ? 1 : 0.75,
        fillColor: sec.fillColor,
        fillOpacity: isSelected ? 0.28 : selectedSector ? 0.05 : 0.12,
      });
    });

    if (selectedSector) {
      const targetLayer = sectorGeoJsonLayersRef.current[selectedSector];
      if (targetLayer) {
        const bounds = targetLayer.getBounds();
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [24, 24], maxZoom: 8 });
        }
      }
    }
  }, [selectedSector]);

  // Render Coverage Radius circles (5km / 15km / 30km)
  useEffect(() => {
    const map = mapRef.current;
    const layer = coverageLayerRef.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (coverageRadiusKm === 0) return;

    const radiusMeters = coverageRadiusKm * 1000;
    filteredStations.forEach((st) => {
      L.circle([st.latitude, st.longitude], {
        radius: radiusMeters,
        color: "#50266F",
        weight: 1.8,
        dashArray: "5 4",
        opacity: 0.7,
        fillColor: "#F17B21",
        fillOpacity: 0.18,
        interactive: false,
      }).addTo(layer);
    });

    if (map.getZoom() < 7 && filteredStations.length > 0) {
      map.setZoom(7);
    }
  }, [filteredStations, coverageRadiusKm]);

  // Render Smart Dual-Layer Markers, Clusters, or Heatmap
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = markersLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    if (isHeatmapMode) {
      // Multi-layered radial thermal glow for high-contrast density visualization
      filteredStations.forEach((st) => {
        L.circleMarker([st.latitude, st.longitude], {
          radius: 32,
          stroke: false,
          fillColor: "#facc15",
          fillOpacity: 0.16,
          interactive: false,
        }).addTo(layerGroup);
        L.circleMarker([st.latitude, st.longitude], {
          radius: 19,
          stroke: false,
          fillColor: "#F17B21",
          fillOpacity: 0.28,
          interactive: false,
        }).addTo(layerGroup);
        L.circleMarker([st.latitude, st.longitude], {
          radius: 9,
          stroke: false,
          fillColor: "#dc2626",
          fillOpacity: 0.55,
          interactive: false,
        }).addTo(layerGroup);
      });
      return;
    }

    const { clusters, singletons } = useClustering
      ? clusterStationsByZoom(filteredStations, currentZoom)
      : { clusters: [], singletons: filteredStations };

    // Render Executive Donut Clusters
    clusters.forEach((cluster) => {
      const total = cluster.stations.length;
      const cocoPct = (cluster.opBreakdown.COCO / total) * 100;
      const franPct = (cluster.opBreakdown.Franchise / total) * 100;
      const hasTyped = cluster.opBreakdown.COCO + cluster.opBreakdown.Franchise + cluster.opBreakdown.Partners > 0;
      const conic = hasTyped
        ? `conic-gradient(#50266F 0% ${cocoPct}%, #F17B21 ${cocoPct}% ${cocoPct + franPct}%, #0ea5e9 ${cocoPct + franPct}% 100%)`
        : `conic-gradient(#50266F 0% 50%, #F17B21 50% 100%)`;

      const size = total >= 50 ? 48 : total >= 15 ? 42 : 36;

      const icon = L.divIcon({
        className: "noor-cluster-icon",
        html: `
          <div style="width:${size}px;height:${size}px;border-radius:9999px;background:${conic};padding:3.5px;box-shadow:0 6px 16px rgba(80,38,111,0.38),0 0 0 2px rgba(255,255,255,0.9);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .15s ease;">
            <div style="width:100%;height:100%;border-radius:9999px;background:rgba(15,23,42,0.92);display:flex;align-items:center;justify-content:center;font-weight:900;font-size:${total >= 100 ? 11 : 12}px;color:#ffffff;letter-spacing:-0.3px;">
              ${total}
            </div>
          </div>
        `,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const marker = L.marker([cluster.latitude, cluster.longitude], { icon });
      marker.bindTooltip(
        `<div style="font-size:11px;font-weight:700;padding:2px 4px;">
          ${total} ${isAr ? "محطة" : "Stations"}<br/>
          <span style="color:#50266F;">COCO: ${cluster.opBreakdown.COCO}</span> ·
          <span style="color:#F17B21;">Franchise: ${cluster.opBreakdown.Franchise}</span> ·
          <span style="color:#0ea5e9;">Partners: ${cluster.opBreakdown.Partners}</span>
        </div>`,
        { direction: "top" }
      );
      marker.on("click", () => {
        map.flyTo([cluster.latitude, cluster.longitude], Math.min(currentZoom + 2, 13), {
          duration: 0.7,
        });
      });
      marker.addTo(layerGroup);
    });

    // Render Executive Teardrop GIS Pins (Icon = Operation Type, Color/Pulse = Status, Directional Notch = Heading)
    singletons.forEach((st) => {
      const statusColor = getStatusColor(st.operationStatus);
      const isPulse = st.operationStatus === "Under Construction";
      const opMeta = OPERATION_TYPES.find((o) => o.key === st.operationType);
      const svgInner =
        opMeta?.svgPath ??
        '<path d="M3 22h12"/><path d="M4 9h10"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/>';

      const headingArrow =
        st.heading !== null && st.heading !== undefined
          ? `<div style="position:absolute;top:-5px;left:50%;width:28px;height:28px;margin-left:-14px;transform:rotate(${st.heading}deg);pointer-events:none;display:flex;justify-content:center;align-items:flex-start;">
               <div style="width:0;height:0;margin-top:-6px;border-left:4px solid transparent;border-right:4px solid transparent;border-bottom:7px solid #ffffff;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.45));"></div>
             </div>`
          : "";

      const pulseRing = isPulse
        ? `<div style="position:absolute;top:1px;left:50%;margin-left:-14px;width:28px;height:28px;border-radius:9999px;background:${statusColor};animation:noorPulse 1.6s ease-out infinite;pointer-events:none;"></div>`
        : "";

      const icon = L.divIcon({
        className: "noor-pro-pin",
        html: `
          <div style="position:relative;width:32px;height:38px;cursor:pointer;filter:drop-shadow(0 4px 6px rgba(15,23,42,0.38));">
            ${pulseRing}
            ${headingArrow}
            <svg width="32" height="38" viewBox="0 0 32 38" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:relative;z-index:2;">
              <path d="M16 1C8.268 1 2 7.268 2 15C2 24.5 16 37 16 37C16 37 30 24.5 30 15C30 7.268 23.732 1 16 1Z" fill="${statusColor}" stroke="#FFFFFF" stroke-width="2.2"/>
              <circle cx="16" cy="14.5" r="8.5" fill="rgba(15,23,42,0.22)"/>
            </svg>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="position:absolute;top:8px;left:9.5px;z-index:3;">
              ${svgInner}
            </svg>
          </div>
        `,
        iconSize: [32, 38],
        iconAnchor: [16, 37],
      });

      const marker = L.marker([st.latitude, st.longitude], { icon });
      marker.bindTooltip(
        `<div style="font-size:11px;font-weight:700;">${st.name}</div>`,
        { direction: "top", offset: [0, -34] }
      );
      marker.on("click", () => {
        setSelectedStation(st);
      });
      marker.addTo(layerGroup);
    });
  }, [filteredStations, isHeatmapMode, useClustering, currentZoom, isAr]);

  const handleFocusOnStation = (station: NetworkStation) => {
    const map = mapRef.current;
    if (!map) return;

    if (!isStationFocusMode) {
      previousViewRef.current = {
        center: map.getCenter(),
        zoom: map.getZoom(),
        style: mapStyle,
      };
    }

    setMapStyle("satellite");
    setIsStationFocusMode(true);
    map.flyTo([station.latitude, station.longitude], 18.5, { duration: 1.5 });
  };

  const handleReturnToOverview = () => {
    const map = mapRef.current;
    const prev = previousViewRef.current;
    setIsStationFocusMode(false);

    if (prev) {
      setMapStyle(prev.style);
      map?.flyTo(prev.center, prev.zoom, { duration: 1.2 });
    } else {
      setMapStyle("light");
      map?.flyTo(SAUDI_CENTER, SAUDI_DEFAULT_ZOOM, { duration: 1.2 });
    }
  };

  const handleSelectSearchResult = (st: NetworkStation) => {
    setSearchQuery("");
    setSelectedStation(st);
    setIsStationFocusMode(false);
    mapRef.current?.flyTo([st.latitude, st.longitude], 14, { duration: 1.1 });
  };

  const handleDownloadTemplate = async () => {
    try {
      const XLSX = await import("xlsx");
      const templateRows = [
        {
          name: "محطة الرياض المركزية",
          latitude: 24.7136,
          longitude: 46.6753,
          heading: 90,
          operation_type: "COCO",
          status: "Operated",
          sector: "Central",
          region: "الرياض",
          sub_region: "العليا",
          fuel_types: "91,95,ديزل",
        },
        {
          name: "محطة جدة الساحلية",
          latitude: 21.5433,
          longitude: 39.1728,
          heading: 180,
          operation_type: "Franchise",
          status: "Under Construction",
          sector: "West",
          region: "جدة",
          sub_region: "أبحر",
          fuel_types: "91,95",
        },
        {
          name: "محطة الدمام الشرقية",
          latitude: 26.4207,
          longitude: 50.0888,
          heading: 45,
          operation_type: "Partners",
          status: "Under Licensing",
          sector: "East",
          region: "الدمام",
          sub_region: "الفيصلية",
          fuel_types: "91,95,ديزل",
        },
        {
          name: "محطة أبها الجنوبية",
          latitude: 18.2164,
          longitude: 42.5053,
          heading: 270,
          operation_type: "COCO",
          status: "Operated",
          sector: "South",
          region: "عسير",
          sub_region: "أبها",
          fuel_types: "91,95",
        },
        {
          name: "محطة تبوك الشمالية",
          latitude: 28.3835,
          longitude: 36.5662,
          heading: 0,
          operation_type: "Franchise",
          status: "Operated",
          sector: "North",
          region: "تبوك",
          sub_region: "تبوك",
          fuel_types: "91,95,ديزل",
        },
      ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(templateRows);
      XLSX.utils.book_append_sheet(wb, ws, "Network_Stations");
      XLSX.writeFile(wb, "network_map_template.xlsx");

      toast({
        title: isAr ? "تم تحميل القالب" : "Template Downloaded",
        description: isAr
          ? "تم تنزيل قالب Excel القياسي لخريطة الشبكة"
          : "Standard Network Map Excel template downloaded",
      });
    } catch (error) {
      console.error("Template download error:", error);
      toast({
        title: isAr ? "خطأ" : "Error",
        description: isAr ? "تعذر إنشاء قالب Excel" : "Failed to generate Excel template",
        variant: "destructive",
      });
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const XLSX = await import("xlsx");
      const wb = XLSX.read(buffer, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);

      let invalidRows = 0;
      const mapped: NetworkStation[] = [];

      rows.forEach((row, idx) => {
        const normalizedRow: Record<string, unknown> = {
          ...row,
          name: row.name ?? row.Name ?? row["اسم المحطة"] ?? row["الاسم"],
          latitude: row.latitude ?? row.Latitude ?? row.lat ?? row["خط العرض"],
          longitude: row.longitude ?? row.Longitude ?? row.lng ?? row.lon ?? row["خط الطول"],
          heading: row.heading ?? row.Heading ?? row["الاتجاه"] ?? row["زاوية الاتجاه"],
          operation_type:
            row.operation_type ?? row.OperationType ?? row["نوع التشغيل"] ?? row.type,
          status: row.status ?? row.Status ?? row["حالة التشغيل"] ?? row["الحالة"],
          sector: row.sector ?? row.Sector ?? row["القطاع"] ?? row["القطاع الجغرافي"],
          region: row.region ?? row.Region ?? row["المنطقة"],
          sub_region: row.sub_region ?? row.SubRegion ?? row["الموقع الفرعي"] ?? row["المدينة"],
          fuel_types: row.fuel_types ?? row.FuelTypes ?? row["أنواع الوقود"],
        };
        const st = mapRawRowToStation(normalizedRow, idx);
        if (st && isValidCoordinate(st.latitude, st.longitude)) {
          mapped.push(st);
        } else {
          invalidRows += 1;
        }
      });

      if (mapped.length === 0) {
        toast({
          title: isAr ? "لم يتم العثور على محطات صالحة" : "No valid stations found",
          description: isAr
            ? "تأكد من صحة إحداثيات latitude و longitude في الملف"
            : "Ensure valid latitude and longitude columns exist in the file",
          variant: "destructive",
        });
        return;
      }

      setExcelStations(mapped);
      setExcelFileName(file.name);
      setExcelInvalidCount(invalidRows);
      setDataSource("excel");
      clearAllFilters();

      toast({
        title: isAr ? "تم تفعيل وضع المعاينة (Excel)" : "Excel Simulation Active",
        description: isAr
          ? `تم تحميل ${mapped.length} محطة صالحة${invalidRows > 0 ? ` (تم استبعاد ${invalidRows} صف بإحداثيات غير صالحة)` : ""}`
          : `Loaded ${mapped.length} valid stations${invalidRows > 0 ? ` (${invalidRows} invalid rows skipped)` : ""}`,
      });
    } catch (error) {
      console.error("Excel parse error:", error);
      toast({
        title: isAr ? "خطأ في قراءة الملف" : "Excel Read Error",
        description: isAr ? "تعذر قراءة ملف Excel المحدد" : "Failed to parse the selected Excel file",
        variant: "destructive",
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSaveExcelToDatabase = async () => {
    const validToSave = excelStations.filter((s) => isValidCoordinate(s.latitude, s.longitude));
    if (validToSave.length === 0) return;

    setIsSavingExcel(true);
    try {
      const payload = validToSave.map((s) => ({
        name: s.name,
        latitude: s.latitude,
        longitude: s.longitude,
        heading: s.heading ?? null,
        region: s.region || s.sector || "غير محدد",
        sub_region: s.sub_region || null,
        fuel_types: s.fuel_types || null,
        status: s.operationStatus || s.rawStatus || "Operated",
        additional_info: JSON.stringify({
          operation_type: s.operationType,
          operation_status: s.operationStatus,
          sector: s.sector,
        }),
      }));

      const { error } = await supabase.from("stations").insert(payload);
      if (error) throw error;

      clearStationsCache();
      await fetchLiveStations();
      setDataSource("live");
      setExcelStations([]);
      setExcelFileName("");
      setExcelInvalidCount(0);
      onStationsSaved?.();

      toast({
        title: isAr ? "تم الحفظ في قاعدة البيانات" : "Saved to Database",
        description: isAr
          ? `تم فحص وحفظ ${payload.length} محطة بنجاح في قاعدة البيانات`
          : `Validated and saved ${payload.length} stations to Supabase`,
      });
    } catch (error) {
      console.error("Error saving Excel stations:", error);
      toast({
        title: isAr ? "فشل الحفظ" : "Save Failed",
        description: isAr
          ? "حدث خطأ أثناء حفظ المحطات في قاعدة البيانات"
          : "An error occurred while saving stations to database",
        variant: "destructive",
      });
    } finally {
      setIsSavingExcel(false);
    }
  };

  return (
    <div
      className={cn(
        "relative rounded-2xl border border-purple-100/80 shadow-xl transition-all duration-300",
        isFullscreen
          ? "fixed inset-0 z-50 rounded-none bg-slate-50/95 backdrop-blur-xl p-4 sm:p-6 overflow-y-auto"
          : "bg-white/80 backdrop-blur-md p-4 sm:p-6",
        "space-y-4"
      )}
    >
      {/* Top Executive Command Header */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 border-b border-slate-200/70 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#50266F] to-[#F17B21] text-white flex items-center justify-center shadow-md shrink-0">
            <Globe className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                {isAr ? "مركز قيادة خريطة الشبكة" : "Network GIS Command Center"}
              </h2>
              <Badge
                variant="secondary"
                className={cn(
                  "text-xs font-bold",
                  dataSource === "live"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-800"
                )}
              >
                {dataSource === "live" ? (
                  <span className="flex items-center gap-1">
                    <Database className="h-3 w-3" />
                    {isAr ? "البيانات المباشرة (Live DB)" : "Live DB"}
                  </span>
                ) : (
                  <span className="flex items-center gap-1">
                    <FileSpreadsheet className="h-3 w-3" />
                    {isAr ? `معاينة Excel: ${excelFileName}` : `Excel: ${excelFileName}`}
                    {excelInvalidCount > 0 && ` (-${excelInvalidCount})`}
                  </span>
                )}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? "لوحة GIS تنفيذية بالترميز المزدوج والتحليل المكاني للقطاعات الخمسة"
                : "Executive GIS dashboard with dual-layer markers & 5-sector spatial analytics"}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleExcelUpload}
            className="hidden"
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowStatusCards((p) => !p)}
            className="rounded-xl border-slate-200 bg-white/80 font-semibold text-xs h-9 gap-1.5"
          >
            {showStatusCards ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {isAr ? (showStatusCards ? "إخفاء الحالات" : "إظهار الحالات") : "Status Cards"}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            className="rounded-xl border-slate-200 bg-white/80 font-semibold text-xs h-9 gap-1.5"
          >
            <Download className="h-4 w-4 text-slate-600" />
            {isAr ? "قالب Excel" : "Template"}
          </Button>

          {!isReadOnly && (
            <Button
              type="button"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl bg-gradient-to-r from-[#50266F] to-[#F17B21] text-white hover:opacity-95 font-bold text-xs h-9 gap-1.5 shadow-sm"
            >
              <Upload className="h-4 w-4" />
              {isAr ? "استيراد Excel" : "Import Excel"}
            </Button>
          )}

          {dataSource === "excel" && !isReadOnly && (
            <>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveExcelToDatabase}
                disabled={isSavingExcel}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 gap-1.5"
              >
                {isSavingExcel ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {isAr ? "حفظ في القاعدة" : "Save to DB"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setDataSource("live");
                  clearAllFilters();
                }}
                className="rounded-xl border-purple-200 text-[#50266F] font-bold text-xs h-9 gap-1.5"
              >
                <Database className="h-4 w-4" />
                {isAr ? "البيانات المباشرة" : "Live DB"}
              </Button>
            </>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => exportExecutiveExcelReport(filteredStations, isAr)}
            className="rounded-xl border-emerald-200 bg-emerald-50/60 text-emerald-700 hover:bg-emerald-100 font-bold text-xs h-9 gap-1.5"
          >
            <FileSpreadsheet className="h-4 w-4" />
            {isAr ? "تصدير Excel" : "Export Excel"}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => exportExecutivePdfReport(filteredStations, isAr)}
            className="rounded-xl border-purple-200 bg-purple-50/60 text-[#50266F] hover:bg-purple-100 font-bold text-xs h-9 gap-1.5"
          >
            <FileText className="h-4 w-4" />
            {isAr ? "تقرير PDF" : "PDF Report"}
          </Button>

          {dataSource === "live" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchLiveStations}
              disabled={isLoading}
              className="rounded-xl border-slate-200 bg-white/80 font-semibold text-xs h-9 gap-1.5"
            >
              <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsFullscreen((p) => !p)}
            title={isAr ? "وضع ملء الشاشة" : "Full-Screen Command Mode"}
            className="rounded-xl border-slate-200 bg-white/80 font-semibold text-xs h-9 px-2.5"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4 text-[#50266F]" /> : <Maximize2 className="h-4 w-4 text-[#50266F]" />}
          </Button>
        </div>
      </div>

      {/* Active Filter Banner */}
      {hasActiveFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-purple-50/90 backdrop-blur-xs border border-purple-200 rounded-xl px-4 py-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-[#50266F]">
              {isAr ? "التصفية النشطة:" : "Active Filters:"}
            </span>
            {selectedOpType && <Badge className="bg-[#50266F] text-white">{selectedOpType}</Badge>}
            {selectedStatus && <Badge className="bg-emerald-600 text-white">{selectedStatus}</Badge>}
            {selectedSector && <Badge className="bg-indigo-600 text-white">{selectedSector}</Badge>}
            <span className="text-slate-500 font-semibold">
              ({filteredStations.length} {isAr ? "محطة معروضة على الخريطة" : "pins shown"})
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearAllFilters}
            className="h-7 px-2.5 text-xs font-bold text-[#50266F] hover:bg-purple-100 gap-1"
          >
            <FilterX className="h-3.5 w-3.5" />
            {isAr ? "إلغاء التصفية" : "Clear"}
          </Button>
        </div>
      )}

      {/* Main Executive Grid: Left (Operations) | Center (GIS Command Map) | Right (Statuses) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch" dir="ltr">
        {/* Left Column: Total Network + Mini Bar Chart + COCO, Franchise, Partners */}
        <div className="lg:col-span-3 flex flex-col gap-3">
          {/* Total Network Card with Mini Bar Chart */}
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-left rounded-2xl p-4 bg-gradient-to-br from-[#50266F] to-[#F17B21] text-white shadow-lg hover:opacity-95 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider opacity-90">
                Total Network
              </span>
              <Sparkles className="h-4 w-4 opacity-90" />
            </div>
            <div className="mt-2 flex items-end justify-between gap-3">
              <div>
                <div className="text-3xl font-black leading-none">{totalCount}</div>
                <div className="text-[11px] font-semibold opacity-85 mt-1">
                  {isAr ? "إجمالي المحطات" : "Total Stations"}
                </div>
              </div>
              <div className="w-28 h-12">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={miniChartData}>
                    <RechartsTooltip
                      cursor={{ fill: "rgba(255,255,255,0.15)" }}
                      contentStyle={{
                        background: "#0f172a",
                        border: "none",
                        borderRadius: "8px",
                        fontSize: "11px",
                        color: "#fff",
                        padding: "4px 8px",
                      }}
                    />
                    <Bar dataKey="value" radius={[3, 3, 0, 0]}>
                      {miniChartData.map((entry) => (
                        <Cell key={entry.name} fill="rgba(255,255,255,0.88)" />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </button>

          {/* Operation Type Cards with Progress Bar */}
          {OPERATION_TYPES.map((op) => {
            const Icon = op.icon;
            const count = opTypeCounts[op.key];
            const pct = totalCount ? (count / totalCount) * 100 : 0;
            const isSelected = selectedOpType === op.key;
            return (
              <button
                key={op.key}
                type="button"
                onClick={() => setSelectedOpType((prev) => (prev === op.key ? null : op.key))}
                className={cn(
                  "text-left rounded-2xl p-4 border backdrop-blur-md transition-all duration-200 cursor-pointer flex-1 flex flex-col justify-between shadow-xs",
                  isSelected ? op.activeClass : `${op.bgClass} ${op.borderClass}`
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-slate-800">{op.labelEn}</div>
                    {isAr && <div className="text-[11px] font-semibold text-slate-500">{op.labelAr}</div>}
                  </div>
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0 shadow-xs"
                    style={{ backgroundColor: op.color }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-2.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-black text-slate-900">{count}</span>
                    <span className="text-xs font-bold text-slate-600">{pct.toFixed(1)}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden mt-1.5">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, pct)}%`, backgroundColor: op.barColor }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Center: GIS Command Map with Floating Intelligence Toolbar & Slide-over Drawer */}
        <div
          className={cn(
            "relative flex flex-col rounded-2xl border border-slate-200/80 overflow-hidden bg-slate-100 shadow-lg",
            isFullscreen ? "min-h-[560px]" : "min-h-[460px]",
            showStatusCards ? "lg:col-span-6" : "lg:col-span-9"
          )}
        >
          {/* Floating GIS Intelligence Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white/90 backdrop-blur-md border-b border-slate-200/70 z-[400]">
            {/* Command Search */}
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isAr ? "بحث بالاسم، المدينة، الوقود..." : "Search name, city, fuel..."}
                className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-slate-200 bg-slate-50/80 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#50266F]/30"
              />
              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-9 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-[600]">
                  {searchResults.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleSelectSearchResult(st)}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-purple-50 flex items-center justify-between border-b border-slate-100 last:border-none"
                    >
                      <span className="font-bold text-slate-800 truncate">{st.name}</span>
                      <span className="text-[10px] text-slate-500 shrink-0 ml-2">
                        {st.region || st.sector || ""}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Map Layers & Spatial Tools */}
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Map Style Switcher */}
              <div className="flex items-center bg-slate-100 p-0.5 rounded-lg">
                {(Object.keys(MAP_TILE_LAYERS) as MapStyleKey[]).map((styleKey) => (
                  <button
                    key={styleKey}
                    type="button"
                    onClick={() => setMapStyle(styleKey)}
                    className={cn(
                      "px-2 py-1 rounded-md text-[11px] font-bold transition-all",
                      mapStyle === styleKey
                        ? "bg-white text-[#50266F] shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    {isAr ? MAP_TILE_LAYERS[styleKey].labelAr : MAP_TILE_LAYERS[styleKey].labelEn}
                  </button>
                ))}
              </div>

              {/* Heatmap Mode */}
              <button
                type="button"
                onClick={() => setIsHeatmapMode((p) => !p)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-all",
                  isHeatmapMode
                    ? "bg-orange-500 text-white border-orange-500 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                )}
              >
                <Flame className="h-3.5 w-3.5" />
                {isAr ? "حرارية" : "Heatmap"}
              </button>

              {/* Coverage Radius (Off / 5km / 15km / 30km) */}
              <button
                type="button"
                onClick={() =>
                  setCoverageRadiusKm((prev) =>
                    prev === 0 ? 5 : prev === 5 ? 15 : prev === 15 ? 30 : 0
                  )
                }
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-all",
                  coverageRadiusKm > 0
                    ? "bg-[#50266F] text-white border-[#50266F] shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                )}
              >
                <Radar className="h-3.5 w-3.5" />
                {coverageRadiusKm === 0
                  ? isAr
                    ? "التغطية"
                    : "Radius"
                  : `${coverageRadiusKm} km`}
              </button>

              {/* Clustering Toggle */}
              <button
                type="button"
                onClick={() => setUseClustering((p) => !p)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all",
                  useClustering
                    ? "bg-purple-100 text-[#50266F] border-purple-200"
                    : "bg-white text-slate-600 border-slate-200"
                )}
              >
                {isAr ? "تجميع" : "Cluster"}
              </button>
            </div>
          </div>

          {/* Map Canvas */}
          <div
            className={cn(
              "relative w-full",
              isFullscreen ? "h-[calc(100vh-300px)] min-h-[460px]" : "h-[430px] lg:h-[490px]"
            )}
          >
            <style>{`
              @keyframes noorPulse {
                0% { transform: scale(0.95); opacity: 0.65; }
                75%, 100% { transform: scale(1.7); opacity: 0; }
              }
            `}</style>
            {isLoading && dataSource === "live" && (
              <div className="absolute inset-0 z-[500] bg-white/70 backdrop-blur-xs flex items-center justify-center">
                <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl shadow-md border border-purple-100 text-sm font-bold text-[#50266F]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isAr ? "جاري تحميل المحطات..." : "Loading stations..."}
                </div>
              </div>
            )}

            <div ref={mapContainerRef} className="w-full h-full" />

            {/* Floating Return to Overview Button when in Ultra-Zoom Focus Mode */}
            {isStationFocusMode && (
              <div className="absolute top-3 right-3 z-[560] flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleReturnToOverview}
                  className="rounded-xl bg-white/95 hover:bg-white text-[#50266F] border border-purple-200 shadow-xl font-bold text-xs h-9 px-3.5 gap-1.5"
                >
                  <Globe className="h-4 w-4 text-[#F17B21]" />
                  {isAr ? "العودة للعرض العام" : "Return to Overview"}
                </Button>
              </div>
            )}

            {/* Compact Bottom Bar when in Ultra-Zoom Focus Mode */}
            {selectedStation && isStationFocusMode && (
              <div
                dir={isAr ? "rtl" : "ltr"}
                className="absolute bottom-3 left-3 right-3 z-[550] bg-white/90 backdrop-blur-md rounded-2xl border border-purple-200/80 shadow-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Badge className="bg-gradient-to-r from-[#50266F] to-[#F17B21] text-white text-[10px]">
                    {selectedStation.sector ?? (isAr ? "غير محدد" : "N/A")}
                  </Badge>
                  <span className="font-extrabold text-sm text-slate-900 truncate">
                    {selectedStation.name}
                  </span>
                  <span className="text-xs text-slate-500 hidden sm:inline">
                    ({selectedStation.operationType ?? (isAr ? "غير محدد" : "N/A")})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setIsStationFocusMode(false)}
                    className="h-7 text-xs font-bold rounded-lg border-purple-200 text-[#50266F]"
                  >
                    {isAr ? "عرض البطاقة" : "Show Card"}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsStationFocusMode(false);
                      setSelectedStation(null);
                    }}
                    className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Slide-over Station Detail Drawer */}
            {selectedStation && !isStationFocusMode && (
              <div
                dir={isAr ? "rtl" : "ltr"}
                className="absolute top-3 bottom-3 right-3 w-72 sm:w-80 z-[550] bg-white/95 backdrop-blur-lg rounded-2xl border border-purple-200/80 shadow-2xl p-4 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right-5 duration-200"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <Badge className="bg-gradient-to-r from-[#50266F] to-[#F17B21] text-white text-[10px] mb-1.5">
                        {selectedStation.sector ?? (isAr ? "غير محدد" : "Unassigned")}
                      </Badge>
                      <h4 className="text-base font-extrabold text-slate-900 leading-snug">
                        {selectedStation.name}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedStation(null)}
                      className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between bg-slate-50 rounded-xl p-2.5">
                      <span className="text-slate-500 font-semibold">
                        {isAr ? "المدينة / المنطقة" : "City / Region"}
                      </span>
                      <span className="font-bold text-slate-800">
                        {[selectedStation.sub_region, selectedStation.region].filter(Boolean).join(" — ") || (isAr ? "غير محدد" : "N/A")}
                      </span>
                    </div>

                    <div className="flex items-center justify-between bg-slate-50 rounded-xl p-2.5">
                      <span className="text-slate-500 font-semibold">
                        {isAr ? "نوع التشغيل" : "Operation Type"}
                      </span>
                      <Badge variant="outline" className="font-bold border-purple-200 text-[#50266F]">
                        {selectedStation.operationType ?? (isAr ? "غير محدد" : "N/A")}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between bg-slate-50 rounded-xl p-2.5">
                      <span className="text-slate-500 font-semibold">
                        {isAr ? "حالة التشغيل" : "Status"}
                      </span>
                      <span
                        className="font-bold px-2 py-0.5 rounded-full text-white text-[11px]"
                        style={{ backgroundColor: getStatusColor(selectedStation.operationStatus) }}
                      >
                        {selectedStation.operationStatus ?? selectedStation.rawStatus ?? (isAr ? "غير محدد" : "N/A")}
                      </span>
                    </div>

                    <div className="flex items-center justify-between bg-slate-50 rounded-xl p-2.5">
                      <span className="text-slate-500 font-semibold flex items-center gap-1">
                        <Navigation className="h-3.5 w-3.5 text-[#50266F]" />
                        {isAr ? "اتجاه السير" : "Heading"}
                      </span>
                      <span className="font-bold text-slate-800">
                        {getHeadingCardinalLabel(selectedStation.heading, isAr)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between bg-slate-50 rounded-xl p-2.5">
                      <span className="text-slate-500 font-semibold flex items-center gap-1">
                        <Fuel className="h-3.5 w-3.5 text-[#F17B21]" />
                        {isAr ? "أنواع الوقود" : "Fuel Types"}
                      </span>
                      <span className="font-bold text-slate-800">
                        {selectedStation.fuel_types || (isAr ? "غير محدد" : "N/A")}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-400 text-center pt-1 font-mono">
                      {selectedStation.latitude.toFixed(5)}, {selectedStation.longitude.toFixed(5)}
                    </div>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleFocusOnStation(selectedStation)}
                  className="w-full mt-3 rounded-xl bg-gradient-to-r from-[#50266F] to-[#F17B21] text-white font-bold text-xs"
                >
                  <MapPin className="h-3.5 w-3.5 mr-1.5" />
                  {isAr ? "تقريب الكاميرا على المحطة" : "Focus on Station"}
                </Button>
              </div>
            )}
          </div>

          {/* Dual-Layer Legend Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-white/90 border-t border-slate-200/70 text-[11px] font-semibold text-slate-600">
            <div className="flex flex-wrap items-center gap-3">
              {OPERATION_STATUSES.map((st) => (
                <div key={st.key} className="flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{ backgroundColor: st.color }}
                  />
                  <span>{isAr ? `${st.labelEn} (${st.labelAr})` : st.labelEn}</span>
                </div>
              ))}
            </div>
            <div className="text-slate-500 font-bold">
              {filteredStations.length} {isAr ? "محطة معروضة" : "visible pins"}
            </div>
          </div>
        </div>

        {/* Right Column: Operation Statuses (Toggleable) */}
        {showStatusCards && (
          <div className="lg:col-span-3 flex flex-col gap-3">
            {OPERATION_STATUSES.map((st) => {
              const Icon = st.icon;
              const count = statusCounts[st.key];
              const isSelected = selectedStatus === st.key;
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setSelectedStatus((prev) => (prev === st.key ? null : st.key))}
                  className={cn(
                    "text-left rounded-2xl p-4 border backdrop-blur-md transition-all duration-200 cursor-pointer flex-1 flex flex-col justify-between shadow-xs",
                    isSelected ? st.activeClass : `${st.bgClass} ${st.borderClass}`
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-slate-800">{st.labelEn}</div>
                      {isAr && <div className="text-[11px] font-semibold text-slate-500">{st.labelAr}</div>}
                    </div>
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: st.color }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-2xl font-black text-slate-900">{count}</span>
                    <span className="text-sm font-bold text-slate-600">
                      {formatPercent(count, totalCount)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Section: 5 Interactive Geographic Sectors */}
      <div className="space-y-2.5 pt-2 border-t border-slate-200/70" dir="ltr">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-[#50266F]" />
            <h3 className="text-base font-extrabold text-slate-800">
              Geographic Data {isAr ? "— القطاعات الخمسة للمملكة" : ""}
            </h3>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            {isAr ? "انقر على أي قطاع للتقريب وتصفية الخريطة" : "Click any sector to zoom & filter"}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {GEOGRAPHIC_SECTORS.map((sec) => {
            const count = sectorCounts[sec.key];
            const opBreak = sectorOpBreakdown[sec.key];
            const isSelected = selectedSector === sec.key;
            return (
              <button
                key={sec.key}
                type="button"
                onClick={() => setSelectedSector((prev) => (prev === sec.key ? null : sec.key))}
                className={cn(
                  "text-left rounded-2xl p-4 border backdrop-blur-md transition-all duration-200 cursor-pointer shadow-xs",
                  isSelected ? sec.activeClass : sec.accentClass
                )}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-extrabold text-slate-800">{sec.labelEn}</div>
                    {isAr && <div className="text-xs font-semibold text-slate-500">{sec.labelAr}</div>}
                  </div>
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: sec.fillColor }}
                  />
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="text-2xl font-black text-slate-900">{count}</span>
                  <span className="text-sm font-bold text-slate-600">
                    {formatPercent(count, totalCount)}
                  </span>
                </div>
                <div className="mt-2.5 pt-2 border-t border-slate-200/70 grid grid-cols-3 gap-1 text-[10px] font-semibold">
                  <div className="rounded-md bg-purple-50/90 text-[#50266F] px-1.5 py-1 text-center">
                    <div className="truncate">{isAr ? "ذاتي" : "COCO"}</div>
                    <div className="font-extrabold text-xs">{opBreak.COCO}</div>
                  </div>
                  <div className="rounded-md bg-orange-50/90 text-[#c2590a] px-1.5 py-1 text-center">
                    <div className="truncate">{isAr ? "فرانشيز" : "Franchise"}</div>
                    <div className="font-extrabold text-xs">{opBreak.Franchise}</div>
                  </div>
                  <div className="rounded-md bg-sky-50/90 text-sky-700 px-1.5 py-1 text-center">
                    <div className="truncate">{isAr ? "عقود" : "Partners"}</div>
                    <div className="font-extrabold text-xs">{opBreak.Partners}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default NetworkMapDashboard;
