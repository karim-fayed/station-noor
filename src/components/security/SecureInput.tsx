import React, { forwardRef } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Shield, AlertTriangle, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import useSecureInput from '@/hooks/useSecureInput';

interface SecureInputProps {
  label?: string;
  placeholder?: string;
  type?: 'text' | 'email' | 'number' | 'coordinates' | 'textarea';
  value?: string;
  onChange?: (value: string, sanitizedValue: string) => void;
  onBlur?: () => void;
  maxLength?: number;
  allowedChars?: RegExp;
  required?: boolean;
  customSanitizer?: (value: string) => string;
  className?: string;
  disabled?: boolean;
  showSecurityStatus?: boolean;
  showErrors?: boolean;
  rows?: number; // للـ textarea
}

const SecureInput = forwardRef<HTMLInputElement | HTMLTextAreaElement, SecureInputProps>(
  ({
    label,
    placeholder,
    type = 'text',
    value = '',
    onChange,
    onBlur,
    maxLength = 1000,
    allowedChars,
    required = false,
    customSanitizer,
    className,
    disabled = false,
    showSecurityStatus = true,
    showErrors = true,
    rows = 3,
    ...props
  }, ref) => {
    const {
      value: inputValue,
      sanitizedValue,
      isValid,
      errors,
      hasSecurityViolation,
      handleChange,
      handleBlur
    } = useSecureInput(value, {
      type: type === 'textarea' ? 'text' : type,
      maxLength,
      allowedChars,
      required,
      customSanitizer
    });

    // معالجة التغيير
    const onInputChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      handleChange(event);
      if (onChange) {
        onChange(event.target.value, sanitizedValue);
      }
    };

    // معالجة فقدان التركيز
    const onInputBlur = () => {
      handleBlur();
      if (onBlur) {
        onBlur();
      }
    };

    // تحديد لون الحدود حسب الحالة
    const getBorderColor = () => {
      if (hasSecurityViolation) return 'border-red-500';
      if (!isValid && errors.length > 0) return 'border-yellow-500';
      if (isValid && inputValue) return 'border-green-500';
      return '';
    };

    // أيقونة الحالة الأمنية
    const SecurityIcon = () => {
      if (hasSecurityViolation) {
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      }
      if (isValid && inputValue) {
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      }
      if (showSecurityStatus) {
        return <Shield className="h-4 w-4 text-gray-400" />;
      }
      return null;
    };

    const InputComponent = type === 'textarea' ? Textarea : Input;

    return (
      <div className="space-y-2">
        {/* التسمية */}
        {label && (
          <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
            {label}
            {required && <span className="text-red-500">*</span>}
            {showSecurityStatus && <SecurityIcon />}
          </Label>
        )}

        {/* حقل الإدخال */}
        <div className="relative">
          <InputComponent
            ref={ref as any}
            type={type === 'email' ? 'email' : type === 'number' || type === 'coordinates' ? 'number' : 'text'}
            value={inputValue}
            onChange={onInputChange}
            onBlur={onInputBlur}
            placeholder={placeholder}
            disabled={disabled}
            rows={type === 'textarea' ? rows : undefined}
            className={cn(
              'transition-colors duration-200',
              getBorderColor(),
              hasSecurityViolation && 'bg-red-50',
              className
            )}
            {...props}
          />
          
          {/* مؤشر الحالة الأمنية */}
          {showSecurityStatus && (
            <div className="absolute left-3 top-1/2 transform -translate-y-1/2">
              <SecurityIcon />
            </div>
          )}
        </div>

        {/* عداد الأحرف */}
        {maxLength && inputValue && (
          <div className="text-xs text-gray-500 text-left">
            {inputValue.length} / {maxLength}
          </div>
        )}

        {/* رسائل الخطأ */}
        {showErrors && errors.length > 0 && (
          <Alert variant="destructive" className="py-2">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <ul className="text-sm space-y-1">
                {errors.map((error, index) => (
                  <li key={index}>• {error}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {/* تحذير أمني */}
        {hasSecurityViolation && (
          <Alert className="py-2 border-red-200 bg-red-50">
            <Shield className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-700">
              تم اكتشاف محتوى خطير وتم تطهيره تلقائياً لحمايتك
            </AlertDescription>
          </Alert>
        )}

        {/* معلومات إضافية للمطورين (في بيئة التطوير فقط) */}
        {process.env.NODE_ENV === 'development' && hasSecurityViolation && (
          <details className="text-xs text-gray-500">
            <summary className="cursor-pointer">تفاصيل تقنية</summary>
            <div className="mt-2 p-2 bg-gray-100 rounded">
              <div>القيمة الأصلية: {inputValue}</div>
              <div>القيمة المطهرة: {sanitizedValue}</div>
            </div>
          </details>
        )}
      </div>
    );
  }
);

SecureInput.displayName = 'SecureInput';

export default SecureInput;
