import { supabase, adminSupabase } from "@/integrations/supabase/client";
import { insertStationDirect } from "./stationDirectInsert";
import { GasStation } from "@/types/station";
import { getAngleDifference, isOppositeHeading, getHeadingCardinal } from "@/utils/headingUtils";

import { parseStationAdditionalInfo } from "@/constants/stationConstants";
import { inferAdminRegion } from "@/constants/saudiHierarchy";

const STATIONS_CACHE_KEY = 'noor_stations_cache_v4';
const ADMIN_STATIONS_CACHE_KEY = 'noor_admin_stations_cache_v2';
const STATIONS_CACHE_TTL = 15 * 60 * 1000; // 15 دقيقة كاش محلي فائق السرعة
const PUBLIC_STATION_COLUMNS = "id, name, administrative_region, region, sub_region, latitude, longitude, heading, fuel_types, created_at, updated_at";
const PUBLIC_STATION_COLUMNS_LEGACY = "id, name, region, sub_region, latitude, longitude, heading, fuel_types, created_at, updated_at";

/**
 * جلب المحطات المخزنة محلياً فوراً بدون انتظار الشبكة (0ms)
 */
export const getCachedStations = (): GasStation[] | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STATIONS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.data) && parsed.data.length > 0) {
      return parsed.data as GasStation[];
    }
  } catch (e) {
    // تجاهل أخطاء التخزين
  }
  return null;
};

/**
 * تفريغ كاش المحطات عند إضافة أو تعديل محطة
 */
export const clearStationsCache = () => {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(STATIONS_CACHE_KEY);
      localStorage.removeItem(ADMIN_STATIONS_CACHE_KEY);
    } catch (e) {
      // تجاهل
    }
  }
};

export const fetchStations = async (options?: { forceRefresh?: boolean; includeAdminFields?: boolean }): Promise<GasStation[]> => {
  const isAdminMode = Boolean(options?.includeAdminFields);
  const cacheKey = isAdminMode ? ADMIN_STATIONS_CACHE_KEY : STATIONS_CACHE_KEY;

  try {
    // 1. إذا كان الكاش حديثاً ولم يُطلب التحديث الإجباري، أعده فوراً
    if (!options?.forceRefresh && typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && (Date.now() - parsed.timestamp < STATIONS_CACHE_TTL) && Array.isArray(parsed.data) && parsed.data.length > 0) {
            return (parsed.data as GasStation[]).filter(
              (s) => s.status?.toLowerCase() !== 'deleted'
            );
          }
        }
      } catch (e) {
        // تجاهل
      }
    }

    const fetchChunks = async (tableOrView: string, selectCols: string, publicOnly: boolean) => {
      let rows: GasStation[] = [];
      let from = 0;
      const limit = 1000;
      let hasMore = true;

      while (hasMore) {
        let query = (supabase as any)
          .from(tableOrView)
          .select(selectCols)
          .range(from, from + limit - 1)
          .order('created_at', { ascending: false });

        if (publicOnly) {
          query = query.or("status.eq.Operated,status.eq.active,status.is.null");
        } else if (tableOrView === "stations") {
          query = query.or("status.neq.deleted,status.is.null");
        }

        const { data, error } = await query;
        if (error) throw error;

        if (data && data.length > 0) {
          rows = [...rows, ...(data as GasStation[])];
          hasMore = data.length === limit;
          from += limit;
        } else {
          hasMore = false;
        }
      }
      return rows;
    };

    let allStations: GasStation[] = [];
    if (isAdminMode) {
      allStations = await fetchChunks("stations", "*", false);
    } else {
      // واجهة العملاء العامة: قراءة حصرياً من public_stations_view أو الأعمدة العامة مع شرط Operated
      try {
        allStations = await fetchChunks("public_stations_view", PUBLIC_STATION_COLUMNS, false);
      } catch {
        try {
          allStations = await fetchChunks("public_stations_view", PUBLIC_STATION_COLUMNS_LEGACY, false);
        } catch {
          allStations = await fetchChunks("stations", PUBLIC_STATION_COLUMNS_LEGACY, true);
        }
      }
    }

    // إثراء المنطقة الإدارية تلقائياً في حال عدم توفرها في السجل
    allStations = allStations.map((s) => ({
      ...s,
      administrative_region:
        s.administrative_region || inferAdminRegion(s.region, Number(s.latitude), Number(s.longitude)),
    }));

    // حفظ البيانات في الكاش المحلي للاسترجاع الفوري
    if (typeof window !== 'undefined' && allStations.length > 0) {
      try {
        localStorage.setItem(cacheKey, JSON.stringify({
          timestamp: Date.now(),
          data: allStations
        }));
      } catch (e) {
        console.warn('Could not cache stations in localStorage:', e);
      }
    }

    return allStations;
  } catch (error) {
    console.error("Error in fetchStations:", error);
    const fallback = getCachedStations();
    if (fallback && !isAdminMode) return fallback;
    throw error;
  }
};

/**
 * Fetch stations by region (Customer Public View - Isolated)
 */
export const fetchStationsByRegion = async (region: string): Promise<GasStation[]> => {
  try {
    try {
      const { data, error } = await (supabase as any)
        .from("public_stations_view")
        .select(PUBLIC_STATION_COLUMNS)
        .eq("region", region);

      if (!error && data) return data as GasStation[];
    } catch {
      // fallback to stations with public columns + Operated filter
    }

    const { data, error } = await supabase
      .from("stations")
      .select(PUBLIC_STATION_COLUMNS)
      .eq("region", region)
      .or("status.eq.Operated,status.eq.active,status.is.null");

    if (error) {
      console.error("Error fetching stations by region:", error);
      throw error;
    }

    return (data as GasStation[]) || [];
  } catch (error) {
    console.error("Error in fetchStationsByRegion:", error);
    throw error;
  }
};

/**
 * Fetch a single station by ID
 */
export const fetchStationById = async (id: string): Promise<GasStation | null> => {
  try {
    const { data, error } = await supabase
      .from("stations")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      console.error("Error fetching station by id:", error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error("Error in fetchStationById:", error);
    throw error;
  }
};

/**
 * Create a new station
 */
export const createStation = async (station: Partial<GasStation>): Promise<GasStation> => {
  try {
    // Ensure required fields are present
    if (!station.name || !station.latitude || !station.longitude) {
      throw new Error("Station name, latitude and longitude are required");
    }

    // Validate data types
    if (typeof station.latitude !== 'number' || isNaN(station.latitude)) {
      throw new Error("Latitude must be a valid number");
    }
    if (typeof station.longitude !== 'number' || isNaN(station.longitude)) {
      throw new Error("Longitude must be a valid number");
    }

    console.log("Creating new station:", {
      name: station.name,
      region: station.region || '',
      latitude: station.latitude,
      longitude: station.longitude
    });

    // تحضير بيانات المحطة
    const stationData = {
      name: station.name,
      region: station.region || '',
      sub_region: station.sub_region || '',
      latitude: station.latitude,
      longitude: station.longitude,
      fuel_types: station.fuel_types || '',
      additional_info: station.additional_info || '',
      heading: station.heading || 0,
      status: station.status || 'active'
    };

    console.log("About to insert station with data:", JSON.stringify(stationData));

    // Try with our specialized direct insertion function to bypass RLS issues
    try {
      // Method 1: Try direct insertion using insertStationDirect
      console.log("Attempting to add station using insertStationDirect");
      const result = await insertStationDirect(stationData);
      console.log("Station created successfully with direct method:", result);
      return result;
    } catch (directError) {
      console.error("Direct insertion failed:", directError);

      // Method 2: Try with regular approach as a last resort
      console.log("Trying method 2: standard Supabase client as last resort");
      try {
        // Try using simpler data structure
        const simplifiedData = {
          name: stationData.name,
          region: stationData.region,
          latitude: stationData.latitude,
          longitude: stationData.longitude
        };

        const { data, error } = await supabase
          .from("stations")
          .insert([simplifiedData])
          .select()
          .single();

        if (error) {
          console.error("Error creating station with standard client:", error);
          throw error;
        }

        if (!data || !data.id) {
          throw new Error("Failed to create station - no data returned from database");
        }

        console.log("Station created successfully with standard client:", data);

        // If we have additional data, update the record in a separate call
        if (data.id && (stationData.sub_region || stationData.fuel_types || stationData.additional_info)) {
          const updateData: any = {};
          if (stationData.sub_region) updateData.sub_region = stationData.sub_region;
          if (stationData.fuel_types) updateData.fuel_types = stationData.fuel_types;
          if (stationData.additional_info) updateData.additional_info = stationData.additional_info;

          try {
            const { data: updatedData, error: updateError } = await supabase
              .from('stations')
              .update(updateData)
              .eq('id', data.id)
              .select()
              .single();

            if (updateError) {
              console.error("Failed to update with additional data:", updateError);
              return data; // Return original data even if update fails
            }

            return updatedData;
          } catch (updateError) {
            console.error("Error updating additional data:", updateError);
            return data; // Return original data if update fails
          }
        }

        return data;
      } catch (standardError) {
        console.error("All insertion methods failed:", standardError);
        throw standardError;
      }
    }
  } catch (error) {
    console.error("Error in createStation:", error);
    throw error;
  }
};

/**
 * Add station - alias for createStation for backward compatibility
 */
export const addStation = async (station: Partial<GasStation>, skipDuplicateCheck?: boolean): Promise<GasStation> => {
  try {
    // If skipDuplicateCheck is true, bypass duplicate check
    if (skipDuplicateCheck) {
      return await createStation(station);
    }

    // Check for duplicates before adding
    if (station.name && station.latitude && station.longitude) {
      const duplicateCheck = await checkDuplicateStation(station.name, station.latitude, station.longitude);
      if (duplicateCheck.isDuplicate) {
        throw new Error(`Duplicate station found: ${duplicateCheck.duplicateType}`);
      }
    }

    return await createStation(station);
  } catch (error) {
    console.error("Error in addStation:", error);
    throw error;
  }
};

/**
 * Update a station
 */
export const updateStation = async (stationId: string, stationData: any): Promise<GasStation> => {
  try {
    console.log('Updating station with ID:', stationId, 'Data:', stationData);

    // Ensure we have an ID
    if (!stationId) {
      throw new Error("ID المحطة مطلوب للتحديث");
    }

    // Method 1: Try using RPC function update_station (SECURITY DEFINER bypasses RLS)
    try {
      // Ensure data types are correct for the RPC
      const rpcData = {
        name: stationData.name,
        administrative_region:
          stationData.administrative_region ||
          inferAdminRegion(stationData.region, stationData.latitude, stationData.longitude),
        region: stationData.region,
        sub_region: stationData.sub_region,
        latitude: stationData.latitude !== undefined ? Number(stationData.latitude) : undefined,
        longitude: stationData.longitude !== undefined ? Number(stationData.longitude) : undefined,
        fuel_types: stationData.fuel_types,
        additional_info: stationData.additional_info,
        heading: stationData.heading !== undefined ? Number(stationData.heading) : undefined,
        status: stationData.status
      };

      console.log('Attempting RPC update with standardized parameters');
      const { data, error } = await supabase.rpc('update_station', {
        p_station_id: stationId,
        p_station_data: rpcData
      });

      if (error) {
        console.warn('RPC update_station failed:', error);
        throw error;
      }

      // RPC returns SETOF stations, so it's usually an array or single row depending on execution
      const updatedRow = Array.isArray(data) ? data[0] : data;

      if (updatedRow) {
        console.log('Station updated successfully via RPC:', updatedRow);
        return updatedRow;
      }

      throw new Error("RPC returned no data after update");
    } catch (rpcError) {
      console.warn('RPC update failed, falling back to direct update:', rpcError);

      // Method 2: Direct update via Supabase Client (subject to RLS)
      const updatePayload: any = { ...stationData };
      delete updatePayload.id; // Don't try to update the ID
      updatePayload.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from('stations')
        .update(updatePayload)
        .eq('id', stationId)
        .select()
        .single();

      if (error) {
        console.error('Direct update failed:', error);

        // Final fallback: Use adminSupabase if available (this assumes it has service role)
        if (adminSupabase) {
          console.log('Attempting final fallback using adminSupabase');
          const { data: adminData, error: adminError } = await adminSupabase
            .from('stations')
            .update(updatePayload)
            .eq('id', stationId)
            .select()
            .single();

          if (!adminError && adminData) {
            return adminData as GasStation;
          }
        }

        throw error;
      }

      console.log('Station updated successfully via direct method:', data);
      clearStationsCache();
      return data as GasStation;
    }
  } catch (error) {
    console.error('Final error in updateStation:', error);
    throw error;
  }
};

/**
 * Inline quick update for operation_type or status directly from StationsTable.
 * Falls back to storing operation_type inside additional_info JSON if the DB column isn't created yet.
 */
export const updateStationFieldInline = async (
  stationId: string,
  field: "operation_type" | "status",
  value: string,
  currentAdditionalInfo?: unknown
): Promise<Partial<GasStation>> => {
  const client = adminSupabase || supabase;
  const now = new Date().toISOString();

  const { error } = await (client as any)
    .from("stations")
    .update({ [field]: value, updated_at: now })
    .eq("id", stationId);

  if (error) {
    if (field === "operation_type") {
      const info = parseStationAdditionalInfo(currentAdditionalInfo);
      const updatedInfo = JSON.stringify({ ...info, operation_type: value });
      const { error: infoError } = await client
        .from("stations")
        .update({ additional_info: updatedInfo, updated_at: now })
        .eq("id", stationId);
      if (infoError) throw infoError;
      clearStationsCache();
      return { operation_type: value, additional_info: updatedInfo };
    }
    throw error;
  }

  clearStationsCache();
  return { [field]: value };
};

/**
 * Delete a station - requires approval code for non-owners
 */
export const deleteStation = async (id: string, approvalCode?: string, supervisorId?: string): Promise<void> => {
  try {
    if (!id || id.trim() === '') {
      throw new Error("معرف المحطة غير صالح");
    }

    console.log(`Initial deletion check for station ID: ${id}`);

    // Verification of permissions
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      throw new Error("يجب تسجيل الدخول لحذف المحطة");
    }

    const { data: userData, error: userError } = await supabase
      .from('admin_users')
      .select('role')
      .eq('id', session.user.id)
      .single();

    if (userError || !userData) {
      throw new Error("فشل في التحقق من صلاحيات المستخدم");
    }

    // Role-based authorization
    if (userData.role !== 'owner') {
      if (!approvalCode) {
        throw new Error("APPROVAL_REQUIRED");
      }

      const cleanCode = approvalCode.trim().toUpperCase();

      // Approval code validation using UserActivityService
      const { userActivityService } = await import("./userActivityService");

      // فحص أمني: هل تم استخدام الكود من قبل نفس المستخدم في آخر 60 ثانية (تفادي خطأ الاستهلاك المزدوج)
      let alreadyConsumed = false;
      const { data: codeData } = await supabase
        .from('supervisor_approval_codes')
        .select('id, used_count, max_uses')
        .eq('code', cleanCode)
        .maybeSingle();

      if (codeData) {
        const { data: recentUsage } = await supabase
          .from('approval_code_usage')
          .select('id, used_at')
          .eq('code_id', codeData.id)
          .eq('used_by', session.user.id)
          .order('used_at', { ascending: false })
          .limit(1);

        if (recentUsage && recentUsage.length > 0) {
          const diffMs = Date.now() - new Date(recentUsage[0].used_at).getTime();
          if (diffMs < 60000) {
            alreadyConsumed = true;
            console.log(`Approval code ${cleanCode} was verified and consumed for this user ${Math.round(diffMs / 1000)}s ago.`);
          }
        }
      }

      if (!alreadyConsumed) {
        // فحص الصلاحية بمرونة تدعم STATION_DELETE و DELETE_STATION و ANY
        const isValid = await userActivityService.validateApprovalCode(
          cleanCode,
          'STATION_DELETE',
          session.user.id,
          userData.role === 'owner' ? session.user.id : undefined
        );

        if (!isValid) {
          throw new Error("رقم الاعتماد غير صحيح أو منتهي الصلاحية أو مخصص لإجراء آخر");
        }

        // استهلاك الكود
        const result = await userActivityService.useApprovalCode(
          cleanCode,
          'STATION_DELETE',
          session.user.id,
          supervisorId || (userData.role === 'owner' ? session.user.id : undefined)
        );

        if (!result.success) {
          console.warn("Notice on consuming approval code:", result.message);
        }
      }

      console.log(`Approval code ${cleanCode} successfully accepted for deletion.`);
    }

    // Fetch station name for logging before deletion
    const { data: stationInfo } = await supabase
      .from("stations")
      .select("name")
      .eq("id", id)
      .single();

    const stationName = stationInfo?.name || "Unknown Station";

    // CORE CHANGE: Use delete_station RPC (SECURITY DEFINER)
    console.log("Executing deletion via RPC...");
    const { error: rpcError } = await supabase.rpc('delete_station', {
      p_station_id: id
    });

    if (rpcError) {
      console.warn("RPC delete_station failed, attempting direct delete as fallback", rpcError);

      const { error: directError } = await supabase
        .from("stations")
        .delete()
        .eq("id", id);

      if (directError) {
        console.error("Direct deletion also failed:", directError);
        throw directError;
      }
    }

    // Verify deletion (Supabase often returns success even if 0 rows deleted)
    const { data: verifyData } = await supabase
      .from("stations")
      .select("id")
      .eq("id", id)
      .maybeSingle();

    if (verifyData) {
      throw new Error("فشل حذف المحطة من قاعدة البيانات. يرجى التحقق من الصلاحيات.");
    }

    // Log activity
    try {
      await supabase.from('user_activities').insert({
        user_id: session.user.id,
        action_type: 'DELETE_STATION',
        target_type: 'STATION',
        target_id: id,
        target_name: stationName,
        description: `حذف محطة: ${stationName}`,
        approved_by: userData.role === 'owner' ? session.user.id : null,
        approval_code: userData.role !== 'owner' ? approvalCode : null,
        created_at: new Date().toISOString()
      });
    } catch (e) {
      console.warn("Failed to log activity, but deletion succeeded", e);
    }

    console.log(`Successfully deleted station: ${stationName} (${id})`);
    clearStationsCache();
  } catch (error) {
    console.error("Error in deleteStation:", error);
    throw error;
  }
};

/**
 * Fetch nearest stations based on latitude and longitude
 */
export const fetchNearestStations = async (
  latitude: number,
  longitude: number,
  limit = 5,
  maxDistance = 50000, // 50 km in meters
  userHeading?: number // زاوية اتجاه حركة العميل بالدرجات (0 - 360)
): Promise<GasStation[]> => {
  try {
    console.log(`Finding stations near: ${latitude}, ${longitude}, userHeading: ${userHeading ?? 'none'}, limit: ${limit}`);

    // دالة مساعدة لمعالجة وحساب المسافة والاتجاه للمحطة
    const processStations = (stationsList: any[]): GasStation[] => {
      const results: GasStation[] = stationsList.map((station) => {
        const distance = calculateDistance(
          latitude,
          longitude,
          station.latitude,
          station.longitude
        );

        const stationHeading = station.heading !== undefined && station.heading !== null
          ? Number(station.heading)
          : undefined;

        let isOpposite = false;
        let angleDiff: number | undefined = undefined;

        // إذا كان اتجاه حركة العميل معروفاً واتجاه المحطة معروفاً:
        // نحدد ما إذا كانت المحطة في نفس الاتجاه أو في المسار المقابل (بعكس الاتجاه)
        if (
          userHeading !== undefined &&
          userHeading !== null &&
          !isNaN(userHeading) &&
          stationHeading !== undefined &&
          !isNaN(stationHeading)
        ) {
          angleDiff = Math.round(getAngleDifference(userHeading, stationHeading));
          isOpposite = isOppositeHeading(userHeading, stationHeading);
        }

        const cardinal = stationHeading !== undefined ? getHeadingCardinal(stationHeading).ar : undefined;

        return {
          ...station,
          heading: stationHeading,
          distance_meters: Math.round(distance * 1000), // بالأمتار
          is_opposite_direction: isOpposite,
          heading_difference: angleDiff,
          road_bearing_cardinal: cardinal,
        };
      });

      // خوارزمية الترتيب الذكي للأولوية:
      // إذا كان اتجاه العميل محدداً، تُعطى الأولوية للمحطات الواقعة في نفس اتجاه السير
      results.sort((a, b) => {
        if (userHeading !== undefined && userHeading !== null && !isNaN(userHeading)) {
          // إذا كانت إحداهما في نفس الاتجاه والأخرى في الاتجاه المعاكس:
          if (a.is_opposite_direction !== b.is_opposite_direction) {
            return a.is_opposite_direction ? 1 : -1;
          }
        }
        return (a.distance_meters || 0) - (b.distance_meters || 0);
      });

      return results.filter((s) => (s.distance_meters || 0) <= maxDistance);
    };

    // جلب المحطات العامة للعملاء فقط (Operated فقط وبدون operation_type)
    let publicRows: any[] | null = null;
    try {
      const { data, error } = await (supabase as any)
        .from('public_stations_view')
        .select(PUBLIC_STATION_COLUMNS);
      if (!error && data) {
        publicRows = data;
      }
    } catch {
      // fallback below
    }

    if (!publicRows) {
      const { data, error } = await supabase
        .from('stations')
        .select(PUBLIC_STATION_COLUMNS)
        .or('status.eq.Operated,status.eq.active,status.is.null');

      if (error) {
        throw error;
      }
      publicRows = data;
    }

    if (publicRows && publicRows.length > 0) {
      const processed = processStations(publicRows);
      return processed.slice(0, limit);
    }

    return [];
  } catch (error) {
    console.error("Error in fetchNearestStations:", error);
    throw error;
  }
};

/**
 * Check for duplicate stations
 */
export const checkDuplicateStation = async (
  name: string,
  latitude: number,
  longitude: number,
  heading?: number
): Promise<{ isDuplicate: boolean; duplicateStation?: GasStation; duplicateType?: 'name' | 'location' }> => {
  try {
    // Check for exact name match
    const { data: nameMatch, error: nameError } = await supabase
      .from("stations")
      .select("id, name, latitude, longitude, heading, status")
      .eq("name", name)
      .neq("status", "deleted")
      .maybeSingle();

    if (nameError) {
      console.error("Error checking duplicate name:", nameError);
      throw nameError;
    }

    if (nameMatch) {
      return {
        isDuplicate: true,
        duplicateStation: nameMatch as GasStation,
        duplicateType: 'name'
      };
    }

    // Get nearby stations within 100 meters using manual calculation
    const { data: allStations, error: locationError } = await supabase
      .from('stations')
      .select('id, name, latitude, longitude, heading, status')
      .neq('status', 'deleted');

    if (locationError) {
      console.error("Error checking nearby stations:", locationError);
      throw locationError;
    }

    if (allStations && allStations.length > 0) {
      const currentHeading = heading || 0;

      // Find stations within 100 meters with similar heading
      const nearbyDuplicate = allStations.find(station => {
        const distance = calculateDistance(
          latitude,
          longitude,
          station.latitude,
          station.longitude
        );

        const isNearby = (distance * 1000) < 100;
        if (!isNearby) return false;

        // Compare headings
        const otherHeading = station.heading || 0;
        let angleDiff = Math.abs(currentHeading - otherHeading);
        if (angleDiff > 180) {
          angleDiff = 360 - angleDiff;
        }

        // Only duplicate if heading difference is less than 30 degrees
        return angleDiff < 30;
      });

      if (nearbyDuplicate) {
        return {
          isDuplicate: true,
          duplicateStation: nearbyDuplicate as GasStation,
          duplicateType: 'location'
        };
      }
    }

    return { isDuplicate: false };
  } catch (error) {
    console.error("Error in checkDuplicateStation:", error);
    throw error;
  }
};

/**
 * Helper to normalize Arabic text for robust duplicate comparison
 */
const normalizeArabicText = (str: string): string => {
  return (str || '')
    .replace(/[\u064B-\u065F]/g, '') // Remove tashkeel/diacritics
    .replace(/[إأآا]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
};

/**
 * Check for real duplicate stations count
 * Checks both database RPC and comprehensive local matching (Name + Proximity)
 */
export const getRealDuplicateCount = async (): Promise<number> => {
  try {
    // 1. First attempt RPC
    const { data, error } = await supabase.rpc('get_duplicate_stations_count');
    if (!error && data !== null && Number(data) > 0) {
      return Number(data);
    }
  } catch (error) {
    console.warn("RPC get_duplicate_stations_count failed or returned 0, checking database records directly...");
  }

  // 2. Direct computation if RPC returned 0 or errored
  try {
    const { data: stations, error: fetchErr } = await supabase
      .from('stations')
      .select('id, name, latitude, longitude, heading, status')
      .neq('status', 'deleted')
      .limit(2000);

    if (fetchErr || !stations) return 0;

    const duplicateMap = await checkDuplicateStationsInList(stations as any);
    let count = 0;
    duplicateMap.forEach(dups => {
      if (dups.length > 0) count++;
    });
    return count;
  } catch (err) {
    console.error("Error computing real duplicate count:", err);
    return 0;
  }
};

/**
 * Check for duplicate stations in a list using comprehensive logic:
 * 1. Normalized Arabic Name Match (Identical Station Names)
 * 2. Close Geographic Proximity (< 100 meters)
 * 3. Directional Proximity (50m/25° or 120m/15°)
 * Returns a Map of StationID -> Array of IDs of its duplicates
 */
export const checkDuplicateStationsInList = async (
  stations: GasStation[]
): Promise<Map<string, string[]>> => {
  const duplicatePairsMap = new Map<string, string[]>();

  try {
    // First initialize all stations to empty array
    stations.forEach(station => {
      duplicatePairsMap.set(station.id, []);
    });

    for (let i = 0; i < stations.length; i++) {
      const s1 = stations[i];
      if (s1.status === 'deleted') continue;

      const normName1 = normalizeArabicText(s1.name);

      for (let j = 0; j < stations.length; j++) {
        if (i === j) continue;
        const s2 = stations[j];
        if (s2.status === 'deleted') continue;

        const normName2 = normalizeArabicText(s2.name);
        let isDuplicate = false;

        // Criteria 1: Exact / Normalized Arabic Name Match
        if (normName1.length >= 3 && normName1 === normName2) {
          isDuplicate = true;
        }

        // Criteria 2 & 3: Geographic proximity and heading
        if (!isDuplicate && s1.latitude && s1.longitude && s2.latitude && s2.longitude) {
          const distKm = calculateDistance(s1.latitude, s1.longitude, s2.latitude, s2.longitude);
          const distM = distKm * 1000;

          if (distM < 100) {
            // Very close proximity (< 100 meters) is considered duplicate
            isDuplicate = true;
          } else if (distM <= 120) {
            const h1 = s1.heading || 0;
            const h2 = s2.heading || 0;
            let angleDiff = Math.abs(h1 - h2);
            if (angleDiff > 180) angleDiff = 360 - angleDiff;

            if (distM < 50 && angleDiff < 25) {
              isDuplicate = true;
            } else if (distM <= 120 && angleDiff < 15) {
              isDuplicate = true;
            }
          }
        }

        if (isDuplicate) {
          const current = duplicatePairsMap.get(s1.id) || [];
          if (!current.includes(s2.id)) {
            duplicatePairsMap.set(s1.id, [...current, s2.id]);
          }
        }
      }
    }

    return duplicatePairsMap;
  } catch (error) {
    console.error("Error checking duplicates in list:", error);
    throw error;
  }
};


/**
 * Delete duplicate stations
 * Keeps the oldest station in each geographic cluster and deletes the rest
 */
export const deleteDuplicateStations = async (
  stations: GasStation[]
): Promise<{ deleted: number; remainingStations: GasStation[] }> => {
  try {
    console.log("Identifying duplicates for bulk deletion...");
    const duplicateMap = await checkDuplicateStationsInList(stations);

    const idsToDelete = new Set<string>();
    const processedIds = new Set<string>();

    // Sort stations by created_at to keep the oldest one
    const sortedStations = [...stations].sort((a, b) => {
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateA - dateB;
    });

    for (const station of sortedStations) {
      if (processedIds.has(station.id)) continue;

      const twins = duplicateMap.get(station.id);
      if (twins && twins.length > 0) {
        // This is a cluster leader (oldest)
        processedIds.add(station.id);

        // Mark all twins for deletion
        twins.forEach(twinId => {
          if (!processedIds.has(twinId)) {
            idsToDelete.add(twinId);
            processedIds.add(twinId);
          }
        });
      }
    }

    const duplicateIds = Array.from(idsToDelete);

    if (duplicateIds.length === 0) {
      console.log("No duplicates found to delete.");
      return { deleted: 0, remainingStations: stations };
    }

    console.log(`Attempting to delete ${duplicateIds.length} duplicate stations...`);

    let deletedCount = 0;
    // Process in batches or one by one to avoid timeouts and permit granular handling
    for (const id of duplicateIds) {
      try {
        console.log(`Deleting duplicate station ID: ${id}`);
        const { error } = await supabase.rpc('delete_station', {
          p_station_id: id
        });

        if (!error) {
          deletedCount++;
        } else {
          console.warn(`RPC delete failed for ${id}, trying direct delete:`, error);
          const { error: directError } = await supabase
            .from("stations")
            .delete()
            .eq("id", id);
          if (!directError) deletedCount++;
        }
      } catch (err) {
        console.error(`Error deleting station ${id}:`, err);
      }
    }

    console.log(`Bulk deletion finished. Successfully deleted ${deletedCount} of ${duplicateIds.length} stations.`);

    const remainingStations = stations.filter(s => !idsToDelete.has(s.id));
    clearStationsCache();
    return {
      deleted: deletedCount,
      remainingStations
    };
  } catch (error) {
    console.error("Error in deleteDuplicateStations:", error);
    throw error;
  }
};

/**
 * Helper function to calculate distance between two points in km
 */
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c; // Distance in km
  return distance;
};

const deg2rad = (deg: number): number => {
  return deg * (Math.PI / 180);
};

/**
 * Authentication related functions
 */

/**
 * Check admin status
 */
export const checkAdminStatus = async (): Promise<{ isAuthenticated: boolean; user: any }> => {
  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      console.error("Error checking admin status:", error);
      return { isAuthenticated: false, user: null };
    }

    if (!data.session) {
      return { isAuthenticated: false, user: null };
    }

    return {
      isAuthenticated: true,
      user: data.session.user
    };
  } catch (error) {
    console.error("Error in checkAdminStatus:", error);
    return { isAuthenticated: false, user: null };
  }
};

/**
 * Admin logout
 */
export const adminLogout = async (): Promise<boolean> => {
  try {
    // استخدام sessionManager للتنظيف الآمن
    const sessionManager = await import("@/utils/sessionManager");
    await sessionManager.default.logoutAndCleanup();

    return true;
  } catch (error) {
    console.error("Error in adminLogout:", error);
    throw error;
  }
};
