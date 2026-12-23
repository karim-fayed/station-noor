import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import union from "@turf/union";
import { featureCollection, point } from "@turf/helpers";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import saudiRegionsRaw from "@/data/saudiRegions.json";

export type GeographicSector = "North" | "Central" | "West" | "East" | "South";

export interface SectorMeta {
  key: GeographicSector;
  labelEn: string;
  labelAr: string;
  fillColor: string;
  strokeColor: string;
  accentClass: string;
  activeClass: string;
  regionsAr: string[];
}

export const GEOGRAPHIC_SECTORS: SectorMeta[] = [
  {
    key: "North",
    labelEn: "North",
    labelAr: "الشمالية",
    fillColor: "#3b82f6",
    strokeColor: "#1d4ed8",
    accentClass: "border-blue-200 bg-blue-50/60 hover:bg-blue-50",
    activeClass: "ring-2 ring-blue-600 bg-blue-100/80 border-blue-500 shadow-md",
    regionsAr: ["تبوك", "حائل", "الجوف", "الحدود الشمالية"],
  },
  {
    key: "Central",
    labelEn: "Central",
    labelAr: "الوسطى",
    fillColor: "#6366f1",
    strokeColor: "#4338ca",
    accentClass: "border-indigo-200 bg-indigo-50/60 hover:bg-indigo-50",
    activeClass: "ring-2 ring-indigo-600 bg-indigo-100/80 border-indigo-500 shadow-md",
    regionsAr: ["الرياض", "القصيم"],
  },
  {
    key: "West",
    labelEn: "West",
    labelAr: "الغربية",
    fillColor: "#8b5cf6",
    strokeColor: "#6d28d9",
    accentClass: "border-violet-200 bg-violet-50/60 hover:bg-violet-50",
    activeClass: "ring-2 ring-violet-600 bg-violet-100/80 border-violet-500 shadow-md",
    regionsAr: ["مكة المكرمة", "المدينة المنورة"],
  },
  {
    key: "East",
    labelEn: "East",
    labelAr: "الشرقية",
    fillColor: "#06b6d4",
    strokeColor: "#0e7490",
    accentClass: "border-cyan-200 bg-cyan-50/60 hover:bg-cyan-50",
    activeClass: "ring-2 ring-cyan-600 bg-cyan-100/80 border-cyan-500 shadow-md",
    regionsAr: ["المنطقة الشرقية"],
  },
  {
    key: "South",
    labelEn: "South",
    labelAr: "الجنوبية",
    fillColor: "#14b8a6",
    strokeColor: "#0f766e",
    accentClass: "border-teal-200 bg-teal-50/60 hover:bg-teal-50",
    activeClass: "ring-2 ring-teal-600 bg-teal-100/80 border-teal-500 shadow-md",
    regionsAr: ["عسير", "نجران", "جازان", "الباحة"],
  },
];

// Mapping of Saudi Arabia's 13 administrative regions (geoBoundaries shapeISO) to the 5 Sectors
const ISO_TO_SECTOR: Record<string, GeographicSector> = {
  "SA-01": "Central", // Riyadh Region
  "SA-05": "Central", // Al-Qassim Region
  "SA-02": "West",    // Makkah Region
  "SA-03": "West",    // Al Madinah Region
  "SA-04": "East",    // Eastern Region
  "SA-14": "South",   // 'Asir Region
  "SA-10": "South",   // Najran Region
  "SA-09": "South",   // Jazan Region
  "SA-11": "South",   // Al Bahah Region
  "SA-07": "North",   // Tabuk Region
  "SA-06": "North",   // Hayel Region
  "SA-12": "North",   // Al Jawf Region
  "SA-08": "North",   // Northern Borders Region
};

const NAME_TO_SECTOR: Record<string, GeographicSector> = {
  "riyadh region": "Central",
  "al-qassim region": "Central",
  "makkah region": "West",
  "al madinah region": "West",
  "eastern region": "East",
  "'asir region": "South",
  "najran region": "South",
  "jazan region": "South",
  "al bahah region": "South",
  "tabuk region": "North",
  "hayel region": "North",
  "al jawf region": "North",
  "northern borders region": "North",
};

type PolyFeature = Feature<Polygon | MultiPolygon, { sector: GeographicSector }>;

let cachedSectorPolygons: Record<GeographicSector, PolyFeature> | null = null;

/**
 * Merges the 13 administrative region polygons into 5 unified sector polygons using @turf/union.
 */
export function getMergedSectorPolygons(): Record<GeographicSector, PolyFeature> {
  if (cachedSectorPolygons) return cachedSectorPolygons;

  const rawFc = saudiRegionsRaw as unknown as FeatureCollection<Polygon | MultiPolygon>;
  const grouped: Record<GeographicSector, Feature<Polygon | MultiPolygon>[]> = {
    North: [],
    Central: [],
    West: [],
    East: [],
    South: [],
  };

  for (const feat of rawFc.features) {
    const props = (feat.properties || {}) as { shapeISO?: string; shapeName?: string };
    const iso = props.shapeISO?.trim();
    const nameKey = props.shapeName?.trim().toLowerCase();
    const sector = (iso && ISO_TO_SECTOR[iso]) || (nameKey && NAME_TO_SECTOR[nameKey]);
    if (sector && feat.geometry) {
      grouped[sector].push(feat);
    }
  }

  const result = {} as Record<GeographicSector, PolyFeature>;

  (Object.keys(grouped) as GeographicSector[]).forEach((sector) => {
    const features = grouped[sector];
    if (features.length === 1) {
      result[sector] = {
        type: "Feature",
        geometry: features[0].geometry,
        properties: { sector },
      };
    } else if (features.length > 1) {
      const merged = union(featureCollection(features), { properties: { sector } });
      if (merged) {
        result[sector] = {
          type: "Feature",
          geometry: merged.geometry,
          properties: { sector },
        };
      }
    }
  });

  cachedSectorPolygons = result;
  return result;
}

/**
 * Spatial Point-in-Polygon check using @turf/boolean-point-in-polygon.
 * Note: GeoJSON uses [longitude, latitude].
 */
export function detectSectorByPointInPolygon(lat: number, lng: number): GeographicSector | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const pt = point([lng, lat]);
  const polygons = getMergedSectorPolygons();

  for (const sector of Object.keys(polygons) as GeographicSector[]) {
    const poly = polygons[sector];
    if (poly && booleanPointInPolygon(pt, poly)) {
      return sector;
    }
  }
  return null;
}

const SECTOR_KEYWORDS: Record<GeographicSector, string[]> = {
  Central: [
    "central",
    "الوسطى",
    "وسطى",
    "الرياض",
    "riyadh",
    "الخرج",
    "al kharj",
    "الدوادمي",
    "al duwadimi",
    "المجمع",
    "المجمعة",
    "al majmaah",
    "حوطة بني تميم",
    "hawtah bani tamim",
    "وادي الدواسر",
    "wadi dawaser",
    "القصيم",
    "al qassim",
    "qassim",
  ],
  West: [
    "west",
    "الغربية",
    "غربية",
    "مكة المكرمة",
    "مكة",
    "makkah",
    "جدة",
    "jeddah",
    "الطائف",
    "taif",
    "رابغ",
    "rabigh",
    "الليث",
    "al lith",
    "القنفذة",
    "al qunfudhah",
    "تربة",
    "turbah",
    "الخرمة",
    "al khurma",
    "رنية",
    "ranyah",
    "المدينة المنورة",
    "المدينة",
    "madinah",
  ],
  East: [
    "east",
    "الشرقية",
    "شرقية",
    "المنطقة الشرقية",
    "الدمام",
    "dammam",
    "الخبر",
    "al khobar",
    "khobar",
    "الظهران",
    "dhahran",
    "الجبيل",
    "jubail",
    "الاحساء",
    "الأحساء",
    "al ahsa",
    "الهفوف",
    "al hofuf",
    "بقيق",
    "buqayq",
    "حفر الباطن",
    "hafar al-batin",
    "hafar al batin",
  ],
  South: [
    "south",
    "الجنوبية",
    "الجنوب",
    "جنوب",
    "عسير",
    "asir",
    "نجران",
    "najran",
    "الوديعة",
    "شرورة",
    "al-wadiah",
    "sharurah",
    "يدمة",
    "yadamah",
    "خميس مشيط",
    "khamis mushait",
    "تثليث",
    "tathlith",
    "جازان",
    "جيزان",
    "jazan",
    "الدرب",
    "al-darb",
    "الباحة",
    "al baha",
    "أبها",
    "ابها",
  ],
  North: [
    "north",
    "الشمالية",
    "الشمال",
    "شمال",
    "تبوك",
    "tabuk",
    "حائل",
    "hail",
    "الجوف",
    "سكاكا",
    "sakaka",
    "دومة الجندل",
    "dumat al-jandal",
    "القريات",
    "al qurayyat",
    "الحدود الشمالية",
    "عرعر",
    "arar",
    "رفحاء",
    "rafha",
  ],
};

/**
 * Fallback sector detection using exact city/region name matching (Arabic & English).
 */
export function detectSectorByCityOrRegion(
  rawSector: unknown,
  region: unknown,
  subRegion: unknown,
  info: Record<string, unknown>
): GeographicSector | null {
  const combined = [
    rawSector,
    info.sector,
    info.geographic_sector,
    region,
    subRegion,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (!combined) return null;

  for (const sector of Object.keys(SECTOR_KEYWORDS) as GeographicSector[]) {
    if (SECTOR_KEYWORDS[sector].some((kw) => combined.includes(kw))) {
      return sector;
    }
  }
  return null;
}

/**
 * Determines station's GeographicSector:
 * 1. Primary: Spatial Point-in-Polygon check using @turf/boolean-point-in-polygon.
 * 2. Fallback: City / Administrative Region name lookup.
 */
export function resolveStationSector(
  lat: number,
  lng: number,
  rawSector: unknown,
  region: unknown,
  subRegion: unknown,
  info: Record<string, unknown>
): GeographicSector | null {
  return (
    detectSectorByPointInPolygon(lat, lng) ??
    detectSectorByCityOrRegion(rawSector, region, subRegion, info)
  );
}
