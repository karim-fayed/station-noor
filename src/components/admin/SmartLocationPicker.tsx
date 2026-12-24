import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link2, MapPin, Loader2, CheckCircle2, AlertCircle, LocateFixed } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { isShortGoogleMapsUrl, parseLocationInput } from "@/utils/locationParser";

interface SmartLocationPickerProps {
  latitude?: number;
  longitude?: number;
  onCoordinatesChange: (lat: number, lng: number, triggerHeading?: boolean) => void;
}

const DEFAULT_CENTER: [number, number] = [24.7136, 46.6753];

const createPinIcon = () =>
  L.divIcon({
    className: "smart-location-pin",
    html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:linear-gradient(135deg,#50266F,#F17B21);transform:rotate(-45deg);border:2.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:50%;background:#fff;transform:rotate(45deg);"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  });

export const SmartLocationPicker: React.FC<SmartLocationPickerProps> = ({
  latitude,
  longitude,
  onCoordinatesChange,
}) => {
  const [locationText, setLocationText] = useState("");
  const [isResolving, setIsResolving] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const hasValidCoords =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude !== 0 &&
    longitude !== 0;

  // Initialize Leaflet mini-map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = hasValidCoords
      ? [latitude!, longitude!]
      : DEFAULT_CENTER;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: hasValidCoords ? 15 : 5,
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker(initialCenter, {
      draggable: true,
      icon: createPinIcon(),
    }).addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      const lat = Number(pos.lat.toFixed(6));
      const lng = Number(pos.lng.toFixed(6));
      onCoordinatesChange(lat, lng, true);
      setFeedback({
        type: "success",
        message: `تم تحديث الموقع من الخريطة (${lat}, ${lng})`,
      });
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      marker.setLatLng([lat, lng]);
      onCoordinatesChange(lat, lng, true);
      setFeedback({
        type: "success",
        message: `تم تحديد الموقع على الخريطة (${lat}, ${lng})`,
      });
    });

    mapRef.current = map;
    markerRef.current = marker;

    // Fix rendering & keep marker dead-center after Dialog animation or mobile resize
    const recenterMap = () => {
      if (!mapRef.current || !markerRef.current) return;
      const pos = markerRef.current.getLatLng();
      mapRef.current.invalidateSize({ pan: false });
      mapRef.current.setView(pos, mapRef.current.getZoom(), { animate: false });
    };

    const t1 = window.setTimeout(recenterMap, 120);
    const t2 = window.setTimeout(recenterMap, 320);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && mapContainerRef.current) {
      ro = new ResizeObserver(() => recenterMap());
      ro.observe(mapContainerRef.current);
    }

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (ro) ro.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Sync marker & map view when latitude / longitude change externally
  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !hasValidCoords) return;

    const target: [number, number] = [latitude!, longitude!];
    markerRef.current.setLatLng(target);
    mapRef.current.flyTo(target, Math.max(mapRef.current.getZoom(), 15), {
      duration: 0.8,
    });
  }, [latitude, longitude, hasValidCoords]);

  const applyExtractedCoords = (lat: number, lng: number) => {
    const roundedLat = Number(lat.toFixed(6));
    const roundedLng = Number(lng.toFixed(6));
    onCoordinatesChange(roundedLat, roundedLng, true);
    setFeedback({
      type: "success",
      message: `تم استخراج الإحداثيات وتحديد الموقع بنجاح (${roundedLat}, ${roundedLng})`,
    });
  };

  const handleExtract = async (rawValue?: string) => {
    const value = (rawValue ?? locationText).trim();
    if (!value) {
      setFeedback({
        type: "error",
        message: "يرجى لصق رابط خرائط جوجل أو إدخال الإحداثيات أولاً.",
      });
      return;
    }

    // 1. Try local synchronous parsing
    const localCoords = parseLocationInput(value);
    if (localCoords) {
      applyExtractedCoords(localCoords.lat, localCoords.lng);
      return;
    }

    // 2. If it's a shortened Google Maps link, resolve via Edge Function
    if (isShortGoogleMapsUrl(value)) {
      setIsResolving(true);
      setFeedback(null);
      try {
        const { data, error } = await supabase.functions.invoke("resolve-map-link", {
          body: { url: value },
        });

        if (error || !data?.success || typeof data.lat !== "number" || typeof data.lng !== "number") {
          setFeedback({
            type: "error",
            message:
              data?.error ||
              "تعذر استخراج الإحداثيات من الرابط المختصر. يرجى التأكد من صحة الرابط أو إدخال الإحداثيات يدوياً.",
          });
          return;
        }

        applyExtractedCoords(data.lat, data.lng);
      } catch {
        setFeedback({
          type: "error",
          message: "حدث خطأ أثناء فك الرابط المختصر. يمكنك نسخ الرابط الكامل من المتصفح أو إدخال الإحداثيات يدوياً.",
        });
      } finally {
        setIsResolving(false);
      }
      return;
    }

    setFeedback({
      type: "error",
      message: "الرابط أو النص المدخل غير صالح. مثال: 24.7136, 46.6753 أو رابط خرائط جوجل.",
    });
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text");
    if (!pasted) return;
    const trimmed = pasted.trim();
    if (parseLocationInput(trimmed) || isShortGoogleMapsUrl(trimmed)) {
      setLocationText(trimmed);
      // Extract immediately on paste
      void handleExtract(trimmed);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocationText(val);
    if (!val.trim()) {
      setFeedback(null);
      return;
    }
    const localCoords = parseLocationInput(val);
    if (localCoords) {
      applyExtractedCoords(localCoords.lat, localCoords.lng);
    }
  };

  const handleUseCurrentGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setFeedback({ type: "error", message: "المتصفح لا يدعم تحديد الموقع GPS." });
      return;
    }
    setIsLocatingGps(true);
    setFeedback(null);
    let done = false;
    const timer = window.setTimeout(() => {
      if (!done) {
        done = true;
        setIsLocatingGps(false);
        setFeedback({
          type: "error",
          message: "انتهت مهلة GPS. الصق رابط خرائط جوجل أو حدد الموقع بالنقر على الخريطة.",
        });
      }
    }, 4500);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        setIsLocatingGps(false);
        applyExtractedCoords(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        setIsLocatingGps(false);
        setFeedback({
          type: "error",
          message: "تعذر التقاط موقعك الحالي. الصق رابط خرائط جوجل أو حدد الدبوس على الخريطة.",
        });
      },
      { enableHighAccuracy: true, timeout: 4000, maximumAge: 60000 }
    );
  };

  return (
    <div className="col-span-2 rounded-2xl border border-purple-200/90 bg-gradient-to-br from-purple-50/70 via-white to-orange-50/40 p-2.5 sm:p-3.5 space-y-2 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2">
        <label
          htmlFor="smart-location-input"
          className="text-xs sm:text-[13px] font-bold text-noor-purple flex items-center gap-1.5"
        >
          <Link2 className="w-4 h-4 text-noor-orange shrink-0" />
          <span>الصق رابط خرائط جوجل أو الإحداثيات</span>
        </label>
        <span className="text-[11px] text-slate-500">
          يدعم الروابط الطويلة والمختصرة (maps.app.goo.gl)
        </span>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <Input
          id="smart-location-input"
          type="text"
          value={locationText}
          onChange={handleChange}
          onPaste={handlePaste}
          placeholder="https://maps.app.goo.gl/... أو 24.7136, 46.6753"
          className="h-10 sm:h-9 text-xs bg-white flex-1 dir-ltr text-left rounded-xl"
          dir="ltr"
        />
        <div className="grid grid-cols-2 sm:flex gap-1.5 shrink-0">
          <Button
            type="button"
            size="sm"
            onClick={() => void handleExtract()}
            disabled={isResolving}
            className="h-10 sm:h-9 px-3 text-xs font-bold bg-gradient-to-r from-noor-purple to-noor-orange text-white hover:opacity-95 rounded-xl flex items-center justify-center gap-1.5"
          >
            {isResolving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <MapPin className="w-3.5 h-3.5" />
            )}
            <span>{isResolving ? "جاري الاستخراج..." : "استخراج الموقع"}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleUseCurrentGps}
            disabled={isLocatingGps}
            className="h-10 sm:h-9 px-2.5 text-xs font-bold border-purple-200 text-noor-purple bg-white hover:bg-purple-50 rounded-xl flex items-center justify-center gap-1"
          >
            {isLocatingGps ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5" />
            )}
            <span>موقعي (GPS)</span>
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium border ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : "bg-amber-50 border-amber-200 text-amber-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="space-y-1">
        <div
          ref={mapContainerRef}
          className="h-36 sm:h-44 w-full rounded-xl border border-slate-200 overflow-hidden bg-slate-100 z-0"
        />
        <p className="text-[10px] text-slate-500">
          انقر على الخريطة أو اسحب الدبوس لضبط الموقع بدقة.
        </p>
      </div>
    </div>
  );
};

export default SmartLocationPicker;
