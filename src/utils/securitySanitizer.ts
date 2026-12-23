/**
 * نظام تطهير وحماية البيانات من الأكواد الخبيثة
 * Security Sanitizer for Station Noor Application
 */

// قائمة الكلمات المحظورة والرموز الخطيرة
const DANGEROUS_PATTERNS = [
  // JavaScript injection patterns
  /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
  /javascript:/gi,
  /vbscript:/gi,
  /onload\s*=/gi,
  /onerror\s*=/gi,
  /onclick\s*=/gi,
  /onmouseover\s*=/gi,
  /onfocus\s*=/gi,
  /onblur\s*=/gi,
  /onchange\s*=/gi,
  /onsubmit\s*=/gi,

  // HTML injection patterns
  /<iframe\b[^>]*>/gi,
  /<object\b[^>]*>/gi,
  /<embed\b[^>]*>/gi,
  /<link\b[^>]*>/gi,
  /<meta\b[^>]*>/gi,
  /<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi,

  // SQL injection patterns
  /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|SCRIPT)\b)/gi,
  /(--|\/\*|\*\/|;|'|"|`)/g,

  // Command injection patterns
  /(\||&|;|\$\(|\`)/g,
  /(eval\s*\(|Function\s*\(|setTimeout\s*\(|setInterval\s*\()/gi,

  // XSS patterns
  /(<|%3C)(\/?)(script|iframe|object|embed|form|input|img|svg)(\s|%20|>|%3E)/gi,
  /(data\s*:\s*text\/html)/gi,
  /(data\s*:\s*application\/)/gi,
];

// الكلمات المحظورة في النصوص العربية والإنجليزية
const FORBIDDEN_WORDS = [
  // كلمات خطيرة بالعربية
  'هاك', 'اختراق', 'فيروس', 'تدمير', 'حذف', 'إتلاف',
  'سكريبت', 'كود خبيث', 'برمجة خبيثة',

  // كلمات خطيرة بالإنجليزية
  'hack', 'crack', 'virus', 'malware', 'exploit', 'payload',
  'backdoor', 'trojan', 'worm', 'rootkit', 'keylogger',
  'phishing', 'spam', 'scam', 'fraud',

  // كلمات برمجية خطيرة
  'eval', 'exec', 'system', 'shell', 'cmd', 'powershell',
  'bash', 'sh', 'bat', 'vbs', 'ps1',
];

// رموز خطيرة يجب إزالتها أو تشفيرها
const DANGEROUS_CHARS = {
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;',
  '&': '&amp;',
  '/': '&#x2F;',
  '`': '&#x60;',
  '=': '&#x3D;'
};

/**
 * تطهير النص من الأكواد الخبيثة
 */
export const sanitizeText = (input: string): string => {
  if (!input || typeof input !== 'string') {
    return '';
  }

  let sanitized = input;

  // إزالة الأنماط الخطيرة
  DANGEROUS_PATTERNS.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '');
  });

  // إزالة الكلمات المحظورة
  FORBIDDEN_WORDS.forEach(word => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    sanitized = sanitized.replace(regex, '[محظور]');
  });

  // تشفير الرموز الخطيرة
  Object.entries(DANGEROUS_CHARS).forEach(([char, encoded]) => {
    const regex = new RegExp(char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    sanitized = sanitized.replace(regex, encoded);
  });

  // إزالة المسافات الزائدة والأسطر الفارغة
  sanitized = sanitized.trim().replace(/\s+/g, ' ');

  return sanitized;
};

/**
 * فحص ما إذا كان النص يحتوي على محتوى خطير بالفعل
 * (يسمح بالتعديلات البسيطة مثل المسافات والرموز العادية)
 */
export const containsDangerousContent = (input: string): boolean => {
  if (!input || typeof input !== 'string') {
    return false;
  }

  // 1. فحص الأنماط الخطيرة (Script, HTML, SQL, Command Injection)
  for (const pattern of DANGEROUS_PATTERNS) {
    // إعادة تعيين lastIndex للأنماط التي تستخدم g flag
    pattern.lastIndex = 0;
    if (pattern.test(input)) {
      return true;
    }
  }

  // 2. فحص الكلمات المحظورة (فقط الكلمات الخطيرة جداً)
  const criticalWords = FORBIDDEN_WORDS.filter(word =>
    !['sh', 'bat', 'cmd'].includes(word.toLowerCase()) // استثناء اختصارات قد تظهر في الأسماء
  );

  for (const word of criticalWords) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    if (regex.test(input)) {
      return true;
    }
  }

  // 3. فحص الرموز الخطيرة جداً (التي تستخدم في XSS)
  const criticalChars = ['<', '>', '"', "'", '`'];
  for (const char of criticalChars) {
    if (input.includes(char)) {
      return true;
    }
  }

  return false;
};

/**
 * تطهير البيانات الرقمية
 */
export const sanitizeNumber = (input: any): number | null => {
  if (input === null || input === undefined || input === '') {
    return null;
  }

  const num = parseFloat(String(input));

  if (isNaN(num) || !isFinite(num)) {
    return null;
  }

  // التحقق من القيم المعقولة للإحداثيات
  if (Math.abs(num) > 180) {
    return null;
  }

  return num;
};

/**
 * تطهير عنوان البريد الإلكتروني
 */
export const sanitizeEmail = (email: string): string => {
  if (!email || typeof email !== 'string') {
    return '';
  }

  // إزالة المسافات والرموز الخطيرة
  let sanitized = email.toLowerCase().trim();

  // التحقق من تنسيق البريد الإلكتروني
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  if (!emailRegex.test(sanitized)) {
    return '';
  }

  // إزالة الأنماط الخطيرة
  DANGEROUS_PATTERNS.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '');
  });

  return sanitized;
};

/**
 * تطهير اسم الملف
 */
export const sanitizeFileName = (fileName: string): string => {
  if (!fileName || typeof fileName !== 'string') {
    return '';
  }

  // إزالة المسارات والرموز الخطيرة
  let sanitized = fileName.replace(/[<>:"/\\|?*\x00-\x1f]/g, '');

  // إزالة النقاط المتعددة
  sanitized = sanitized.replace(/\.{2,}/g, '.');

  // إزالة النقاط في البداية والنهاية
  sanitized = sanitized.replace(/^\.+|\.+$/g, '');

  // تحديد الطول الأقصى
  if (sanitized.length > 255) {
    const ext = sanitized.substring(sanitized.lastIndexOf('.'));
    sanitized = sanitized.substring(0, 255 - ext.length) + ext;
  }

  return sanitized;
};

/**
 * تطهير البيانات الجغرافية (الإحداثيات)
 */
export const sanitizeCoordinates = (lat: any, lng: any): { latitude: number | null, longitude: number | null } => {
  const latitude = sanitizeNumber(lat);
  const longitude = sanitizeNumber(lng);

  // التحقق من صحة الإحداثيات للمملكة العربية السعودية
  const isValidSaudiLat = latitude !== null && latitude >= 16.0 && latitude <= 32.5;
  const isValidSaudiLng = longitude !== null && longitude >= 34.5 && longitude <= 55.7;

  return {
    latitude: isValidSaudiLat ? latitude : null,
    longitude: isValidSaudiLng ? longitude : null
  };
};

/**
 * تطهير كائن البيانات بالكامل
 */
export const sanitizeObject = (obj: any): any => {
  if (obj === null || obj === undefined) {
    return null;
  }

  if (typeof obj === 'string') {
    return sanitizeText(obj);
  }

  if (typeof obj === 'number') {
    return sanitizeNumber(obj);
  }

  if (typeof obj === 'boolean') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item));
  }

  if (typeof obj === 'object') {
    const sanitized: any = {};

    Object.keys(obj).forEach(key => {
      const sanitizedKey = sanitizeText(key);
      if (sanitizedKey) {
        sanitized[sanitizedKey] = sanitizeObject(obj[key]);
      }
    });

    return sanitized;
  }

  return null;
};

/**
 * فحص الملف للتأكد من أنه آمن
 */
export const validateFileContent = (content: string, fileName: string): { isValid: boolean, errors: string[] } => {
  const errors: string[] = [];

  // فحص امتداد الملف
  const allowedExtensions = ['.csv', '.xls', '.xlsx', '.txt'];
  const fileExtension = fileName.toLowerCase().substring(fileName.lastIndexOf('.'));
  if (!allowedExtensions.includes(fileExtension)) {
    errors.push('نوع الملف غير مسموح');
  }

  // فحص محتوى الملف مع استثناءات للملفات العربية
  if (content) {
    // تحقق إذا كان الملف يحتوي على نص عربي
    const hasArabicContent = /[\u0600-\u06FF]/.test(content);

    // إذا كان الملف يحتوي على نص عربي وحجمه معقول، فهو آمن على الأرجح
    if (hasArabicContent && content.length < 50000) {
      // فحص مبسط للملفات العربية - فقط الأنماط الخطيرة جداً
      const criticalPatterns = [
        /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
        /javascript:/gi,
        /eval\s*\(/gi
      ];

      criticalPatterns.forEach(pattern => {
        if (pattern.test(content)) {
          errors.push('الملف يحتوي على محتوى خطير');
        }
      });
    } else if (!hasArabicContent) {
      // فحص كامل للملفات غير العربية
      DANGEROUS_PATTERNS.forEach(pattern => {
        if (pattern.test(content)) {
          errors.push('الملف يحتوي على محتوى خطير');
        }
      });
    }

    // فحص حجم الملف (الحد الأقصى 10 ميجابايت)
    if (content.length > 10 * 1024 * 1024) {
      errors.push('حجم الملف كبير جداً');
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * تسجيل محاولات الهجوم
 */
export const logSecurityViolation = (violation: {
  type: string;
  input: string;
  userAgent?: string;
  ip?: string;
  timestamp?: Date;
}) => {
  const logEntry = {
    ...violation,
    timestamp: violation.timestamp || new Date(),
    sanitizedInput: sanitizeText(violation.input).substring(0, 100) // أول 100 حرف فقط
  };

  // في بيئة الإنتاج، يمكن إرسال هذا إلى خدمة مراقبة
  console.warn('🚨 Security Violation Detected:', logEntry);

  // يمكن إضافة إرسال إلى خدمة مراقبة خارجية هنا
  // مثل Sentry أو LogRocket
};

/**
 * فحص شامل للأمان
 */
export const performSecurityCheck = (data: any, context: string = 'general'): {
  isSecure: boolean;
  sanitizedData: any;
  violations: string[];
} => {
  const violations: string[] = [];
  let sanitizedData;

  try {
    sanitizedData = sanitizeObject(data);

    // مقارنة البيانات الأصلية مع المطهرة
    const originalStr = JSON.stringify(data);
    const sanitizedStr = JSON.stringify(sanitizedData);

    if (originalStr !== sanitizedStr) {
      violations.push(`تم تطهير البيانات في السياق: ${context}`);

      // تسجيل المخالفة
      logSecurityViolation({
        type: 'Data Sanitization',
        input: originalStr,
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown'
      });
    }

  } catch (error) {
    violations.push('خطأ في معالجة البيانات');
    sanitizedData = null;
  }

  return {
    isSecure: violations.length === 0,
    sanitizedData,
    violations
  };
};

export default {
  sanitizeText,
  sanitizeNumber,
  sanitizeEmail,
  sanitizeFileName,
  sanitizeCoordinates,
  sanitizeObject,
  validateFileContent,
  logSecurityViolation,
  performSecurityCheck
};
