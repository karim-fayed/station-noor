// @ts-ignore: Deno environment
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
// @ts-ignore: Deno environment
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const ALLOWED_ORIGINS = [
  "https://www.noorstations.com",
  "https://noorstations.com",
  ...(Deno.env.get("ALLOWED_ORIGIN") ? [Deno.env.get("ALLOWED_ORIGIN")!] : []),
];

const getCorsHeaders = (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) || isLocalhost
    ? origin
    : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};

// Strict Google Maps hostname allowlist to prevent SSRF
const isAllowedGoogleMapsUrl = (rawUrl: string): URL | null => {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }

    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();

    if (host === "maps.app.goo.gl") return parsed;
    if (host === "goo.gl" && path.startsWith("/maps")) return parsed;
    if (host === "maps.google.com") return parsed;
    if ((host === "www.google.com" || host === "google.com") && path.startsWith("/maps")) {
      return parsed;
    }

    return null;
  } catch {
    return null;
  }
};

const extractCoordsFromUrl = (rawUrl: string): { lat: number; lng: number } | null => {
  let text = rawUrl;
  try {
    text = decodeURIComponent(rawUrl);
  } catch {
    // keep rawUrl
  }

  const isValid = (lat: number, lng: number) =>
    Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

  // 1. Place pin (!3dLAT!4dLNG)
  const pinMatch = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (pinMatch) {
    const lat = parseFloat(pinMatch[1]);
    const lng = parseFloat(pinMatch[2]);
    if (isValid(lat, lng)) return { lat, lng };
  }

  // 2. Query parameters (?q= / ?query= / ?ll=)
  const queryMatch = text.match(
    /[?&](?:q|query|ll|sll|destination|origin)=(-?\d+(?:\.\d+)?)\s*[,+\s]\s*(-?\d+(?:\.\d+)?)/i
  );
  if (queryMatch) {
    const lat = parseFloat(queryMatch[1]);
    const lng = parseFloat(queryMatch[2]);
    if (isValid(lat, lng)) return { lat, lng };
  }

  // 3. Viewport (@LAT,LNG)
  const atMatch = text.match(/\/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = parseFloat(atMatch[1]);
    const lng = parseFloat(atMatch[2]);
    if (isValid(lat, lng)) return { lat, lng };
  }

  return null;
};

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ success: false, error: "Method not allowed" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 405 }
    );
  }

  try {
    // Verify caller JWT
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: "Unauthorized" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 401 }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: "Unauthorized: Invalid token" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 401 }
      );
    }

    const body = await req.json();
    const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";

    if (!rawUrl || rawUrl.length > 2048) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid URL" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    const allowedUrl = isAllowedGoogleMapsUrl(rawUrl);
    if (!allowedUrl) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Only Google Maps links (maps.app.goo.gl, goo.gl/maps, google.com/maps) are allowed",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    // Try direct extraction first
    const directCoords = extractCoordsFromUrl(allowedUrl.toString());
    if (directCoords) {
      return new Response(
        JSON.stringify({
          success: true,
          lat: directCoords.lat,
          lng: directCoords.lng,
          resolvedUrl: allowedUrl.toString(),
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    }

    // Follow redirects with timeout
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(allowedUrl.toString(), {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; StationNoorResolver/1.0)",
        },
      });

      const finalUrl = response.url || "";
      const coords = extractCoordsFromUrl(finalUrl);

      if (!coords) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Could not extract coordinates from the resolved Google Maps link",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 422 }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          lat: coords.lat,
          lng: coords.lng,
          resolvedUrl: finalUrl,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    const message = error instanceof Error && error.name === "AbortError"
      ? "Timed out resolving Google Maps link"
      : "Failed to resolve map link";
    return new Response(
      JSON.stringify({ success: false, error: message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
    );
  }
});
