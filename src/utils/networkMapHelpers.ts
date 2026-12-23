import { GeographicSector, GEOGRAPHIC_SECTORS, resolveStationSector } from "@/utils/saudiSectorsGIS";
import {
  OperationStatus,
  OperationType,
  normalizeOperationStatus,
  normalizeOperationType,
  parseStationAdditionalInfo,
} from "@/constants/stationConstants";

export type { OperationType, OperationStatus };
export type MapStyleKey = "light" | "dark" | "satellite";

export interface NetworkStation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  heading?: number | null;
  region?: string;
  sub_region?: string;
  fuel_types?: string;
  additional_info?: string;
  operationType: OperationType | null;
  operationStatus: OperationStatus | null;
  sector: GeographicSector | null;
  rawStatus?: string | null;
}

export interface StationCluster {
  id: string;
  latitude: number;
  longitude: number;
  stations: NetworkStation[];
  opBreakdown: Record<OperationType, number>;
  statusBreakdown: Record<OperationStatus, number>;
}

export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat !== 0 &&
    lng !== 0 &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function extractCoordinates(row: Record<string, unknown>): { lat: number; lng: number } | null {
  const latNum = Number(row.latitude ?? row.lat);
  const lngNum = Number(row.longitude ?? row.lng ?? row.lon);
  if (isValidCoordinate(latNum, lngNum)) {
    return { lat: latNum, lng: lngNum };
  }

  const geom = row.geom;
  if (geom && typeof geom === "object") {
    const coords = (geom as { coordinates?: unknown }).coordinates;
    if (Array.isArray(coords) && coords.length >= 2) {
      const gLng = Number(coords[0]);
      const gLat = Number(coords[1]);
      if (isValidCoordinate(gLat, gLng)) {
        return { lat: gLat, lng: gLng };
      }
    }
  } else if (typeof geom === "string") {
    const match = geom.match(/POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/i);
    if (match) {
      const gLng = Number(match[1]);
      const gLat = Number(match[2]);
      if (isValidCoordinate(gLat, gLng)) {
        return { lat: gLat, lng: gLng };
      }
    }
  }

  return null;
}

export function mapRawRowToStation(row: Record<string, unknown>, index: number): NetworkStation | null {
  const coords = extractCoordinates(row);
  if (!coords) return null;

  const info = parseStationAdditionalInfo(row.additional_info);
  const name = String(row.name ?? row["اسم المحطة"] ?? row["الاسم"] ?? `Station ${index + 1}`).trim();
  const region = row.region ? String(row.region) : undefined;
  const subRegion = row.sub_region ? String(row.sub_region) : undefined;
  const rawHeading = row.heading ?? row["الاتجاه"] ?? info.heading;
  const parsedHeading = rawHeading !== undefined && rawHeading !== null && rawHeading !== "" ? Number(rawHeading) : null;

  return {
    id: String(row.id ?? `sim-${index}-${Date.now()}`),
    name,
    latitude: coords.lat,
    longitude: coords.lng,
    heading: parsedHeading !== null && Number.isFinite(parsedHeading) ? ((parsedHeading % 360) + 360) % 360 : null,
    region,
    sub_region: subRegion,
    fuel_types: row.fuel_types ? String(row.fuel_types) : undefined,
    additional_info: typeof row.additional_info === "string" ? row.additional_info : JSON.stringify(info),
    operationType: normalizeOperationType(
      row.operation_type ?? row.operationType ?? row.ownership_type ?? row["نوع التشغيل"],
      info
    ),
    operationStatus: normalizeOperationStatus(
      row.status ?? row.operation_status ?? row["حالة التشغيل"] ?? row["الحالة"],
      info
    ),
    sector: resolveStationSector(
      coords.lat,
      coords.lng,
      row.sector ?? row.geographic_sector ?? row["القطاع"] ?? row["القطاع الجغرافي"],
      region ?? row["المنطقة"],
      subRegion ?? row["المدينة"],
      info
    ),
    rawStatus: row.status ? String(row.status) : null,
  };
}

export function getHeadingCardinalLabel(heading: number | null | undefined, isAr: boolean): string {
  if (heading === null || heading === undefined || !Number.isFinite(heading)) {
    return isAr ? "غير محدد" : "N/A";
  }
  const dirsEn = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const dirsAr = ["شمال", "شمال شرق", "شرق", "جنوب شرق", "جنوب", "جنوب غرب", "غرب", "شمال غرب"];
  const idx = Math.round((((heading % 360) + 360) % 360) / 45) % 8;
  return `${Math.round(heading)}° (${isAr ? dirsAr[idx] : dirsEn[idx]})`;
}

/**
 * Spatial grid clustering based on map zoom level.
 * Returns clusters (count > 1) and unclustered singletons.
 */
export function clusterStationsByZoom(
  stations: NetworkStation[],
  zoom: number
): { clusters: StationCluster[]; singletons: NetworkStation[] } {
  if (zoom >= 11 || stations.length <= 25) {
    return { clusters: [], singletons: stations };
  }

  // Cell size in degrees shrinks as zoom increases
  const cellSize = Math.max(0.15, 22 / Math.pow(2, zoom));
  const buckets = new Map<string, NetworkStation[]>();

  for (const st of stations) {
    const gx = Math.floor(st.longitude / cellSize);
    const gy = Math.floor(st.latitude / cellSize);
    const key = `${gx}:${gy}`;
    const list = buckets.get(key);
    if (list) list.push(st);
    else buckets.set(key, [st]);
  }

  const clusters: StationCluster[] = [];
  const singletons: NetworkStation[] = [];

  buckets.forEach((group, key) => {
    if (group.length === 1) {
      singletons.push(group[0]);
      return;
    }

    let sumLat = 0;
    let sumLng = 0;
    const opBreakdown: Record<OperationType, number> = { COCO: 0, Franchise: 0, Partners: 0 };
    const statusBreakdown: Record<OperationStatus, number> = {
      Operated: 0,
      "Under Construction": 0,
      "Under Licensing": 0,
      Suspended: 0,
    };

    for (const s of group) {
      sumLat += s.latitude;
      sumLng += s.longitude;
      if (s.operationType) opBreakdown[s.operationType] += 1;
      if (s.operationStatus) statusBreakdown[s.operationStatus] += 1;
    }

    clusters.push({
      id: `cluster-${key}`,
      latitude: sumLat / group.length,
      longitude: sumLng / group.length,
      stations: group,
      opBreakdown,
      statusBreakdown,
    });
  });

  return { clusters, singletons };
}

export function formatPercent(count: number, total: number): string {
  if (!total) return "0.0%";
  return `${((count / total) * 100).toFixed(1)}%`;
}

export async function exportExecutiveExcelReport(stations: NetworkStation[], isAr: boolean): Promise<void> {
  const XLSX = await import("xlsx");
  const total = stations.length;

  const summaryRows = [
    {
      [isAr ? "المؤشر" : "Metric"]: isAr ? "إجمالي الشبكة" : "Total Network",
      [isAr ? "العدد" : "Count"]: total,
      [isAr ? "النسبة" : "Percentage"]: "100.0%",
    },
    ...(["COCO", "Franchise", "Partners"] as OperationType[]).map((op) => {
      const c = stations.filter((s) => s.operationType === op).length;
      return {
        [isAr ? "المؤشر" : "Metric"]: op,
        [isAr ? "العدد" : "Count"]: c,
        [isAr ? "النسبة" : "Percentage"]: formatPercent(c, total),
      };
    }),
    ...(["Operated", "Under Construction", "Under Licensing"] as OperationStatus[]).map((st) => {
      const c = stations.filter((s) => s.operationStatus === st).length;
      return {
        [isAr ? "المؤشر" : "Metric"]: st,
        [isAr ? "العدد" : "Count"]: c,
        [isAr ? "النسبة" : "Percentage"]: formatPercent(c, total),
      };
    }),
  ];

  const sectorRows = GEOGRAPHIC_SECTORS.map((sec) => {
    const c = stations.filter((s) => s.sector === sec.key).length;
    return {
      [isAr ? "القطاع" : "Sector"]: isAr ? `${sec.labelEn} (${sec.labelAr})` : sec.labelEn,
      [isAr ? "العدد" : "Count"]: c,
      [isAr ? "النسبة" : "Percentage"]: formatPercent(c, total),
    };
  });

  const stationRows = stations.map((s) => ({
    [isAr ? "اسم المحطة" : "Name"]: s.name,
    [isAr ? "نوع التشغيل" : "Operation Type"]: s.operationType ?? "",
    [isAr ? "الحالة" : "Status"]: s.operationStatus ?? s.rawStatus ?? "",
    [isAr ? "القطاع" : "Sector"]: s.sector ?? "",
    [isAr ? "المنطقة" : "Region"]: s.region ?? "",
    [isAr ? "المدينة" : "Sub Region"]: s.sub_region ?? "",
    [isAr ? "خط العرض" : "Latitude"]: s.latitude,
    [isAr ? "خط الطول" : "Longitude"]: s.longitude,
    [isAr ? "اتجاه السير" : "Heading"]: s.heading ?? "",
    [isAr ? "أنواع الوقود" : "Fuel Types"]: s.fuel_types ?? "",
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), isAr ? "الملخص التنفيذي" : "Executive Summary");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sectorRows), isAr ? "القطاعات الخمسة" : "Sectors");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stationRows), isAr ? "المحطات" : "Stations");
  XLSX.writeFile(wb, `network_executive_report_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

const escapeHtmlValue = (val: unknown): string =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export function exportExecutivePdfReport(stations: NetworkStation[], isAr: boolean): void {
  const total = stations.length;
  const win = window.open("", "_blank", "noopener,noreferrer,width=1000,height=750");
  if (!win) return;
  try {
    win.opener = null;
  } catch {
    // ignore
  }

  const opRows = (["COCO", "Franchise", "Partners"] as OperationType[])
    .map((op) => {
      const c = stations.filter((s) => s.operationType === op).length;
      return `<tr><td>${escapeHtmlValue(op)}</td><td>${c}</td><td>${escapeHtmlValue(formatPercent(c, total))}</td></tr>`;
    })
    .join("");

  const secRows = GEOGRAPHIC_SECTORS.map((sec) => {
    const c = stations.filter((s) => s.sector === sec.key).length;
    return `<tr><td>${escapeHtmlValue(sec.labelEn)} (${escapeHtmlValue(sec.labelAr)})</td><td>${c}</td><td>${escapeHtmlValue(formatPercent(c, total))}</td></tr>`;
  }).join("");

  win.document.write(`
    <!doctype html>
    <html dir="${isAr ? "rtl" : "ltr"}">
      <head>
        <meta charset="utf-8" />
        <title>${isAr ? "التقرير التنفيذي لشبكة المحطات" : "Executive Network GIS Report"}</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; padding: 32px; color: #1e293b; }
          h1 { color: #50266F; margin-bottom: 4px; }
          .sub { color: #64748b; font-size: 13px; margin-bottom: 24px; }
          .kpi { background: linear-gradient(135deg, #50266F, #F17B21); color: #fff; padding: 16px 24px; border-radius: 12px; display: inline-block; margin-bottom: 24px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
          th, td { border: 1px solid #e2e8f0; padding: 10px 12px; text-align: ${isAr ? "right" : "left"}; font-size: 13px; }
          th { background: #f8fafc; color: #334155; }
        </style>
      </head>
      <body>
        <h1>${isAr ? "التقرير التنفيذي لمركز قيادة شبكة المحطات" : "Executive Network GIS Command Report"}</h1>
        <div class="sub">${new Date().toLocaleString(isAr ? "ar-SA" : "en-US")}</div>
        <div class="kpi">
          <div style="font-size:12px;opacity:.9;">${isAr ? "إجمالي الشبكة" : "Total Network"}</div>
          <div style="font-size:28px;font-weight:800;">${total}</div>
        </div>
        <h3>${isAr ? "توزيع أنواع التشغيل" : "Operation Types"}</h3>
        <table><thead><tr><th>${isAr ? "النوع" : "Type"}</th><th>#</th><th>%</th></tr></thead><tbody>${opRows}</tbody></table>
        <h3>${isAr ? "التوزيع الجغرافي للقطاعات الخمسة" : "5 Geographic Sectors"}</h3>
        <table><thead><tr><th>${isAr ? "القطاع" : "Sector"}</th><th>#</th><th>%</th></tr></thead><tbody>${secRows}</tbody></table>
        <script>window.onload = () => { window.print(); };</script>
      </body>
    </html>
  `);
  win.document.close();
}
