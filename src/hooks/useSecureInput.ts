import { useState, useCallback, useEffect } from 'react';
import { sanitizeText, sanitizeNumber, sanitizeEmail, logSecurityViolation, containsDangerousContent } from '@/utils/securitySanitizer';

interface SecureInputOptions {
  type?: 'text' | 'email' | 'number' | 'coordinates';
  maxLength?: number;
  allowedChars?: RegExp;
  required?: boolean;
  customSanitizer?: (value: string) => string;
}

interface SecureInputResult {
  value: string;
  sanitizedValue: string;
  isValid: boolean;
  errors: string[];
  hasSecurityViolation: boolean;
  handleChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  handleDirectChange: (newValue: string) => void;
  handleBlur: () => void;
  reset: () => void;
}

/**
 * Hook لحماية المدخلات من الأكواد الخبيثة
 */
export const useSecureInput = (
  initialValue: string = '',
  options: SecureInputOptions = {}
): SecureInputResult => {
  const {
    type = 'text',
    maxLength = 1000,
    allowedChars,
    required = false,
    customSanitizer
  } = options;

  const [value, setValue] = useState(initialValue);
  const [sanitizedValue, setSanitizedValue] = useState(initialValue);
  const [errors, setErrors] = useState<string[]>([]);
  const [hasSecurityViolation, setHasSecurityViolation] = useState(false);

  // دالة التطهير حسب النوع
  const sanitizeByType = useCallback((input: string): string => {
    switch (type) {
      case 'email':
        return sanitizeEmail(input);
      case 'number':
      case 'coordinates':
        const num = sanitizeNumber(input);
        return num !== null ? num.toString() : '';
      case 'text':
      default:
        return customSanitizer ? customSanitizer(input) : sanitizeText(input);
    }
  }, [type, customSanitizer]);

  // التحقق من صحة المدخل
  const validateInput = useCallback((input: string): string[] => {
    const validationErrors: string[] = [];

    // التحقق من الطول
    if (input.length > maxLength) {
      validationErrors.push(`النص طويل جداً (الحد الأقصى ${maxLength} حرف)`);
    }

    // التحقق من الحقول المطلوبة
    if (required && !input.trim()) {
      validationErrors.push('هذا الحقل مطلوب');
    }

    // التحقق من الرموز المسموحة
    if (allowedChars && input && !allowedChars.test(input)) {
      validationErrors.push('يحتوي على رموز غير مسموحة');
    }

    // التحقق حسب النوع
    switch (type) {
      case 'email':
        if (input && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(input)) {
          validationErrors.push('تنسيق البريد الإلكتروني غير صحيح');
        }
        break;
      case 'number':
      case 'coordinates':
        if (input && isNaN(parseFloat(input))) {
          validationErrors.push('يجب أن يكون رقماً صحيحاً');
        }
        break;
    }

    return validationErrors;
  }, [maxLength, required, allowedChars, type]);

  // معالجة تغيير القيمة
  const handleChange = useCallback((event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const newValue = event.target.value;
    const sanitized = sanitizeByType(newValue);

    // التحقق من وجود مخالفة أمنية حقيقية
    const hasViolation = containsDangerousContent(newValue);

    if (hasViolation) {
      setHasSecurityViolation(true);
      // تسجيل المخالفة
      logSecurityViolation({
        type: 'Input Sanitization',
        input: newValue,
        userAgent: navigator.userAgent
      });
    } else {
      setHasSecurityViolation(false);
    }

    setValue(newValue);
    setSanitizedValue(sanitized);

    // التحقق من صحة البيانات
    const validationErrors = validateInput(sanitized);
    setErrors(validationErrors);

  }, [sanitizeByType, validateInput]);
  // معالجة تغيير القيمة بشكل مباشر
  const handleDirectChange = useCallback((newValue: string) => {
    const sanitized = sanitizeByType(newValue);

    // التحقق من وجود مخالفة أمنية حقيقية (وليس مجرد تغيير في المسافات أو الرموز)
    const hasViolation = containsDangerousContent(newValue);

    if (hasViolation) {
      setHasSecurityViolation(true);
      // تسجيل المخالفة
      logSecurityViolation({
        type: 'Input Sanitization (Direct)',
        input: newValue,
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown'
      });
    } else {
      // إذا كان التغيير بسيطاً (مسافات مثلاً)، لا نعتبرها مخالفة أمنية
      setHasSecurityViolation(false);
    }

    setValue(newValue);
    setSanitizedValue(sanitized);

    // التحقق من صحة البيانات
    const validationErrors = validateInput(sanitized);
    setErrors(validationErrors);
  }, [sanitizeByType, validateInput]);

  // معالجة فقدان التركيز
  const handleBlur = useCallback(() => {
    // تطبيق التطهير النهائي عند فقدان التركيز
    const finalSanitized = sanitizeByType(value);
    setValue(finalSanitized);
    setSanitizedValue(finalSanitized);

    const validationErrors = validateInput(finalSanitized);
    setErrors(validationErrors);
  }, [value, sanitizeByType, validateInput]);

  // إعادة تعيين القيم
  const reset = useCallback(() => {
    setValue(initialValue);
    setSanitizedValue(initialValue);
    setErrors([]);
    setHasSecurityViolation(false);
  }, [initialValue]);

  // تحديث القيم عند تغيير القيمة الأولية
  useEffect(() => {
    if (initialValue !== value) {
      const sanitized = sanitizeByType(initialValue);
      setValue(initialValue);
      setSanitizedValue(sanitized);
      setErrors(validateInput(sanitized));

      // التحقق من الأمان للقيمة الأولية
      setHasSecurityViolation(containsDangerousContent(initialValue));
    }
  }, [initialValue]);

  return {
    value,
    sanitizedValue,
    isValid: errors.length === 0,
    errors,
    hasSecurityViolation,
    handleChange,
    handleBlur,
    handleDirectChange,
    reset
  };
};

/**
 * Hook خاص للإحداثيات الجغرافية
 */
export const useSecureCoordinates = (
  initialLat: number = 0,
  initialLng: number = 0
) => {
  const latitude = useSecureInput(initialLat.toString(), {
    type: 'coordinates',
    maxLength: 20,
    allowedChars: /^-?\d*\.?\d*$/,
    required: true
  });

  const longitude = useSecureInput(initialLng.toString(), {
    type: 'coordinates',
    maxLength: 20,
    allowedChars: /^-?\d*\.?\d*$/,
    required: true
  });

  // التحقق من صحة الإحداثيات للمملكة العربية السعودية
  const isValidSaudiCoordinates = useCallback(() => {
    const lat = parseFloat(latitude.sanitizedValue);
    const lng = parseFloat(longitude.sanitizedValue);

    const isValidLat = !isNaN(lat) && lat >= 16.0 && lat <= 32.5;
    const isValidLng = !isNaN(lng) && lng >= 34.5 && lng <= 55.7;

    return isValidLat && isValidLng;
  }, [latitude.sanitizedValue, longitude.sanitizedValue]);

  return {
    latitude,
    longitude,
    isValidSaudiCoordinates: isValidSaudiCoordinates(),
    getCoordinates: () => ({
      lat: parseFloat(latitude.sanitizedValue) || 0,
      lng: parseFloat(longitude.sanitizedValue) || 0
    })
  };
};

/**
 * Hook للنصوص متعددة اللغات (عربي/إنجليزي)
 */
export const useSecureBilingualText = (
  initialArabic: string = '',
  initialEnglish: string = ''
) => {
  const arabic = useSecureInput(initialArabic, {
    type: 'text',
    maxLength: 100,
    allowedChars: /^[\u0600-\u06FF\s\u0660-\u0669]+$/,
    required: true,
    customSanitizer: (value) => {
      // تطهير خاص للنصوص العربية
      return sanitizeText(value).replace(/[^\u0600-\u06FF\s\u0660-\u0669]/g, '');
    }
  });

  const english = useSecureInput(initialEnglish, {
    type: 'text',
    maxLength: 100,
    allowedChars: /^[a-zA-Z\s]+$/,
    required: true,
    customSanitizer: (value) => {
      // تطهير خاص للنصوص الإنجليزية
      return sanitizeText(value).replace(/[^a-zA-Z\s]/g, '');
    }
  });

  return {
    arabic,
    english,
    isValid: arabic.isValid && english.isValid,
    hasAnyViolation: arabic.hasSecurityViolation || english.hasSecurityViolation
  };
};

export default useSecureInput;
