export interface ParsedCoordinates {
  lat: number;
  lng: number;
}

const isValidCoordinatePair = (lat: number, lng: number): boolean =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180;

/**
 * Checks whether the input is a shortened Google Maps link
 * (e.g. https://maps.app.goo.gl/... or https://goo.gl/maps/...)
 */
export function isShortGoogleMapsUrl(input: string): boolean {
  const trimmed = (input || "").trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === "maps.app.goo.gl") return true;
    if (host === "goo.gl" && parsed.pathname.toLowerCase().startsWith("/maps")) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Extracts { lat, lng } from direct coordinates or Google Maps URLs.
 * Priority:
 *  1. Exact pin (!3dLAT!4dLNG)
 *  2. Search/query params (?q=LAT,LNG or ?query=LAT,LNG or ?ll=LAT,LNG)
 *  3. Standard viewport (@LAT,LNG)
 *  4. Direct coordinate text ("24.7136, 46.6753" or "24.7136 46.6753")
 */
export function parseLocationInput(input: string): ParsedCoordinates | null {
  if (!input || typeof input !== "string") return null;

  let text = input.trim();
  if (!text) return null;

  try {
    text = decodeURIComponent(text);
  } catch {
    // Keep original if malformed percent-encoding
  }

  // 1. Place pin coordinates: /!3dLAT!4dLNG/
  const pinMatch = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (pinMatch) {
    const lat = parseFloat(pinMatch[1]);
    const lng = parseFloat(pinMatch[2]);
    if (isValidCoordinatePair(lat, lng)) return { lat, lng };
  }

  // 2. Search / query parameters: ?q=LAT,LNG or ?query=LAT,LNG or ?ll=LAT,LNG
  const queryMatch = text.match(
    /[?&](?:q|query|ll|sll|destination|origin)=(-?\d+(?:\.\d+)?)\s*[,+\s]\s*(-?\d+(?:\.\d+)?)/i
  );
  if (queryMatch) {
    const lat = parseFloat(queryMatch[1]);
    const lng = parseFloat(queryMatch[2]);
    if (isValidCoordinatePair(lat, lng)) return { lat, lng };
  }

  // 3. Standard Google Maps URL: /@LAT,LNG
  const atMatch = text.match(/\/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = parseFloat(atMatch[1]);
    const lng = parseFloat(atMatch[2]);
    if (isValidCoordinatePair(lat, lng)) return { lat, lng };
  }

  // 4. Direct coordinates: "24.7136, 46.6753" or "24.7136 46.6753"
  const directMatch = text.match(
    /^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]+\s*(-?\d+(?:\.\d+)?)\s*$/
  );
  if (directMatch) {
    const lat = parseFloat(directMatch[1]);
    const lng = parseFloat(directMatch[2]);
    if (isValidCoordinatePair(lat, lng)) return { lat, lng };
  }

  return null;
}
