import { SaudiCity } from "@/types/station";
import { addCity } from "./cityService";

import {
  sanitizeText,
  sanitizeNumber,
  sanitizeCoordinates,
  performSecurityCheck,
  logSecurityViolation
} from "@/utils/securitySanitizer";
import { validateUploadedFile, sanitizeFileContent } from "@/utils/fileSecurityValidator";
import DuplicateDetectionService from "./duplicateDetectionService";

export interface ImportResult {
  success: number;
  failed: number;
  duplicates: number;
  skipped: number;
  errors: string[];
  warnings: string[];
  duplicateDetails: Array<{
    region: RegionImportData;
    reason: string;
    suggestions?: string[];
    imported: boolean;
  }>;
  importedRegions: SaudiCity[];
  allowDuplicates?: boolean;
}

export interface RegionImportData {
  nameAr: string;
  nameEn: string;
  latitude: number;
  longitude: number;
}

/**
 * خدمة استيراد المناطق من ملفات CSV و Excel
 */
export class RegionImportService {

  /**
   * تحليل محتوى ملف CSV مع الحماية الأمنية
   */
  static parseCSV(content: string): RegionImportData[] {
    // تطهير محتوى الملف أولاً
    const sanitizedContent = sanitizeFileContent(content, 'csv');

    // فحص أمني شامل
    const securityCheck = performSecurityCheck(sanitizedContent, 'CSV Import');
    if (!securityCheck.isSecure) {
      logSecurityViolation({
        type: 'CSV Content Security Violation',
        input: content.substring(0, 200), // أول 200 حرف فقط
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Server'
      });
    }

    const lines = sanitizedContent.split('\n').filter(line => line.trim());
    const regions: RegionImportData[] = [];

    // تخطي السطر الأول (العناوين)
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      // تحليل CSV مع دعم الفواصل والاقتباس
      const columns = this.parseCSVLine(line);

      if (columns.length >= 4) {
        // تطهير كل عمود
        const nameAr = sanitizeText(columns[0]);
        const nameEn = sanitizeText(columns[1]);
        const lat = sanitizeNumber(columns[2]);
        const lng = sanitizeNumber(columns[3]);

        if (nameAr && nameEn && lat !== null && lng !== null) {
          // التحقق من صحة الإحداثيات مع التطهير
          const coordinates = sanitizeCoordinates(lat, lng);

          if (coordinates.latitude !== null && coordinates.longitude !== null) {
            regions.push({
              nameAr: nameAr,
              nameEn: nameEn,
              latitude: coordinates.latitude,
              longitude: coordinates.longitude
            });
          }
        }
      }
    }

    return regions;
  }

  /**
   * تحليل سطر CSV مع دعم الاقتباس والفواصل العربية
   */
  private static parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"' || char === '"' || char === '"') { // دعم علامات الاقتباس العربية
        inQuotes = !inQuotes;
      } else if ((char === ',' || char === '،') && !inQuotes) { // دعم الفاصلة العربية
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }

    result.push(current.trim());
    return result.map(item => item.replace(/^["""']|["""']$/g, '')); // إزالة جميع أنواع الاقتباس
  }

  /**
   * التحقق من صحة الإحداثيات للمملكة العربية السعودية
   */
  private static isValidSaudiCoordinates(lat: number, lng: number): boolean {
    // حدود المملكة العربية السعودية التقريبية
    const minLat = 16.0; // أقصى الجنوب
    const maxLat = 32.5; // أقصى الشمال
    const minLng = 34.5; // أقصى الغرب
    const maxLng = 55.7; // أقصى الشرق

    return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
  }

  /**
   * قراءة ملف وتحليله مع الحماية الأمنية
   */
  static async readFile(file: File): Promise<RegionImportData[]> {
    // فحص أمني للملف أولاً
    const fileValidation = await validateUploadedFile(file);

    if (!fileValidation.isValid) {
      throw new Error(`الملف غير آمن: ${fileValidation.errors.join(', ')}`);
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (e) => {
        try {
          let content = e.target?.result as string;

          // إزالة BOM إذا كان موجوداً
          if (content.charCodeAt(0) === 0xFEFF) {
            content = content.slice(1);
          }

          // فحص أمني إضافي للمحتوى
          const securityCheck = performSecurityCheck(content, 'File Content');
          if (!securityCheck.isSecure) {
            logSecurityViolation({
              type: 'File Content Security Violation',
              input: file.name,
              userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Server'
            });
          }

          if (file.name.endsWith('.csv')) {
            const regions = this.parseCSV(content);
            resolve(regions);
          } else if (file.name.endsWith('.xls') || file.name.endsWith('.xlsx')) {
            // للملفات Excel، نحاول تحليلها كـ CSV
            // في التطبيق الحقيقي، يمكن استخدام مكتبة مثل xlsx
            const regions = this.parseCSV(content);
            resolve(regions);
          } else {
            reject(new Error('نوع ملف غير مدعوم'));
          }
        } catch (error) {
          logSecurityViolation({
            type: 'File Processing Error',
            input: file.name,
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Server'
          });
          reject(error);
        }
      };

      reader.onerror = () => {
        logSecurityViolation({
          type: 'File Read Error',
          input: file.name,
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Server'
        });
        reject(new Error('فشل في قراءة الملف'));
      };

      reader.readAsText(file, 'UTF-8');
    });
  }

  /**
   * التحقق من صحة بيانات المنطقة مع الحماية الأمنية
   */
  static validateRegionData(region: RegionImportData, lineNumber: number): string | null {
    // تطهير البيانات أولاً
    const sanitizedRegion = {
      nameAr: sanitizeText(region.nameAr || ''),
      nameEn: sanitizeText(region.nameEn || ''),
      latitude: sanitizeNumber(region.latitude),
      longitude: sanitizeNumber(region.longitude)
    };

    // فحص أمني للبيانات
    const securityCheck = performSecurityCheck(sanitizedRegion, `Region Data Line ${lineNumber}`);
    if (!securityCheck.isSecure) {
      logSecurityViolation({
        type: 'Region Data Security Violation',
        input: JSON.stringify(region),
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Server'
      });
      return `السطر ${lineNumber}: تم اكتشاف محتوى خطير في البيانات`;
    }

    if (!sanitizedRegion.nameAr || sanitizedRegion.nameAr.trim().length === 0) {
      return `السطر ${lineNumber}: الاسم بالعربية مطلوب`;
    }

    if (!sanitizedRegion.nameEn || sanitizedRegion.nameEn.trim().length === 0) {
      return `السطر ${lineNumber}: الاسم بالإنجليزية مطلوب`;
    }

    if (sanitizedRegion.latitude === null || sanitizedRegion.latitude === 0) {
      return `السطر ${lineNumber}: خط العرض غير صالح`;
    }

    if (sanitizedRegion.longitude === null || sanitizedRegion.longitude === 0) {
      return `السطر ${lineNumber}: خط الطول غير صالح`;
    }

    // التحقق من الإحداثيات مع التطهير
    const coordinates = sanitizeCoordinates(sanitizedRegion.latitude, sanitizedRegion.longitude);
    if (coordinates.latitude === null || coordinates.longitude === null) {
      return `السطر ${lineNumber}: الإحداثيات خارج حدود المملكة العربية السعودية`;
    }

    return null;
  }

  /**
   * استيراد المناطق إلى قاعدة البيانات مع فحص التكرار
   */
  static async importRegions(
    regions: RegionImportData[],
    onProgress?: (progress: number) => void,
    allowDuplicates: boolean = false
  ): Promise<ImportResult> {
    const result: ImportResult = {
      success: 0,
      failed: 0,
      duplicates: 0,
      skipped: 0,
      errors: [],
      warnings: [],
      duplicateDetails: [],
      importedRegions: [],
      allowDuplicates
    };

    // فحص التكرار أولاً
    console.log('🔍 فحص التكرار للمناطق...');
    const duplicateCheck = await DuplicateDetectionService.checkMultipleRegionsDuplicate(regions);

    if (!duplicateCheck.isValid) {
      result.duplicates = duplicateCheck.duplicates.length;
      result.warnings.push(...duplicateCheck.warnings);

      // إضافة تفاصيل التكرار
      duplicateCheck.duplicates.forEach((duplicate, index) => {
        const region = regions[index] || regions.find(r =>
          duplicate.message.includes(r.nameAr) || duplicate.message.includes(r.nameEn)
        );

        if (region) {
          result.duplicateDetails.push({
            region,
            reason: duplicate.message,
            suggestions: duplicate.existingRegion ?
              DuplicateDetectionService.suggestAlternativeNames(region.nameAr, duplicate.existingRegion) :
              undefined,
            imported: allowDuplicates
          });
        }
      });

      // إذا كان هناك تكرارات ولا نسمح بها، نتوقف هنا
      if (result.duplicates > 0 && !allowDuplicates) {
        result.failed = result.duplicates;
        result.errors.push(...duplicateCheck.duplicates.map(d => d.message));
        result.errors.push('يمكنك اختيار "السماح بالتكرارات" لإضافة جميع المناطق');
        return result;
      }
    }

    // التحقق من صلاحيات المستخدم
    const { checkUserPermission } = await import("@/utils/securityUtils");
    const isAdmin = await checkUserPermission('admin');
    const isOwner = await checkUserPermission('owner');

    if (!isAdmin && !isOwner) {
      // إذا لم يكن المستخدم مشرفًا، نضيف المناطق محليًا فقط (بعد فحص التكرار)
      const uniqueRegions = DuplicateDetectionService.removeDuplicatesFromList(regions as any[]) as RegionImportData[];

      for (let i = 0; i < uniqueRegions.length; i++) {
        const region = uniqueRegions[i];
        const lineNumber = i + 2;

        const validationError = this.validateRegionData(region, lineNumber);
        if (validationError) {
          result.failed++;
          result.errors.push(validationError);
          continue;
        }

        const saudiCity: SaudiCity = {
          nameAr: region.nameAr,
          nameEn: region.nameEn,
          latitude: region.latitude,
          longitude: region.longitude,
          zoom: 10
        };

        result.importedRegions.push(saudiCity);
        result.success++;

        if (onProgress) {
          onProgress(((i + 1) / uniqueRegions.length) * 100);
        }
      }

      return result;
    }

    // إضافة المناطق إلى قاعدة البيانات (بعد إزالة التكرارات)
    const uniqueRegions = DuplicateDetectionService.removeDuplicatesFromList(regions as any[]) as RegionImportData[];

    for (let i = 0; i < uniqueRegions.length; i++) {
      const region = uniqueRegions[i];
      const lineNumber = i + 2;

      try {
        // التحقق من صحة البيانات
        const validationError = this.validateRegionData(region, lineNumber);
        if (validationError) {
          result.failed++;
          result.errors.push(validationError);
          continue;
        }

        // فحص التكرار مع قاعدة البيانات مرة أخرى قبل الإضافة
        const duplicateCheck = await DuplicateDetectionService.checkSingleRegionDuplicate({
          nameAr: region.nameAr,
          nameEn: region.nameEn,
          latitude: region.latitude,
          longitude: region.longitude
        });

        if (duplicateCheck.isDuplicate && !allowDuplicates) {
          result.duplicates++;
          result.skipped++;
          result.warnings.push(`السطر ${lineNumber}: ${duplicateCheck.message} (تم تخطيه)`);

          result.duplicateDetails.push({
            region,
            reason: duplicateCheck.message,
            suggestions: duplicateCheck.existingRegion ?
              DuplicateDetectionService.suggestAlternativeNames(region.nameAr, duplicateCheck.existingRegion) :
              undefined,
            imported: false
          });
          continue;
        } else if (duplicateCheck.isDuplicate && allowDuplicates) {
          result.duplicates++;
          result.warnings.push(`السطر ${lineNumber}: ${duplicateCheck.message} (تم إضافته رغم التكرار)`);

          result.duplicateDetails.push({
            region,
            reason: duplicateCheck.message,
            suggestions: duplicateCheck.existingRegion ?
              DuplicateDetectionService.suggestAlternativeNames(region.nameAr, duplicateCheck.existingRegion) :
              undefined,
            imported: true
          });
        }

        // محاولة إضافة المنطقة إلى قاعدة البيانات
        const addedCity = await addCity({
          name_ar: region.nameAr,
          name_en: region.nameEn,
          latitude: region.latitude,
          longitude: region.longitude,
          zoom: 10
        });

        result.importedRegions.push(addedCity);
        result.success++;

      } catch (error) {
        result.failed++;
        const errorMessage = error instanceof Error ? error.message : 'خطأ غير معروف';
        result.errors.push(`السطر ${lineNumber}: ${errorMessage}`);
      }

      if (onProgress) {
        onProgress(((i + 1) / uniqueRegions.length) * 100);
      }

      // تأخير قصير لتجنب إرهاق الخادم
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    return result;
  }

  /**
   * إنشاء نموذج CSV للتنزيل مع دعم UTF-8
   */
  static generateCSVTemplate(): string {
    // إضافة BOM للدعم الصحيح للعربية في Excel
    const BOM = '\uFEFF';
    const header = 'الاسم بالعربية,الاسم بالإنجليزية,خط العرض,خط الطول';
    const examples = [
      'الرياض,Riyadh,24.7136,46.6753',
      'جدة,Jeddah,21.4858,39.1925',
      'مكة المكرمة,Mecca,21.3891,39.8579',
      'المدينة المنورة,Medina,24.5247,39.5692',
      'الدمام,Dammam,26.4207,50.0888'
    ];

    return BOM + [header, ...examples].join('\n');
  }

  /**
   * إنشاء نموذج Excel للتنزيل مع دعم UTF-8
   */
  static generateExcelTemplate(): string {
    // إنشاء محتوى HTML مع ترميز UTF-8 صحيح
    return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>نموذج المناطق</title>
    <style>
        body { font-family: Arial, sans-serif; direction: rtl; }
        table { border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: center; }
        th { background-color: #f2f2f2; font-weight: bold; }
    </style>
</head>
<body>
    <table>
        <tr>
            <th>الاسم بالعربية</th>
            <th>الاسم بالإنجليزية</th>
            <th>خط العرض</th>
            <th>خط الطول</th>
        </tr>
        <tr>
            <td>الرياض</td>
            <td>Riyadh</td>
            <td>24.7136</td>
            <td>46.6753</td>
        </tr>
        <tr>
            <td>جدة</td>
            <td>Jeddah</td>
            <td>21.4858</td>
            <td>39.1925</td>
        </tr>
        <tr>
            <td>مكة المكرمة</td>
            <td>Mecca</td>
            <td>21.3891</td>
            <td>39.8579</td>
        </tr>
        <tr>
            <td>المدينة المنورة</td>
            <td>Medina</td>
            <td>24.5247</td>
            <td>39.5692</td>
        </tr>
        <tr>
            <td>الدمام</td>
            <td>Dammam</td>
            <td>26.4207</td>
            <td>50.0888</td>
        </tr>
    </table>
</body>
</html>`;
  }

  /**
   * تنزيل ملف مع دعم UTF-8
   */
  static downloadFile(content: string, filename: string, mimeType: string): void {
    // إضافة BOM للملفات النصية لضمان دعم العربية
    let finalContent = content;
    if (mimeType.includes('text/') || mimeType.includes('csv')) {
      // إضافة BOM إذا لم يكن موجوداً
      if (!content.startsWith('\uFEFF')) {
        finalContent = '\uFEFF' + content;
      }
    }

    const blob = new Blob([finalContent], { type: `${mimeType};charset=utf-8;` });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

export default RegionImportService;
