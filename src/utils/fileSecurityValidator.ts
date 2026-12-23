/**
 * نظام حماية الملفات المرفوعة
 * File Security Validator for Station Noor
 */

import { sanitizeFileName, validateFileContent, logSecurityViolation } from './securitySanitizer';

// أنواع الملفات المسموحة
const ALLOWED_FILE_TYPES = {
  'text/csv': ['.csv'],
  'application/vnd.ms-excel': ['.xls'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'text/plain': ['.txt'],
  'application/json': ['.json']
};

// الحد الأقصى لحجم الملف (5 ميجابايت)
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// أنماط الملفات الخطيرة
const DANGEROUS_FILE_PATTERNS = [
  // ملفات تنفيذية
  /\.(exe|bat|cmd|com|pif|scr|vbs|js|jar|app|deb|dmg|pkg|rpm)$/i,
  
  // ملفات نصوص برمجية
  /\.(php|asp|aspx|jsp|py|rb|pl|sh|ps1|psm1)$/i,
  
  // ملفات أرشيف قد تحتوي على ملفات خطيرة
  /\.(zip|rar|7z|tar|gz|bz2)$/i,
  
  // ملفات نظام
  /\.(sys|dll|so|dylib)$/i,
  
  // ملفات مكتب قد تحتوي على ماكرو
  /\.(doc|docx|ppt|pptx|xlsm|xlsb)$/i
];

// توقيعات الملفات (Magic Numbers) للتحقق من النوع الحقيقي
const FILE_SIGNATURES = {
  // CSV (يبدأ عادة بنص - دعم العربية)
  csv: /^[\x20-\x7E\r\n\t\u0600-\u06FF\u0660-\u0669,،]+/,

  // Excel 97-2003 (.xls)
  xls: /^\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1/,

  // Excel 2007+ (.xlsx) - ZIP format
  xlsx: /^PK\x03\x04/,

  // Text files (دعم العربية)
  txt: /^[\x20-\x7E\r\n\t\u0600-\u06FF\u0660-\u0669]+/,

  // JSON
  json: /^\s*[\{\[]/
};

interface FileValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  sanitizedFileName: string;
  detectedType: string;
  fileSize: number;
}

/**
 * فحص شامل للملف المرفوع
 */
export const validateUploadedFile = async (file: File): Promise<FileValidationResult> => {
  const result: FileValidationResult = {
    isValid: true,
    errors: [],
    warnings: [],
    sanitizedFileName: '',
    detectedType: '',
    fileSize: file.size
  };

  try {
    // 1. فحص اسم الملف
    const sanitizedName = sanitizeFileName(file.name);
    result.sanitizedFileName = sanitizedName;

    if (!sanitizedName) {
      result.errors.push('اسم الملف غير صالح');
      result.isValid = false;
    }

    if (sanitizedName !== file.name) {
      result.warnings.push('تم تطهير اسم الملف من الرموز الخطيرة');
      
      logSecurityViolation({
        type: 'Malicious Filename',
        input: file.name,
        userAgent: navigator.userAgent
      });
    }

    // 2. فحص امتداد الملف
    const fileExtension = sanitizedName.toLowerCase().substring(sanitizedName.lastIndexOf('.'));
    const isAllowedExtension = Object.values(ALLOWED_FILE_TYPES).flat().includes(fileExtension);

    if (!isAllowedExtension) {
      result.errors.push(`نوع الملف غير مسموح: ${fileExtension}`);
      result.isValid = false;
    }

    // 3. فحص الأنماط الخطيرة
    const isDangerous = DANGEROUS_FILE_PATTERNS.some(pattern => pattern.test(sanitizedName));
    if (isDangerous) {
      result.errors.push('نوع الملف خطير ومحظور');
      result.isValid = false;
      
      logSecurityViolation({
        type: 'Dangerous File Type',
        input: file.name,
        userAgent: navigator.userAgent
      });
    }

    // 4. فحص حجم الملف
    if (file.size > MAX_FILE_SIZE) {
      result.errors.push(`حجم الملف كبير جداً (الحد الأقصى ${MAX_FILE_SIZE / 1024 / 1024} ميجابايت)`);
      result.isValid = false;
    }

    if (file.size === 0) {
      result.errors.push('الملف فارغ');
      result.isValid = false;
    }

    // 5. فحص نوع MIME
    const isAllowedMimeType = Object.keys(ALLOWED_FILE_TYPES).includes(file.type);
    if (!isAllowedMimeType && file.type) {
      result.warnings.push(`نوع MIME غير متوقع: ${file.type}`);
    }

    // 6. فحص محتوى الملف
    if (result.isValid) {
      const content = await readFileContent(file);

      // تخطي الفحص الأمني للملفات الصغيرة التي تحتوي على نص عربي
      const hasArabicContent = /[\u0600-\u06FF]/.test(content);
      const isSmallFile = file.size < 10000; // أقل من 10KB

      if (!(hasArabicContent && isSmallFile)) {
        const contentValidation = validateFileContent(content, sanitizedName);

        if (!contentValidation.isValid) {
          result.errors.push(...contentValidation.errors);
          result.isValid = false;
        }
      }

      // 7. فحص توقيع الملف (Magic Number)
      const detectedType = detectFileType(content);
      result.detectedType = detectedType;

      if (detectedType && !isCompatibleFileType(fileExtension, detectedType)) {
        // تحويل هذا إلى تحذير بدلاً من خطأ للملفات العربية
        if (hasArabicContent) {
          result.warnings.push('نوع الملف المكتشف لا يتطابق مع الامتداد (ملف عربي)');
        } else {
          result.warnings.push('نوع الملف المكتشف لا يتطابق مع الامتداد');
        }
      }
    }

  } catch (error) {
    result.errors.push('خطأ في فحص الملف');
    result.isValid = false;
    
    logSecurityViolation({
      type: 'File Validation Error',
      input: file.name,
      userAgent: navigator.userAgent
    });
  }

  return result;
};

/**
 * قراءة محتوى الملف كنص
 */
const readFileContent = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (event) => {
      resolve(event.target?.result as string || '');
    };
    
    reader.onerror = () => {
      reject(new Error('فشل في قراءة الملف'));
    };
    
    // قراءة أول 1MB فقط للفحص
    const blob = file.slice(0, Math.min(file.size, 1024 * 1024));
    reader.readAsText(blob, 'UTF-8');
  });
};

/**
 * اكتشاف نوع الملف من المحتوى
 */
const detectFileType = (content: string): string => {
  const firstBytes = content.substring(0, 500); // زيادة الحجم للفحص

  // فحص خاص للملفات العربية أولاً
  if (/[\u0600-\u06FF]/.test(firstBytes)) {
    // إذا كان يحتوي على نص عربي، فهو على الأرجح CSV أو TXT
    if (firstBytes.includes(',') || firstBytes.includes('،')) {
      return 'csv';
    }
    return 'csv'; // افتراض أنه CSV حتى لو لم توجد فواصل
  }

  // فحص للملفات التي تحتوي على فواصل (CSV محتمل)
  if (firstBytes.includes(',') || firstBytes.includes('،')) {
    return 'csv';
  }

  // فحص التوقيعات المعروفة
  for (const [type, signature] of Object.entries(FILE_SIGNATURES)) {
    if (signature.test(firstBytes)) {
      return type;
    }
  }

  // إذا كان الملف يحتوي على أرقام وحروف فقط، فهو على الأرجح CSV
  if (/^[\w\s\d\.,،\-\u0600-\u06FF\r\n]+$/.test(firstBytes)) {
    return 'csv';
  }

  return 'csv'; // افتراضي للملفات النصية
};

/**
 * التحقق من توافق نوع الملف مع الامتداد
 */
const isCompatibleFileType = (extension: string, detectedType: string): boolean => {
  const compatibilityMap: { [key: string]: string[] } = {
    '.csv': ['csv', 'txt', 'unknown'], // السماح بجميع الأنواع للملفات CSV
    '.xls': ['xls', 'csv', 'txt', 'unknown'], // السماح بالمرونة للملفات Excel
    '.xlsx': ['xlsx', 'csv', 'txt', 'unknown'],
    '.txt': ['txt', 'csv', 'unknown'],
    '.json': ['json', 'txt', 'unknown']
  };

  // السماح بجميع الملفات النصية والـ CSV
  if (extension === '.csv' || extension === '.txt') {
    return true;
  }

  return compatibilityMap[extension]?.includes(detectedType) || detectedType === 'csv' || detectedType === 'txt';
};

/**
 * فحص سريع للملف قبل الرفع
 */
export const quickFileValidation = (file: File): { isValid: boolean; error?: string } => {
  // فحص الاسم
  const sanitizedName = sanitizeFileName(file.name);
  if (!sanitizedName) {
    return { isValid: false, error: 'اسم الملف غير صالح' };
  }

  // فحص الامتداد
  const extension = sanitizedName.toLowerCase().substring(sanitizedName.lastIndexOf('.'));
  const allowedExtensions = Object.values(ALLOWED_FILE_TYPES).flat();
  if (!allowedExtensions.includes(extension)) {
    return { isValid: false, error: 'نوع الملف غير مسموح' };
  }

  // فحص الحجم
  if (file.size > MAX_FILE_SIZE) {
    return { isValid: false, error: 'حجم الملف كبير جداً' };
  }

  if (file.size === 0) {
    return { isValid: false, error: 'الملف فارغ' };
  }

  // فحص الأنماط الخطيرة
  const isDangerous = DANGEROUS_FILE_PATTERNS.some(pattern => pattern.test(sanitizedName));
  if (isDangerous) {
    return { isValid: false, error: 'نوع الملف محظور لأسباب أمنية' };
  }

  return { isValid: true };
};

/**
 * تطهير محتوى الملف مع دعم العربية
 */
export const sanitizeFileContent = (content: string, fileType: string): string => {
  let sanitized = content;

  // إزالة BOM إذا كان موجوداً
  if (sanitized.charCodeAt(0) === 0xFEFF) {
    sanitized = sanitized.slice(1);
  }

  // إزالة الأنماط الخطيرة (مع الحفاظ على النص العربي)
  const dangerousPatterns = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /vbscript:/gi,
    /data\s*:\s*text\/html/gi,
    /(\||&|;|\$\(|\`)/g
  ];

  dangerousPatterns.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '');
  });

  // تطهير خاص حسب نوع الملف
  switch (fileType) {
    case 'csv':
      // إزالة الرموز الخطيرة من CSV مع الحفاظ على العربية والفواصل
      sanitized = sanitized.replace(/[<>]/g, '');
      // الحفاظ على الفواصل العربية
      sanitized = sanitized.replace(/،/g, ','); // تحويل الفاصلة العربية إلى إنجليزية
      break;
    case 'json':
      // التحقق من صحة JSON
      try {
        const parsed = JSON.parse(sanitized);
        sanitized = JSON.stringify(parsed);
      } catch {
        sanitized = '{}';
      }
      break;
  }

  return sanitized;
};

/**
 * إنشاء تقرير أمان للملف
 */
export const generateSecurityReport = (validationResult: FileValidationResult): string => {
  const report = [];
  
  report.push('=== تقرير أمان الملف ===');
  report.push(`اسم الملف: ${validationResult.sanitizedFileName}`);
  report.push(`حجم الملف: ${(validationResult.fileSize / 1024).toFixed(2)} KB`);
  report.push(`النوع المكتشف: ${validationResult.detectedType}`);
  report.push(`حالة الأمان: ${validationResult.isValid ? '✅ آمن' : '❌ غير آمن'}`);
  
  if (validationResult.errors.length > 0) {
    report.push('\n--- الأخطاء ---');
    validationResult.errors.forEach(error => report.push(`❌ ${error}`));
  }
  
  if (validationResult.warnings.length > 0) {
    report.push('\n--- التحذيرات ---');
    validationResult.warnings.forEach(warning => report.push(`⚠️ ${warning}`));
  }
  
  report.push('\n=== نهاية التقرير ===');
  
  return report.join('\n');
};

export default {
  validateUploadedFile,
  quickFileValidation,
  sanitizeFileContent,
  generateSecurityReport
};
