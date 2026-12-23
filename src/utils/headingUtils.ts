/**
 * Direction & Heading Utilities (حسابات اتجاهات المحطات والطرق)
 * 
 * Purpose:
 * - Calculate exact road bearings and azimuth (0° - 360°)
 * - Compare driving direction of user with station heading (Same vs Opposite direction)
 * - Mapbox Directions auto-snap for road heading estimation
 * - Arabic cardinal direction labeling
 */

import bearing from "@turf/bearing";
import { point } from "@turf/helpers";

export interface CardinalDirection {
  labelAr: string;
  labelEn: string;
  degrees: number;
  abbr: string;
}

export const CARDINAL_PRESETS: CardinalDirection[] = [
  { labelAr: "شمال (N)", labelEn: "North", degrees: 0, abbr: "N" },
  { labelAr: "شمال شرق (NE)", labelEn: "North-East", degrees: 45, abbr: "NE" },
  { labelAr: "شرق (E)", labelEn: "East", degrees: 90, abbr: "E" },
  { labelAr: "جنوب شرق (SE)", labelEn: "South-East", degrees: 135, abbr: "SE" },
  { labelAr: "جنوب (S)", labelEn: "South", degrees: 180, abbr: "S" },
  { labelAr: "جنوب غرب (SW)", labelEn: "South-West", degrees: 225, abbr: "SW" },
  { labelAr: "غرب (W)", labelEn: "West", degrees: 270, abbr: "W" },
  { labelAr: "شمال غرب (NW)", labelEn: "North-West", degrees: 315, abbr: "NW" },
];

/**
 * Normalizes any degree to [0, 360)
 */
export function normalizeHeading(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

/**
 * Calculates the shortest angular difference between two headings (0° to 180°)
 */
export function getAngleDifference(heading1: number, heading2: number): number {
  const diff = Math.abs(normalizeHeading(heading1) - normalizeHeading(heading2));
  return Math.min(diff, 360 - diff);
}

/**
 * Returns true if two headings are on opposite sides of a divided highway (e.g. angle diff > 110°)
 */
export function isOppositeHeading(userHeading: number, stationHeading: number, threshold = 110): boolean {
  return getAngleDifference(userHeading, stationHeading) >= threshold;
}

/**
 * Returns Arabic cardinal name for a given degree
 */
export function getHeadingCardinal(degrees: number): { ar: string; en: string; abbr: string } {
  const norm = normalizeHeading(degrees);
  
  // 8-wind compass sectors (45° each, offset by 22.5°)
  if (norm >= 337.5 || norm < 22.5) return { ar: "شمال", en: "North", abbr: "N" };
  if (norm >= 22.5 && norm < 67.5) return { ar: "شمال شرق", en: "North-East", abbr: "NE" };
  if (norm >= 67.5 && norm < 112.5) return { ar: "شرق", en: "East", abbr: "E" };
  if (norm >= 112.5 && norm < 157.5) return { ar: "جنوب شرق", en: "South-East", abbr: "SE" };
  if (norm >= 157.5 && norm < 202.5) return { ar: "جنوب", en: "South", abbr: "S" };
  if (norm >= 202.5 && norm < 247.5) return { ar: "جنوب غرب", en: "South-West", abbr: "SW" };
  if (norm >= 247.5 && norm < 292.5) return { ar: "غرب", en: "West", abbr: "W" };
  return { ar: "شمال غرب", en: "North-West", abbr: "NW" };
}

/**
 * Returns human-readable direction text in Arabic
 */
export function getHeadingDescription(degrees: number, roadName?: string): string {
  const cardinal = getHeadingCardinal(degrees);
  const degText = `${Math.round(degrees)}°`;
  if (roadName && roadName.trim()) {
    return `متجه ${cardinal.ar} (${degText}) على ${roadName}`;
  }
  return `متجه ${cardinal.ar} (${degText})`;
}

/**
 * Auto-detects the exact road bearing and road name using OSRM Nearest API + @turf/bearing
 */
export async function autoDetectRoadHeading(
  latitude: number,
  longitude: number
): Promise<{ bearing: number; roadName: string } | null> {
  if (!latitude || !longitude) return null;

  try {
    const url = `https://router.project-osrm.org/nearest/v1/driving/${longitude},${latitude}?number=2`;
    const res = await fetch(url);
    if (!res.ok) return null;

    const data = await res.json();
    const waypoints = data?.waypoints;
    if (!Array.isArray(waypoints) || waypoints.length === 0) return null;

    const wp1 = waypoints[0];
    const wp2 = waypoints[1];
    const roadName = wp1?.name && wp1.name !== "" ? wp1.name : "طريق عام";

    // If two distinct snapped road points exist, compute bearing between them
    if (
      wp1?.location &&
      wp2?.location &&
      (Math.abs(wp1.location[0] - wp2.location[0]) > 1e-6 ||
        Math.abs(wp1.location[1] - wp2.location[1]) > 1e-6)
    ) {
      const rawBearing = bearing(point(wp1.location), point(wp2.location));
      return {
        bearing: Math.round(normalizeHeading(rawBearing)),
        roadName,
      };
    }

    // Fallback: snap a slightly offset coordinate (~30m) to get a second point along the road
    const offsetUrl = `https://router.project-osrm.org/nearest/v1/driving/${longitude + 0.0003},${latitude + 0.0003}?number=1`;
    const offsetRes = await fetch(offsetUrl);
    if (offsetRes.ok) {
      const offsetData = await offsetRes.json();
      const offsetLoc = offsetData?.waypoints?.[0]?.location;
      if (
        wp1?.location &&
        offsetLoc &&
        (Math.abs(wp1.location[0] - offsetLoc[0]) > 1e-6 ||
          Math.abs(wp1.location[1] - offsetLoc[1]) > 1e-6)
      ) {
        const rawBearing = bearing(point(wp1.location), point(offsetLoc));
        return {
          bearing: Math.round(normalizeHeading(rawBearing)),
          roadName,
        };
      }
    }

    return null;
  } catch (error) {
    console.error("Failed to auto-detect road heading via OSRM:", error);
    return null;
  }
}
