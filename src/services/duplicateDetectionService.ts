/**
 * خدمة كشف التكرار للمناطق
 * Duplicate Detection Service for Regions
 */

import { SaudiCity } from "@/types/station";
import { getCities } from "./cityService";

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  duplicateType: 'name' | 'location' | 'both' | 'none';
  existingRegion?: SaudiCity;
  similarity: number;
  message: string;
}

export interface RegionValidationResult {
  isValid: boolean;
  duplicates: DuplicateCheckResult[];
  warnings: string[];
  suggestions: string[];
}

/**
 * خدمة كشف التكرار للمناطق
 */
export class DuplicateDetectionService {

  // المسافة المسموحة بين المناطق (بالكيلومتر)
  private static readonly MIN_DISTANCE_KM = 5;

  // نسبة التشابه المسموحة في الأسماء
  private static readonly NAME_SIMILARITY_THRESHOLD = 0.8;

  /**
   * حساب المسافة بين نقطتين جغرافيتين (بالكيلومتر)
   */
  static calculateDistance(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number
  ): number {
    const R = 6371; // نصف قطر الأرض بالكيلومتر
    const dLat = this.toRadians(lat2 - lat1);
    const dLng = this.toRadians(lng2 - lng1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * تحويل الدرجات إلى راديان
   */
  private static toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * حساب نسبة التشابه بين نصين
   */
  private static calculateStringSimilarity(str1: string, str2: string): number {
    const s1 = str1.toLowerCase().trim();
    const s2 = str2.toLowerCase().trim();

    if (s1 === s2) return 1.0;

    // استخدام خوارزمية Levenshtein Distance
    const matrix = [];
    const len1 = s1.length;
    const len2 = s2.length;

    for (let i = 0; i <= len2; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= len1; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= len2; i++) {
      for (let j = 1; j <= len1; j++) {
        if (s2.charAt(i - 1) === s1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    const maxLen = Math.max(len1, len2);
    return maxLen === 0 ? 1.0 : (maxLen - matrix[len2][len1]) / maxLen;
  }

  /**
   * تطبيع الأسماء للمقارنة
   */
  private static normalizeText(text: string | undefined | null): string {
    if (!text || typeof text !== 'string') {
      return '';
    }

    return text
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ') // توحيد المسافات
      .replace(/[أإآ]/g, 'ا') // توحيد الألف
      .replace(/[ىي]/g, 'ي') // توحيد الياء
      .replace(/ة/g, 'ه') // توحيد التاء المربوطة
      .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ''); // إزالة الرموز
  }

  /**
   * فحص تكرار منطقة واحدة
   */
  static async checkSingleRegionDuplicate(
    newRegion: {
      nameAr: string;
      nameEn: string;
      latitude: number;
      longitude: number;
    },
    existingRegions?: SaudiCity[]
  ): Promise<DuplicateCheckResult> {

    try {
      // الحصول على المناطق الموجودة إذا لم يتم تمريرها
      const regions = existingRegions || await getCities();

      const normalizedNewNameAr = this.normalizeText(newRegion.nameAr);
      const normalizedNewNameEn = this.normalizeText(newRegion.nameEn);

      for (const existingRegion of regions) {
        const normalizedExistingNameAr = this.normalizeText(existingRegion.nameAr);
        const normalizedExistingNameEn = this.normalizeText(existingRegion.nameEn || '');

        // فحص تشابه الأسماء العربية
        const arabicSimilarity = this.calculateStringSimilarity(
          normalizedNewNameAr,
          normalizedExistingNameAr
        );

        // فحص تشابه الأسماء الإنجليزية
        const englishSimilarity = this.calculateStringSimilarity(
          normalizedNewNameEn,
          normalizedExistingNameEn
        );

        // فحص المسافة الجغرافية
        const distance = this.calculateDistance(
          newRegion.latitude,
          newRegion.longitude,
          existingRegion.latitude,
          existingRegion.longitude
        );

        // تحديد نوع التكرار - التركيز على الموقع الجغرافي حسب طلب المستخدم
        const isLocationDuplicate = distance <= this.MIN_DISTANCE_KM;
        const isNameDuplicate = arabicSimilarity >= this.NAME_SIMILARITY_THRESHOLD ||
          englishSimilarity >= this.NAME_SIMILARITY_THRESHOLD;

        // نعتبره تكراراً حقيقياً فقط إذا كان الموقع متطابقاً، أو إذا كان الاسم متطابقاً جداً مع موقع قريب
        if (isLocationDuplicate || (isNameDuplicate && distance < 50)) {
          let duplicateType: 'name' | 'location' | 'both' = isLocationDuplicate ?
            (isNameDuplicate ? 'both' : 'location') : 'name';

          let message = '';

          if (isLocationDuplicate && isNameDuplicate) {
            message = `منطقة مكررة: الاسم والموقع مشابهان للمنطقة "${existingRegion.nameAr}" (المسافة: ${distance.toFixed(2)} كم)`;
          } else if (isLocationDuplicate) {
            message = `موقع مكرر: قريب جداً من "${existingRegion.nameAr}" (المسافة: ${distance.toFixed(2)} كم)`;
          } else {
            const maxSimilarity = Math.max(arabicSimilarity, englishSimilarity);
            message = `تحذير اسم مشابه: اسم مشابه لـ "${existingRegion.nameAr}" بنسبة ${(maxSimilarity * 100).toFixed(1)}% في منطقة قريبة`;
          }

          return {
            isDuplicate: true,
            duplicateType,
            existingRegion,
            similarity: Math.max(arabicSimilarity, englishSimilarity),
            message
          };
        }
      }

      return {
        isDuplicate: false,
        duplicateType: 'none',
        similarity: 0,
        message: 'لا توجد مناطق مكررة'
      };

    } catch (error) {
      console.error('خطأ في فحص التكرار:', error);
      return {
        isDuplicate: false,
        duplicateType: 'none',
        similarity: 0,
        message: 'خطأ في فحص التكرار'
      };
    }
  }

  /**
   * فحص تكرار مجموعة من المناطق
   */
  static async checkMultipleRegionsDuplicate(
    newRegions: Array<{
      nameAr: string;
      nameEn: string;
      latitude: number;
      longitude: number;
    }>
  ): Promise<RegionValidationResult> {

    const duplicates: DuplicateCheckResult[] = [];
    const warnings: string[] = [];
    const suggestions: string[] = [];

    try {
      // الحصول على المناطق الموجودة
      const existingRegions = await getCities();

      // فحص التكرار مع المناطق الموجودة
      for (let i = 0; i < newRegions.length; i++) {
        const region = newRegions[i];

        // فحص مع المناطق الموجودة في قاعدة البيانات
        const duplicateCheck = await this.checkSingleRegionDuplicate(region, existingRegions);

        if (duplicateCheck.isDuplicate) {
          duplicates.push({
            ...duplicateCheck,
            message: `السطر ${i + 2}: ${duplicateCheck.message}`
          });
        }

        // فحص التكرار داخل المجموعة الجديدة نفسها
        for (let j = i + 1; j < newRegions.length; j++) {
          const otherRegion = newRegions[j];

          const internalDuplicateCheck = await this.checkSingleRegionDuplicate(
            region,
            [otherRegion as SaudiCity]
          );

          if (internalDuplicateCheck.isDuplicate) {
            duplicates.push({
              ...internalDuplicateCheck,
              message: `تكرار داخلي: السطر ${i + 2} والسطر ${j + 2} متشابهان`
            });
          }
        }
      }

      // إضافة تحذيرات وتوصيات
      if (duplicates.length > 0) {
        warnings.push(`تم العثور على ${duplicates.length} منطقة مكررة`);
        suggestions.push('راجع البيانات وأزل المناطق المكررة');
        suggestions.push('تأكد من دقة الأسماء والإحداثيات');
      }

      // فحص المناطق القريبة جداً (تحذير وليس خطأ)
      for (let i = 0; i < newRegions.length; i++) {
        for (let j = i + 1; j < newRegions.length; j++) {
          const distance = this.calculateDistance(
            newRegions[i].latitude,
            newRegions[i].longitude,
            newRegions[j].latitude,
            newRegions[j].longitude
          );

          if (distance > this.MIN_DISTANCE_KM && distance < 10) {
            warnings.push(
              `السطر ${i + 2} والسطر ${j + 2}: المناطق قريبة من بعض (${distance.toFixed(2)} كم)`
            );
          }
        }
      }

      return {
        isValid: duplicates.length === 0,
        duplicates,
        warnings,
        suggestions
      };

    } catch (error) {
      console.error('خطأ في فحص التكرار المتعدد:', error);
      return {
        isValid: false,
        duplicates: [],
        warnings: ['خطأ في فحص التكرار'],
        suggestions: ['حاول مرة أخرى أو تواصل مع الدعم الفني']
      };
    }
  }

  /**
   * اقتراح أسماء بديلة للمناطق المكررة
   */
  static suggestAlternativeNames(
    originalName: string,
    duplicateRegion: SaudiCity
  ): string[] {
    const suggestions: string[] = [];

    // اقتراحات بناءً على الموقع
    suggestions.push(`${originalName} الشمالية`);
    suggestions.push(`${originalName} الجنوبية`);
    suggestions.push(`${originalName} الشرقية`);
    suggestions.push(`${originalName} الغربية`);
    suggestions.push(`${originalName} الوسطى`);

    // اقتراحات بناءً على النوع
    suggestions.push(`${originalName} الجديدة`);
    suggestions.push(`${originalName} القديمة`);
    suggestions.push(`حي ${originalName}`);
    suggestions.push(`منطقة ${originalName}`);

    return suggestions.slice(0, 3); // أول 3 اقتراحات فقط
  }

  /**
   * تنظيف قائمة المناطق من التكرارات
   */
  static removeDuplicatesFromList(
    regions: Array<{
      nameAr: string;
      nameEn: string;
      latitude: number;
      longitude: number;
    }>
  ): Array<{
    nameAr: string;
    nameEn: string;
    latitude: number;
    longitude: number;
  }> {
    const uniqueRegions = [];
    const seen = new Set<string>();

    for (const region of regions) {
      const key = `${this.normalizeText(region.nameAr)}_${region.latitude.toFixed(4)}_${region.longitude.toFixed(4)}`;

      if (!seen.has(key)) {
        seen.add(key);
        uniqueRegions.push(region);
      }
    }

    return uniqueRegions;
  }
}

export default DuplicateDetectionService;
