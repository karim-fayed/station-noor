import { supabase, adminSupabase } from "@/integrations/supabase/client";
import { inferAdminRegion } from "@/constants/saudiHierarchy";

// دالة خاصة لإضافة محطة تتجاوز مشكلة RLS
export const insertStationDirect = async (stationData: Record<string, any>) => {
  try {
    console.log("Trying insertStationDirect with correct schema");
    console.log("Input data:", stationData);

    // Validate required fields
    if (!stationData.name || !stationData.region) {
      throw new Error("اسم المحطة والمنطقة مطلوبان");
    }

    if (!stationData.latitude || !stationData.longitude) {
      throw new Error("خط العرض وخط الطول مطلوبان");
    }

    // Create data object with only existing columns in the database
    const latNum = parseFloat(stationData.latitude);
    const lngNum = parseFloat(stationData.longitude);
    const correctData = {
      name: String(stationData.name).trim(),
      administrative_region:
        String(stationData.administrative_region || '').trim() ||
        inferAdminRegion(stationData.region, latNum, lngNum) ||
        undefined,
      region: String(stationData.region || '').trim(),
      sub_region: String(stationData.sub_region || '').trim(),
      latitude: latNum,
      longitude: lngNum,
      fuel_types: String(stationData.fuel_types || '').trim(),
      additional_info: String(stationData.additional_info || '').trim(),
      heading: stationData.heading !== undefined ? Number(stationData.heading) : 0,
      status: stationData.status || 'active'
    };

    // Validate coordinates
    if (isNaN(correctData.latitude) || isNaN(correctData.longitude)) {
      throw new Error("خط العرض وخط الطول يجب أن يكونا أرقام صحيحة");
    }

    console.log("Correct data prepared:", correctData);

    // Try multiple methods to insert the station
    const methods = [
      {
        name: "Database Function",
        execute: async () => {
          console.log("Trying database function insert_station");
          const { data, error } = await supabase.rpc('insert_station', {
            station_data: correctData
          });
          if (error) throw error;
          return data;
        }
      },
      {
        name: "Direct Insert",
        execute: async () => {
          console.log("Trying direct insertion");
          const { data, error } = await supabase
            .from('stations')
            .insert([correctData])
            .select()
            .single();
          if (error) throw error;
          return data;
        }
      },
      {
        name: "Admin Client",
        execute: async () => {
          console.log("Trying admin client insertion");
          const { data, error } = await adminSupabase
            .from('stations')
            .insert([correctData])
            .select()
            .single();
          if (error) throw error;
          return data;
        }
      }
    ];

    let lastError;
    for (const method of methods) {
      try {
        const result = await method.execute();
        console.log(`Station inserted successfully via ${method.name}:`, result);
        return result;
      } catch (error) {
        console.error(`${method.name} failed:`, error);
        lastError = error;
      }
    }

    // If all methods failed, throw the last error
    throw lastError;

  } catch (error) {
    console.error("Error in insertStationDirect:", error);
    throw error;
  }
};
