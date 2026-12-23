/**
 * خدمة التوجيه الجغرافي والنطاق الأمني (Geofencing) واكتشاف الوصول للمحطات
 * تدير الملاحة الحية، وتتبع الموقع الفعلي، واكتشاف وصول العميل إلى نطاق المحطة
 */

import { GasStation } from '@/types/station';
import { supabase } from '@/integrations/supabase/client';

export interface VerifiedVisitRecord {
  id: string;
  station_id: string;
  station_name: string;
  latitude: number;
  longitude: number;
  visited_at: string;
  distance_meters: number;
  is_verified_geofence: boolean;
  type: 'rating' | 'issue_report';
  ticket_number?: string;
  category?: string;
  details?: string;
  rating?: number;
}

export interface NavigationState {
  isNavigating: boolean;
  targetStation: GasStation | null;
  currentLocation: {
    latitude: number;
    longitude: number;
    accuracy?: number;
  } | null;
  distanceMeters: number | null;
  hasArrived: boolean;
  isVerifiedGeofence: boolean;
  startedAt: string | null;
}

type NavigationListener = (state: NavigationState) => void;
type ArrivalListener = (station: GasStation, distanceMeters: number, coords: { latitude: number; longitude: number }) => void;

class NavigationGeofenceService {
  private state: NavigationState = {
    isNavigating: false,
    targetStation: null,
    currentLocation: null,
    distanceMeters: null,
    hasArrived: false,
    isVerifiedGeofence: false,
    startedAt: null,
  };

  private watchId: number | null = null;
  private listeners: Set<NavigationListener> = new Set();
  private arrivalListeners: Set<ArrivalListener> = new Set();
  private readonly GEOFENCE_RADIUS_METERS = 150; // نصف قطر النطاق الجغرافي للاعتراف بالوصول (150 متر)
  private readonly STORAGE_VISITS_KEY = 'station_verified_visits_v1';
  private readonly STORAGE_USER_INFO_KEY = 'station_customer_contact_v1';

  constructor() {
    // استرجاع الموقع الأخير إن وُجد
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          this.state.currentLocation = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          };
          this.notify();
        },
        () => {},
        { maximumAge: 30000, timeout: 5000 }
      );
    }
  }

  // الاشتراك في تحديثات حالة الملاحة
  public subscribe(listener: NavigationListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // الاشتراك في حدث الوصول للمحطة
  public onArrival(listener: ArrivalListener): () => void {
    this.arrivalListeners.add(listener);
    return () => {
      this.arrivalListeners.delete(listener);
    };
  }

  public getState(): NavigationState {
    return { ...this.state };
  }

  // حساب المسافة الدقيقة بين نقطتين باستخدام معادلة Haversine
  public calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // نصف قطر الأرض بالمتر
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return Math.round(R * c);
  }

  // بدء الملاحة إلى محطة معينة
  public startNavigation(station: GasStation, options: { openGoogleMaps?: boolean } = {}): Promise<boolean> {
    return new Promise((resolve) => {
      if (!('geolocation' in navigator)) {
        console.warn('Geolocation not supported');
        resolve(false);
        return;
      }

      this.stopNavigation(); // إيقاف أي ملاحة سابقة

      this.state = {
        isNavigating: true,
        targetStation: station,
        currentLocation: this.state.currentLocation,
        distanceMeters: null,
        hasArrived: false,
        isVerifiedGeofence: false,
        startedAt: new Date().toISOString(),
      };

      this.notify();

      // خيار فتح خرائط Google بالتوازي
      if (options.openGoogleMaps) {
        this.openExternalGoogleMaps(station);
      }

      // تفعيل مراقبة الموقع الجغرافي النشطة
      this.watchId = navigator.geolocation.watchPosition(
        (position) => {
          this.handlePositionUpdate(position);
          resolve(true);
        },
        (error) => {
          console.warn('GPS Watch Error:', error);
          resolve(false);
        },
        {
          enableHighAccuracy: true,
          maximumAge: 3000,
          timeout: 15000,
        }
      );
    });
  }

  // فتح التوجيه عبر خرائط Google
  public openExternalGoogleMaps(station: GasStation) {
    const lat = station.latitude;
    const lng = station.longitude;
    const current = this.state.currentLocation;

    const url = current
      ? `https://www.google.com/maps/dir/?api=1&origin=${current.latitude},${current.longitude}&destination=${lat},${lng}&travelmode=driving`
      : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;

    window.open(url, '_blank');
  }

  // إيقاف الملاحة
  public stopNavigation() {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }

    this.state = {
      isNavigating: false,
      targetStation: null,
      currentLocation: this.state.currentLocation,
      distanceMeters: null,
      hasArrived: false,
      isVerifiedGeofence: false,
      startedAt: null,
    };

    this.notify();
  }

  // معالجة تحديث الموقع الجغرافي اللحظي
  private handlePositionUpdate(position: GeolocationPosition) {
    const { latitude, longitude, accuracy } = position.coords;

    this.state.currentLocation = {
      latitude,
      longitude,
      accuracy,
    };

    if (this.state.targetStation && this.state.isNavigating) {
      const distance = this.calculateDistance(
        latitude,
        longitude,
        this.state.targetStation.latitude,
        this.state.targetStation.longitude
      );

      this.state.distanceMeters = distance;

      // فحص النطاق الجغرافي لاكتشاف الوصول
      if (distance <= this.GEOFENCE_RADIUS_METERS && !this.state.hasArrived) {
        this.triggerArrival(this.state.targetStation, distance, { latitude, longitude });
      }
    }

    this.notify();
  }

  // تشغيل حدث الوصول والتأكيد الفعلي
  private triggerArrival(station: GasStation, distance: number, coords: { latitude: number; longitude: number }) {
    this.state.hasArrived = true;
    this.state.isVerifiedGeofence = true;

    // تشغيل نغمة الوصول والاهتزاز الحسي
    this.playArrivalSound();
    if (typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([150, 100, 200, 100, 250]);
      } catch {}
    }

    // إشعار المستمعين بالوصول
    this.arrivalListeners.forEach((listener) => {
      try {
        listener(station, distance, coords);
      } catch (err) {
        console.error('Error in arrival listener:', err);
      }
    });

    this.notify();
  }

  // تشغيل نغمة وصول موسيقية ناعمة عبر Web Audio API
  public playArrivalSound() {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      // نغمة وصول ثنائية أنيقة (C5 ثم G5)
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, now); // C5
      osc1.frequency.exponentialRampToValueAtTime(783.99, now + 0.18); // G5

      gain1.gain.setValueAtTime(0.01, now);
      gain1.gain.linearRampToValueAtTime(0.3, now + 0.05);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

      osc1.connect(gain1);
      gain1.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.65);
    } catch {
      // الصمت الآمن إذا لم تكن مدعومة
    }
  }

  // تحفيز يدوي للوصول مع التحقق من الموقع إن وُجد
  public manualVerifyArrival(station: GasStation): { isVerified: boolean; distanceMeters: number | null } {
    const current = this.state.currentLocation;
    if (current) {
      const distance = this.calculateDistance(
        current.latitude,
        current.longitude,
        station.latitude,
        station.longitude
      );
      const isVerified = distance <= 350; // سماح حتى 350 متر للتقييم الميداني
      return { isVerified, distanceMeters: distance };
    }
    return { isVerified: false, distanceMeters: null };
  }

  // حفظ بيانات تواصل العميل محلياً لتعبئتها تلقائياً لاحقاً
  public saveCustomerContact(name: string, phone: string) {
    try {
      localStorage.setItem(this.STORAGE_USER_INFO_KEY, JSON.stringify({ name, phone }));
    } catch {}
  }

  // استرجاع بيانات تواصل العميل المحفوظة
  public getCustomerContact(): { name: string; phone: string } {
    try {
      const data = localStorage.getItem(this.STORAGE_USER_INFO_KEY);
      if (data) return JSON.parse(data);
    } catch {}
    return { name: '', phone: '' };
  }

  // تسجيل وحفظ الزيارة/البلاغ محلياً
  public saveVerifiedVisit(record: Omit<VerifiedVisitRecord, 'id'>): VerifiedVisitRecord {
    const fullRecord: VerifiedVisitRecord = {
      ...record,
      id: `visit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    };

    try {
      const visits = this.getVerifiedVisits();
      visits.unshift(fullRecord);
      localStorage.setItem(this.STORAGE_VISITS_KEY, JSON.stringify(visits.slice(0, 50)));
    } catch (e) {
      console.warn('Failed to save visit to localStorage', e);
    }

    return fullRecord;
  }

  // استرجاع سجل الزيارات الموثقة
  public getVerifiedVisits(): VerifiedVisitRecord[] {
    try {
      const data = localStorage.getItem(this.STORAGE_VISITS_KEY);
      if (data) return JSON.parse(data);
    } catch {}
    return [];
  }

  // منع تكرار البلاغ لنفس المحطة خلال آخر 30 دقيقة
  public hasRecentSubmission(stationId: string, minutes: number = 30): boolean {
    const visits = this.getVerifiedVisits();
    const now = Date.now();
    const thresholdMs = minutes * 60 * 1000;

    return visits.some((v) => {
      if (String(v.station_id) === String(stationId)) {
        const visitTime = new Date(v.visited_at).getTime();
        return now - visitTime < thresholdMs;
      }
      return false;
    });
  }

  // إرسال التقييم أو البلاغ إلى قاعدة البيانات مع التوثيق الجغرافي
  public async submitEvaluationOrIssue(payload: {
    station: GasStation;
    customerName: string;
    customerPhone: string;
    type: 'rating' | 'issue_report';
    rating?: number;
    category?: string;
    details: string;
    isVerifiedGeofence: boolean;
    distanceMeters?: number | null;
    photoUrl?: string | null;
  }): Promise<{ success: boolean; ticketNumber: string; error?: string }> {
    const ticketNumber = `TKT-${Math.floor(100000 + Math.random() * 900000)}`;
    const visitedAt = new Date().toISOString();

    try {
      this.saveCustomerContact(payload.customerName, payload.customerPhone);

      // التقاط الموقع الحقيقي الدقيق للعميل لحظة رفع البلاغ أو التقييم
      let customerLat: number | null = this.state.currentLocation?.latitude ?? null;
      let customerLng: number | null = this.state.currentLocation?.longitude ?? null;
      let customerAccuracy: number | null = this.state.currentLocation?.accuracy ?? null;

      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        try {
          const livePos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 6000,
              maximumAge: 10000,
            });
          });
          customerLat = livePos.coords.latitude;
          customerLng = livePos.coords.longitude;
          customerAccuracy = livePos.coords.accuracy;
          this.state.currentLocation = {
            latitude: customerLat,
            longitude: customerLng,
            accuracy: customerAccuracy,
          };
        } catch {
          // استخدام آخر إحداثيات GPS معروفة للعميل إن وجدت
        }
      }

      const reportLat = customerLat ?? payload.station.latitude;
      const reportLng = customerLng ?? payload.station.longitude;

      const coordsText = `[${payload.station.latitude.toFixed(6)}, ${payload.station.longitude.toFixed(6)}]`;
      const dateText = new Date().toLocaleDateString('ar-SA');
      const timeText = new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });

      // الوصف الأولي المعتمد وفق الصيغة المطلوبة
      const standardHeader =
        payload.type === 'rating'
          ? `أفيدكم بأنني زرت محطة [${payload.station.name}] بتاريخ [${dateText}] في تمام الساعة [${timeText}]، والموقع الجغرافي للمحطة هو ${coordsText}. وأرغب في تقييم المحطة.`
          : `أفيدكم بأنني زرت محطة [${payload.station.name}] بتاريخ [${dateText}] في تمام الساعة [${timeText}]، والموقع الجغرافي للمحطة هو ${coordsText}. وأرغب في الإبلاغ عن مشكلة: [${payload.category || 'مشكلة عامة'}].`;

      const fullDescription = `${standardHeader}\n\nالتفاصيل والملاحظات:\n${payload.details}\n\nبيانات التواصل: ${payload.customerName} - ${payload.customerPhone}\nرقم البلاغ المرجعي: ${ticketNumber}\nالتوثيق الجغرافي الفعلي: ${payload.isVerifiedGeofence ? 'موثق عبر GPS Geofence' : 'إدخال يدوي'}`;

      // 1. الحفظ في جدول التقييمات feedback
      await supabase.from('feedback').insert([
        {
          customer_name: payload.customerName || 'عميل محطات نور',
          quality_rating: payload.rating || 5,
          app_rating: payload.rating || 5,
          suggestion: fullDescription,
          latitude: reportLat,
          longitude: reportLng,
          city: payload.station.region || 'المنطقة',
          region: payload.station.sub_region || 'المملكة',
          created_at: visitedAt,
          device_info: {
            ticket_number: ticketNumber,
            customer_phone: payload.customerPhone,
            station_id: payload.station.id,
            station_name: payload.station.name,
            station_latitude: payload.station.latitude,
            station_longitude: payload.station.longitude,
            customer_latitude: customerLat,
            customer_longitude: customerLng,
            customer_accuracy_meters: customerAccuracy,
            type: payload.type,
            category: payload.category,
            is_verified_geofence: payload.isVerifiedGeofence,
            distance_meters: payload.distanceMeters,
            photo_url: payload.photoUrl,
          },
        },
      ]);

      // 2. إذا كان نوع البلاغ "إبلاغ عن مشكلة"، نقوم بتسجيله أيضاً في رسائل الدعم contact_messages للمتابعة الفورية
      if (payload.type === 'issue_report') {
        try {
          await supabase.from('contact_messages').insert([
            {
              name: payload.customerName,
              phone: payload.customerPhone,
              email: `${payload.customerPhone.replace(/\D/g, '') || 'ticket'}@station-support.local`,
              message: `[بلاغ عاجل - محطة ${payload.station.name}] (${ticketNumber})\nالتصنيف: ${payload.category || 'عام'}\n${fullDescription}`,
              status: 'new',
              created_at: visitedAt,
            },
          ]);
        } catch (msgErr) {
          console.warn('Could not mirror to contact_messages:', msgErr);
        }
      }

      // 3. حفظ السجل محلياً
      this.saveVerifiedVisit({
        station_id: String(payload.station.id),
        station_name: payload.station.name,
        latitude: reportLat,
        longitude: reportLng,
        visited_at: visitedAt,
        distance_meters: payload.distanceMeters || 0,
        is_verified_geofence: payload.isVerifiedGeofence,
        type: payload.type,
        ticket_number: ticketNumber,
        category: payload.category,
        details: payload.details,
        rating: payload.rating,
      });

      return { success: true, ticketNumber };
    } catch (err: any) {
      console.error('Error submitting feedback/issue:', err);
      return { success: false, ticketNumber, error: err.message || 'خطأ في الحفظ' };
    }
  }

  private notify() {
    this.listeners.forEach((listener) => {
      try {
        listener(this.state);
      } catch (err) {
        console.error('Error in navigation listener:', err);
      }
    });
  }
}

export const navigationGeofenceService = new NavigationGeofenceService();
