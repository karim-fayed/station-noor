// دوال مساعدة للدعم الشامل للغة العربية واتجاه RTL

/**
 * تحقق إذا كانت اللغة الحالية هي العربية
 */
export const isRTL = (language: string): boolean => {
  return language === 'ar';
};

/**
 * الحصول على اتجاه النص بناءً على اللغة
 */
export const getTextDirection = (language: string): 'rtl' | 'ltr' => {
  return isRTL(language) ? 'rtl' : 'ltr';
};

/**
 * الحصول على محاذاة النص بناءً على اللغة
 */
export const getTextAlignment = (language: string): 'right' | 'left' => {
  return isRTL(language) ? 'right' : 'left';
};

/**
 * عكس الهوامش للغة العربية (تحويل margin-right إلى margin-left والعكس)
 */
export const getRTLMargin = (language: string, margin: string): string => {
  if (!isRTL(language)) return margin;
  
  const marginMap: Record<string, string> = {
    'mr-1': 'ml-1',
    'ml-1': 'mr-1',
    'mr-2': 'ml-2',
    'ml-2': 'mr-2',
    'mr-3': 'ml-3',
    'ml-3': 'mr-3',
    'mr-4': 'ml-4',
    'ml-4': 'mr-4',
    'mr-5': 'ml-5',
    'ml-5': 'mr-5',
    'mr-6': 'ml-6',
    'ml-6': 'mr-6',
    'mr-8': 'ml-8',
    'ml-8': 'mr-8',
    'mr-10': 'ml-10',
    'ml-10': 'mr-10',
  };
  
  return marginMap[margin] || margin;
};

/**
 * عكس الحشوة للغة العربية (تحويل padding-right إلى padding-left والعكس)
 */
export const getRTLPadding = (language: string, padding: string): string => {
  if (!isRTL(language)) return padding;
  
  const paddingMap: Record<string, string> = {
    'pr-1': 'pl-1',
    'pl-1': 'pr-1',
    'pr-2': 'pl-2',
    'pl-2': 'pr-2',
    'pr-3': 'pl-3',
    'pl-3': 'pr-3',
    'pr-4': 'pl-4',
    'pl-4': 'pr-4',
    'pr-5': 'pl-5',
    'pl-5': 'pr-5',
    'pr-6': 'pl-6',
    'pl-6': 'pr-6',
    'pr-8': 'pl-8',
    'pl-8': 'pr-8',
    'pr-10': 'pl-10',
    'pl-10': 'pr-10',
  };
  
  return paddingMap[padding] || padding;
};

/**
 * الحصول على فئة CSS للاتجاه بناءً على اللغة
 */
export const getDirectionClass = (language: string): string => {
  return isRTL(language) ? 'rtl' : 'ltr';
};

/**
 * الحصول على فئة CSS للمحاذاة بناءً على اللغة
 */
export const getAlignmentClass = (language: string): string => {
  return isRTL(language) ? 'text-right' : 'text-left';
};

/**
 * عكس ترتيب العناصر في مصفوفة للغة العربية
 */
export const reverseArrayForRTL = <T>(language: string, array: T[]): T[] => {
  return isRTL(language) ? [...array].reverse() : array;
};

/**
 * تنسيق الأرقام بناءً على اللغة (إضافة فواصل الآلاف للغة العربية)
 */
export const formatNumber = (language: string, number: number): string => {
  if (!isRTL(language)) return number.toLocaleString();
  
  // تنسيق الأرقام للغة العربية مع فواصل الآلاف
  return number.toLocaleString('ar-SA');
};

/**
 * تنسيق التاريخ بناءً على اللغة
 */
export const formatDate = (language: string, date: Date): string => {
  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  };
  
  return date.toLocaleDateString(isRTL(language) ? 'ar-SA' : 'en-US', options);
};

/**
 * تنسيق الوقت بناءً على اللغة
 */
export const formatTime = (language: string, date: Date): string => {
  const options: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    hour12: isRTL(language), // استخدام نظام 12 ساعة للغة العربية
  };
  
  return date.toLocaleTimeString(isRTL(language) ? 'ar-SA' : 'en-US', options);
};

/**
 * تحويل النص إلى اتجاه RTL إذا كانت اللغة عربية
 */
export const applyRTLText = (language: string, text: string): string => {
  if (!isRTL(language)) return text;
  
  // إضافة علامة الاتجاه للنص العربي
  return `\u202B${text}\u202C`;
};

/**
 * الحصول على فئة CSS للفجوات بناءً على اللغة
 */
export const getSpaceClass = (language: string, space: string): string => {
  if (!isRTL(language)) return space;
  
  const spaceMap: Record<string, string> = {
    'space-x-1': 'space-x-reverse space-x-1',
    'space-x-2': 'space-x-reverse space-x-2',
    'space-x-3': 'space-x-reverse space-x-3',
    'space-x-4': 'space-x-reverse space-x-4',
  };
  
  return spaceMap[space] || space;
};

/**
 * التحقق إذا كان المتصفح يدعم اللغة العربية
 */
export const supportsArabic = (): boolean => {
  try {
    const testText = 'العربية';
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    
    ctx.font = '16px Cairo';
    const metrics = ctx.measureText(testText);
    return metrics.width > 0;
  } catch {
    return false;
  }
};
