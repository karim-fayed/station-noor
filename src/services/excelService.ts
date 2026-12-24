

import { GasStation } from '@/types/station';
import { supabase } from '@/integrations/supabase/client';
import { addStation } from './stationService';
import { normalizeOperationStatus, normalizeOperationType, OperationStatus, OperationType } from '@/constants/stationConstants';
import { inferAdminRegion } from '@/constants/saudiHierarchy';
import { isValidExcelFile, readExcelSecurely } from '@/utils/secureExcel';
import { isShortGoogleMapsUrl, parseLocationInput } from '@/utils/locationParser';

export interface ExcelPreviewRow {
  rowIndex: number;
  name: string;
  administrative_region?: string;
  region: string;
  sub_region: string;
  latitude: number | null;
  longitude: number | null;
  map_link: string;
  fuel_types: string;
  operation_type?: OperationType;
  status?: OperationStatus;
  additional_info: string;
  extractionStatus: 'success' | 'error';
  extractionMessage: string;
}

const getFirstColumnValue = (row: Record<string, any>, keys: string[]): string => {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
      return String(row[key]).trim();
    }
  }
  return '';
};

const isValidLatLng = (lat: number | null, lng: number | null): boolean =>
  typeof lat === 'number' &&
  typeof lng === 'number' &&
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180 &&
  !(lat === 0 && lng === 0);

/**
 * تصدير محطات الوقود إلى ملف Excel
 */
export const exportStationsToExcel = async (stations: GasStation[]): Promise<void> => {
  try {
    const XLSX = await import('xlsx');
    // تحويل البيانات إلى تنسيق مناسب للتصدير
    const data = stations.map(station => ({
      'الاسم': station.name,
      'المنطقة الإدارية': station.administrative_region || inferAdminRegion(station.region, station.latitude, station.longitude) || '',
      'المنطقة': station.region,
      'الموقع الفرعي': station.sub_region,
      'خط العرض': station.latitude,
      'خط الطول': station.longitude,
      'أنواع الوقود': station.fuel_types || '',
      'نوع التشغيل': normalizeOperationType(station.operation_type, station.additional_info) || '',
      'حالة التشغيل': normalizeOperationStatus(station.status, station.additional_info) || '',
      'معلومات إضافية': station.additional_info || ''
    }));

    // إنشاء workbook جديد
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);

    // إضافة ورقة العمل إلى الملف
    XLSX.utils.book_append_sheet(wb, ws, "محطات الوقود");

    // تحميل الملف
    XLSX.writeFile(wb, "محطات_نور.xlsx");
  } catch (error) {
    console.error("خطأ في تصدير البيانات:", error);
    throw error;
  }
};

/**
 * استيراد محطات الوقود من ملف Excel
 * @param file ملف Excel المراد استيراده
 * @param skipDuplicateCheck تجاوز التحقق من المحطات المكررة
 * @returns نتائج الاستيراد مع عدد المحطات التي تم إضافتها وأي أخطاء
 */
export const importStationsFromExcel = async (
  file: File,
  skipDuplicateCheck: boolean = false,
  hasHeaderRow: boolean = true
): Promise<{ success: number; failed: number; errors: string[] }> => {
  console.log(`بدء استيراد المحطات من Excel مع تجاوز التحقق: ${skipDuplicateCheck}`);
  try {
    if (!isValidExcelFile(file.name)) {
      throw new Error("نوع الملف غير مدعوم. يرجى استخدام ملف Excel (.xlsx, .xls, .csv)");
    }

    const MAX_EXCEL_SIZE = 10 * 1024 * 1024; // 10MB max to prevent memory DoS
    if (file.size > MAX_EXCEL_SIZE) {
      throw new Error("حجم ملف Excel يتجاوز الحد الأقصى المسموح به (10 ميجابايت)");
    }

    const result = { success: 0, failed: 0, errors: [] as string[] };

    // قراءة الملف
    const reader = new FileReader();

    // انتظار تحميل الملف
    const fileData = await new Promise<ArrayBuffer>((resolve, reject) => {
      reader.onload = (e) => {
        if (e.target?.result) {
          resolve(e.target.result as ArrayBuffer);
        } else {
          reject(new Error("فشل في قراءة الملف"));
        }
      };
      reader.onerror = (e) => reject(e);
      reader.readAsArrayBuffer(file);
    });

    // تحليل ملف Excel بخيارات آمنة (تعطيل الصيغ والماكرو وHTML)
    const XLSX = await import('xlsx');
    const wb = XLSX.read(fileData, {
      type: 'array',
      dense: true,
      cellFormula: false,
      cellHTML: false,
      bookVBA: false,
      bookDeps: false,
      WTF: false,
    });
    const wsname = wb.SheetNames[0];
    const ws = wb.Sheets[wsname];

    // تحويل إلى مصفوفة من الكائنات
    let rawData: Record<string, any>[];

    if (hasHeaderRow) {
      // استخدام الصف الأول كأسماء أعمدة
      rawData = XLSX.utils.sheet_to_json<Record<string, any>>(ws);
    } else {
      // إنشاء أسماء أعمدة افتراضية
      rawData = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { header: ['الاسم (إلزامي)', 'المنطقة (إلزامي)', 'الموقع الفرعي (إلزامي)', 'خط العرض (إلزامي)', 'خط الطول (إلزامي)', 'أنواع الوقود (اختياري)', 'معلومات إضافية (اختياري)'] });
    }

    // طباعة عدد الصفوف المستوردة للتشخيص
    console.log(`تم استيراد ${rawData.length} صف من ملف Excel`);
    console.log(`أسماء الأعمدة: ${Object.keys(rawData[0] || {}).join(', ')}`);

    // التحقق من صحة الهيئة المتوقعة للبيانات
    // استخدام Promise.all لمعالجة الصفوف بشكل متوازي بدلاً من متسلسل
    // تقسيم المعالجة إلى مجموعات صغيرة لتجنب الضغط على الخادم
    const batchSize = 5; // تقليل حجم المجموعة إلى 5 بدلاً من 10
    const batches = [];

    console.log(`تقسيم ${rawData.length} محطة إلى مجموعات بحجم ${batchSize}`);

    for (let i = 0; i < rawData.length; i += batchSize) {
      const batch = rawData.slice(i, i + batchSize);
      batches.push(batch);
    }

    console.log(`تم إنشاء ${batches.length} مجموعة للمعالجة`);

    // معالجة كل مجموعة على حدة
    for (const batch of batches) {
      const batchPromises = batch.map(async (row, index) => {
        try {
          // طباعة بيانات الصف للتشخيص
          console.log(`بيانات الصف ${index + 1}:`, JSON.stringify(row));

          // استخراج البيانات وتحويلها إلى الهيكل المطلوب
          const station: Omit<GasStation, "id"> = {
            name: row['الاسم'] || row['الاسم (إلزامي)'] || row['name'] || row['Station Name'] || row['station_name'] || "",
            region: row['المنطقة'] || row['المنطقة (إلزامي)'] || row['region'] || row['Region'] || "",
            sub_region: row['الموقع الفرعي'] || row['الموقع الفرعي (إلزامي)'] || row['sub_region'] || row['Sub Region'] || row['Location'] || "",
            latitude: parseFloat(String(row['خط العرض'] || row['خط العرض (إلزامي)'] || row['latitude'] || row['Latitude'] || 0)),
            longitude: parseFloat(String(row['خط الطول'] || row['خط الطول (إلزامي)'] || row['longitude'] || row['Longitude'] || 0)),
            fuel_types: row['أنواع الوقود'] || row['أنواع الوقود (اختياري)'] || row['fuel_types'] || row['Fuel Types'] || "",
            operation_type: normalizeOperationType(
              row['نوع التشغيل'] || row['نوع التشغيل (اختياري)'] || row['operation_type'] || row['Operation Type']
            ) || undefined,
            status: normalizeOperationStatus(
              row['حالة التشغيل'] || row['حالة التشغيل (اختياري)'] || row['الحالة'] || row['status'] || row['Status']
            ) || "Operated",
            additional_info: row['معلومات إضافية'] || row['معلومات إضافية (اختياري)'] || row['additional_info'] || row['Additional Info'] || ""
          };

          // طباعة البيانات المستخرجة للتشخيص
          console.log(`البيانات المستخرجة للمحطة ${index + 1}:`, JSON.stringify(station));

          // التحقق من صحة الإحداثيات
          if (isNaN(station.latitude) || isNaN(station.longitude) ||
            (station.latitude === 0 && station.longitude === 0)) {
            console.log(`إحداثيات غير صالحة للصف ${index + 1}: ${station.latitude}, ${station.longitude}`);

            // محاولة استخراج الإحداثيات من أعمدة أخرى محتملة
            const possibleLatColumns = ['lat', 'Lat', 'LAT', 'latitude', 'Latitude', 'LATITUDE'];
            const possibleLngColumns = ['lng', 'Lng', 'LNG', 'long', 'Long', 'LONG', 'longitude', 'Longitude', 'LONGITUDE'];

            for (const key of Object.keys(row)) {
              if (possibleLatColumns.some(col => key.includes(col)) && !isNaN(parseFloat(String(row[key])))) {
                station.latitude = parseFloat(String(row[key]));
                console.log(`تم العثور على خط العرض في العمود ${key}: ${station.latitude}`);
              }
              if (possibleLngColumns.some(col => key.includes(col)) && !isNaN(parseFloat(String(row[key])))) {
                station.longitude = parseFloat(String(row[key]));
                console.log(`تم العثور على خط الطول في العمود ${key}: ${station.longitude}`);
              }
            }
          }

          // التحقق من البيانات الإلزامية وإضافة قيم افتراضية إذا لزم الأمر
          let missingFields = [];

          // التحقق من الاسم (إجباري)
          if (!station.name || station.name.trim() === "") {
            missingFields.push("الاسم");
          }

          // التحقق من المنطقة (إجبارية)
          if (!station.region || station.region.trim() === "") {
            missingFields.push("المنطقة");
          }

          // التحقق من الموقع الفرعي (إجباري)
          if (!station.sub_region || station.sub_region.trim() === "") {
            missingFields.push("الموقع الفرعي");
          }

          // التحقق من الإحداثيات (إجبارية)
          if (isNaN(station.latitude) || station.latitude === 0) {
            missingFields.push("خط العرض");
          }

          if (isNaN(station.longitude) || station.longitude === 0) {
            missingFields.push("خط الطول");
          }

          // أنواع الوقود ومعلومات إضافية اختيارية، لا نتحقق منها

          if (missingFields.length > 0) {
            throw new Error(`بيانات غير مكتملة للمحطة: ${missingFields.join(", ")} غير موجودة أو غير صالحة`);
          }

          // إضافة المحطة مع تمرير خيار تجاوز التحقق من المحطات المكررة
          console.log(`محاولة إضافة محطة من Excel: ${station.name}, تجاوز التحقق: ${skipDuplicateCheck}`);
          try {
            const addedStation = await addStation(station, skipDuplicateCheck);
            console.log(`تمت إضافة المحطة بنجاح: ${station.name}, ID: ${addedStation.id}`);
            return { success: true, index };
          } catch (addError) {
            console.error(`فشل إضافة المحطة ${station.name}:`, addError);
            // تحسين رسالة الخطأ
            let errorMessage = (addError as Error).message;
            if (errorMessage.includes('JSON object requested, multiple (or no) rows returned')) {
              errorMessage = 'خطأ في قاعدة البيانات: تم إرجاع أكثر من صف أو لم يتم إرجاع أي صف';
            }
            throw new Error(errorMessage);
          }
        } catch (error) {
          return {
            success: false,
            index,
            error: `خطأ في الصف ${index + 1}: ${(error as Error).message}`
          };
        }
      });

      // انتظار اكتمال معالجة المجموعة الحالية
      const batchResults = await Promise.all(batchPromises);

      // تحديث النتائج
      batchResults.forEach(res => {
        if (res.success) {
          result.success++;
        } else {
          result.failed++;
          result.errors.push(res.error);
        }
      });

      // إضافة تأخير بين المجموعات لتجنب الضغط على الخادم
      if (batches.length > 1) {
        console.log(`انتظار قبل معالجة المجموعة التالية...`);
        await new Promise(resolve => setTimeout(resolve, 1000)); // زيادة التأخير إلى 1 ثانية
      }
    }

    return result;
  } catch (error) {
    console.error("خطأ في استيراد البيانات:", error);
    throw error;
  }
};

/**
 * تحليل ملف Excel واستخراج الإحداثيات (بما في ذلك روابط خرائط جوجل الطويلة والمختصرة على دفعات)
 * مع إرجاع جدول معاينة للتحقق قبل الحفظ
 */
export const parseAndResolveExcelStations = async (
  file: File,
  hasHeaderRow: boolean = true,
  onProgress?: (resolvedCount: number, totalShortLinks: number, percent: number) => void
): Promise<ExcelPreviewRow[]> => {
  const matrix = await readExcelSecurely(file);
  if (!matrix || matrix.length === 0) {
    throw new Error("ملف Excel فارغ");
  }

  let rawRows: Record<string, any>[] = [];
  if (hasHeaderRow) {
    const headers = (matrix[0] || []).map((h: any) => String(h ?? '').trim());
    rawRows = matrix.slice(1)
      .filter((r) => Array.isArray(r) && r.some((cell) => cell !== undefined && cell !== null && String(cell).trim() !== ''))
      .map((r) => {
        const obj: Record<string, any> = {};
        headers.forEach((h, idx) => {
          if (h) obj[h] = r[idx];
        });
        return obj;
      });
  } else {
    const defaultHeaders = [
      'الاسم (إلزامي)',
      'المنطقة (إلزامي)',
      'الموقع الفرعي (إلزامي)',
      'خط العرض (إلزامي)',
      'خط الطول (إلزامي)',
      'رابط الموقع',
      'أنواع الوقود (اختياري)',
      'معلومات إضافية (اختياري)',
    ];
    rawRows = matrix
      .filter((r) => Array.isArray(r) && r.some((cell) => cell !== undefined && cell !== null && String(cell).trim() !== ''))
      .map((r) => {
        const obj: Record<string, any> = {};
        defaultHeaders.forEach((h, idx) => {
          obj[h] = r[idx];
        });
        return obj;
      });
  }

  const previewRows: ExcelPreviewRow[] = rawRows.map((row, index) => {
    const name = getFirstColumnValue(row, ['الاسم', 'الاسم (إلزامي)', 'name', 'Station Name', 'station_name']);
    const administrative_region = getFirstColumnValue(row, ['المنطقة الإدارية', 'administrative_region', 'الإمارة', 'province', 'Province']);
    const region = getFirstColumnValue(row, ['المنطقة', 'المنطقة (إلزامي)', 'المدينة', 'المحافظة', 'region', 'Region', 'city', 'City']);
    const sub_region = getFirstColumnValue(row, ['الموقع الفرعي', 'الموقع الفرعي (إلزامي)', 'الحي', 'sub_region', 'Sub Region', 'Location']);
    const map_link = getFirstColumnValue(row, [
      'map_link',
      'رابط الموقع',
      'الرابط',
      'google_maps_url',
      'رابط خرائط جوجل',
      'link',
      'url',
      'Map Link',
      'Location Link',
    ]);
    const fuel_types = getFirstColumnValue(row, ['أنواع الوقود', 'أنواع الوقود (اختياري)', 'fuel_types', 'Fuel Types']);
    const additional_info = getFirstColumnValue(row, ['معلومات إضافية', 'معلومات إضافية (اختياري)', 'additional_info', 'Additional Info']);

    const rawLat = getFirstColumnValue(row, ['خط العرض', 'خط العرض (إلزامي)', 'latitude', 'Latitude', 'lat', 'Lat', 'LAT']);
    const rawLng = getFirstColumnValue(row, ['خط الطول', 'خط الطول (إلزامي)', 'longitude', 'Longitude', 'lng', 'Lng', 'LNG', 'long', 'Long']);

    let lat: number | null = rawLat ? parseFloat(rawLat) : null;
    let lng: number | null = rawLng ? parseFloat(rawLng) : null;
    if (lat !== null && Number.isNaN(lat)) lat = null;
    if (lng !== null && Number.isNaN(lng)) lng = null;

    let extractionStatus: 'success' | 'error' = 'error';
    let extractionMessage = '';

    // إذا كانت الإحداثيات فارغة وهناك رابط موقع، نحاول الاستخراج المحلي فوراً
    if (!isValidLatLng(lat, lng) && map_link) {
      const parsed = parseLocationInput(map_link);
      if (parsed) {
        lat = Number(parsed.lat.toFixed(6));
        lng = Number(parsed.lng.toFixed(6));
      }
    }

    if (isValidLatLng(lat, lng)) {
      extractionStatus = 'success';
      extractionMessage = map_link ? 'تم الاستخراج بنجاح' : 'إحداثيات مباشرة صالحة';
    } else if (map_link && isShortGoogleMapsUrl(map_link)) {
      extractionStatus = 'error';
      extractionMessage = 'بانتظار فك الرابط المختصر...';
    } else if (map_link) {
      extractionStatus = 'error';
      extractionMessage = 'رابط غير صالح / تعذر الاستخراج';
    } else {
      extractionStatus = 'error';
      extractionMessage = 'الإحداثيات أو رابط الموقع غير موجود';
    }

    return {
      rowIndex: index + 1,
      name,
      administrative_region: administrative_region || inferAdminRegion(region, lat, lng) || '',
      region,
      sub_region,
      latitude: lat,
      longitude: lng,
      map_link,
      fuel_types,
      operation_type:
        normalizeOperationType(
          getFirstColumnValue(row, ['نوع التشغيل', 'نوع التشغيل (اختياري)', 'operation_type', 'Operation Type'])
        ) || undefined,
      status:
        normalizeOperationStatus(
          getFirstColumnValue(row, ['حالة التشغيل', 'حالة التشغيل (اختياري)', 'الحالة', 'status', 'Status'])
        ) || 'Operated',
      additional_info,
      extractionStatus,
      extractionMessage,
    };
  });

  // جمع الصفوف التي تحتوي على روابط مختصرة ولم تُستخرج إحداثياتها بعد
  const shortLinkIndices = previewRows
    .map((r, idx) => (!isValidLatLng(r.latitude, r.longitude) && isShortGoogleMapsUrl(r.map_link) ? idx : -1))
    .filter((idx) => idx !== -1);

  const totalShort = shortLinkIndices.length;
  onProgress?.(0, totalShort, totalShort === 0 ? 100 : 10);

  if (totalShort > 0) {
    const batchSize = 5;
    let resolvedCount = 0;

    for (let i = 0; i < shortLinkIndices.length; i += batchSize) {
      const batch = shortLinkIndices.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (rowIdx) => {
          const item = previewRows[rowIdx];
          try {
            const { data, error } = await supabase.functions.invoke('resolve-map-link', {
              body: { url: item.map_link },
            });

            if (!error && data?.success && isValidLatLng(data.lat, data.lng)) {
              item.latitude = Number(Number(data.lat).toFixed(6));
              item.longitude = Number(Number(data.lng).toFixed(6));
              item.extractionStatus = 'success';
              item.extractionMessage = 'تم الاستخراج بنجاح';
            } else {
              item.extractionStatus = 'error';
              item.extractionMessage = 'رابط غير صالح / تعذر الاستخراج';
            }
          } catch {
            item.extractionStatus = 'error';
            item.extractionMessage = 'رابط غير صالح / تعذر الاستخراج';
          } finally {
            resolvedCount++;
          }
        })
      );

      const percent = Math.min(95, Math.round((resolvedCount / totalShort) * 90) + 10);
      onProgress?.(resolvedCount, totalShort, percent);
    }
  }

  // التحقق النهائي من الحقول الإلزامية لكل صف
  previewRows.forEach((item) => {
    const missing: string[] = [];
    if (!item.name.trim()) missing.push('الاسم');
    if (!item.region.trim()) missing.push('المنطقة');
    if (!item.sub_region.trim()) missing.push('الموقع الفرعي');

    if (missing.length > 0 && item.extractionStatus === 'success') {
      item.extractionStatus = 'error';
      item.extractionMessage = `حقول ناقصة: ${missing.join('، ')}`;
    }
  });

  onProgress?.(totalShort, totalShort, 100);
  return previewRows;
};

/**
 * حفظ صفوف المعاينة الصالحة في قاعدة البيانات Supabase
 */
export const savePreviewStationsToSupabase = async (
  rows: ExcelPreviewRow[],
  skipDuplicateCheck: boolean = true,
  onProgress?: (done: number, total: number) => void
): Promise<{ success: number; failed: number; errors: string[] }> => {
  const result = { success: 0, failed: 0, errors: [] as string[] };
  const batchSize = 5;
  let processed = 0;

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(async (item) => {
        try {
          if (!item.name.trim() || !item.region.trim() || !item.sub_region.trim() || !isValidLatLng(item.latitude, item.longitude)) {
            throw new Error(item.extractionMessage || 'بيانات غير مكتملة أو إحداثيات غير صالحة');
          }

          const station: Omit<GasStation, 'id'> = {
            name: item.name.trim(),
            administrative_region:
              item.administrative_region?.trim() ||
              inferAdminRegion(item.region, item.latitude, item.longitude) ||
              undefined,
            region: item.region.trim(),
            sub_region: item.sub_region.trim(),
            latitude: item.latitude!,
            longitude: item.longitude!,
            fuel_types: item.fuel_types,
            operation_type: item.operation_type,
            status: item.status || 'Operated',
            additional_info: item.additional_info,
          };

          await addStation(station, skipDuplicateCheck);
          return { success: true as const };
        } catch (err) {
          return {
            success: false as const,
            error: `صف ${item.rowIndex} (${item.name || 'بدون اسم'}): ${(err as Error).message}`,
          };
        }
      })
    );

    batchResults.forEach((res) => {
      processed++;
      if (res.success) {
        result.success++;
      } else {
        result.failed++;
        result.errors.push(res.error);
      }
    });

    onProgress?.(processed, rows.length);
  }

  return result;
};

/**
 * تنزيل قالب ملف Excel فارغ
 */
export const downloadExcelTemplate = async (): Promise<void> => {
  try {
    const XLSX = await import('xlsx');
    // إنشاء قالب فارغ مع أسماء الأعمدة وأمثلة (يتضمن عمود رابط الموقع map_link الاختياري)
    const template = [
      {
        'الاسم (إلزامي)': 'محطة نور الرياض',
        'المنطقة (إلزامي)': 'الرياض',
        'الموقع الفرعي (إلزامي)': 'حي النزهة',
        'خط العرض (إلزامي)': '24.7136',
        'خط الطول (إلزامي)': '46.6753',
        'رابط الموقع (map_link)': 'https://maps.google.com/?q=24.7136,46.6753',
        'أنواع الوقود (اختياري)': '91, 95, ديزل',
        'نوع التشغيل (اختياري)': 'COCO',
        'حالة التشغيل (اختياري)': 'Operated',
        'معلومات إضافية (اختياري)': 'مفتوحة 24 ساعة'
      },
      {
        'الاسم (إلزامي)': 'محطة نور جدة',
        'المنطقة (إلزامي)': 'جدة',
        'الموقع الفرعي (إلزامي)': 'حي الروضة',
        'خط العرض (إلزامي)': '',
        'خط الطول (إلزامي)': '',
        'رابط الموقع (map_link)': 'https://maps.app.goo.gl/example',
        'أنواع الوقود (اختياري)': '91, 95',
        'نوع التشغيل (اختياري)': 'Franchise',
        'حالة التشغيل (اختياري)': 'Under Construction',
        'معلومات إضافية (اختياري)': 'تحتوي على مطعم وسوبرماركت'
      },
      {
        'الاسم (إلزامي)': '',
        'المنطقة (إلزامي)': '',
        'الموقع الفرعي (إلزامي)': '',
        'خط العرض (إلزامي)': '',
        'خط الطول (إلزامي)': '',
        'رابط الموقع (map_link)': '',
        'أنواع الوقود (اختياري)': '',
        'نوع التشغيل (اختياري)': '',
        'حالة التشغيل (اختياري)': '',
        'معلومات إضافية (اختياري)': ''
      }
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(template);

    // إضافة ورقة العمل إلى الملف
    XLSX.utils.book_append_sheet(wb, ws, "قالب محطات الوقود");

    // إضافة تنسيق للخلايا
    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:G3');

    // تعيين عرض الأعمدة
    const wscols = [
      { wch: 25 }, // الاسم (إلزامي)
      { wch: 20 }, // المنطقة (إلزامي)
      { wch: 25 }, // الموقع الفرعي (إلزامي)
      { wch: 20 }, // خط العرض (إلزامي)
      { wch: 20 }, // خط الطول (إلزامي)
      { wch: 25 }, // أنواع الوقود (اختياري)
      { wch: 30 }, // معلومات إضافية (اختياري)
    ];
    ws['!cols'] = wscols;

    // تحميل الملف
    XLSX.writeFile(wb, "قالب_محطات_نور.xlsx");
  } catch (error) {
    console.error("خطأ في تنزيل القالب:", error);
    throw error;
  }
};
