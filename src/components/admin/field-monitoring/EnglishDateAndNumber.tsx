import React, { useRef } from "react";
import { Input } from "@/components/ui/input";
import { Calendar } from "lucide-react";

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/**
 * تحويل أي أرقام عربية/هندية (٠-٩) إلى أرقام إنجليزية قياسية (0-9)
 */
export const toEnglishDigits = (input: string | number | null | undefined): string => {
  if (input === null || input === undefined) return "";
  return String(input)
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)));
};

interface EnglishDateInputProps {
  value: string;
  onChange: (nextDate: string) => void;
  placeholder?: string;
  className?: string;
}

/**
 * حقل تاريخ يعرض التاريخ دائماً بالأرقام الإنجليزية (YYYY-MM-DD)
 * دون ظهور (ةنس/رهش/موي) أو أرقام هندية في المتصفحات العربية، مع فتح التقويم الأصلي للجوال/الكمبيوتر.
 */
export const EnglishDateInput: React.FC<EnglishDateInputProps> = ({
  value,
  onChange,
  placeholder = "YYYY-MM-DD",
  className = "",
}) => {
  const nativeDateRef = useRef<HTMLInputElement | null>(null);
  const normalizedValue = toEnglishDigits(value);

  const openNativePicker = () => {
    const el = nativeDateRef.current;
    if (!el) return;
    try {
      if (typeof (el as any).showPicker === "function") {
        (el as any).showPicker();
      } else {
        el.focus();
        el.click();
      }
    } catch {
      el.focus();
    }
  };

  return (
    <div
      onClick={openNativePicker}
      className={`relative flex items-center h-10 sm:h-9 w-full rounded-xl border border-input bg-white px-3 text-xs font-mono cursor-pointer select-none hover:border-purple-300 focus-within:ring-2 focus-within:ring-purple-300 ${className}`}
      dir="ltr"
      lang="en"
    >
      <span className={`flex-1 text-left ${normalizedValue ? "text-slate-900 font-semibold" : "text-slate-400"}`}>
        {normalizedValue || placeholder}
      </span>
      <Calendar className="h-3.5 w-3.5 text-slate-500 shrink-0 ml-2 pointer-events-none" />
      <input
        ref={nativeDateRef}
        type="date"
        lang="en-GB"
        dir="ltr"
        value={normalizedValue}
        onChange={(e) => onChange(toEnglishDigits(e.target.value))}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        aria-label={placeholder}
      />
    </div>
  );
};

interface EnglishNumberInputProps {
  value: string | number;
  onChange: (nextVal: string) => void;
  onBlur?: () => void;
  allowDecimal?: boolean;
  placeholder?: string;
  className?: string;
}

/**
 * حقل أرقام يضمن عرض وإدخال الأرقام الإنجليزية (0-9) على كافة الجوالات وأنظمة Windows العربية
 */
export const EnglishNumberInput: React.FC<EnglishNumberInputProps> = ({
  value,
  onChange,
  onBlur,
  allowDecimal = false,
  placeholder,
  className = "",
}) => {
  const displayVal = value === "" || value === null || value === undefined ? "" : toEnglishDigits(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const converted = toEnglishDigits(e.target.value);
    const pattern = allowDecimal ? /[^0-9.-]/g : /[^0-9]/g;
    onChange(converted.replace(pattern, ""));
  };

  return (
    <Input
      type="text"
      inputMode={allowDecimal ? "decimal" : "numeric"}
      dir="ltr"
      lang="en"
      value={displayVal}
      onChange={handleChange}
      onBlur={onBlur}
      placeholder={placeholder}
      className={`font-mono text-left ${className}`}
    />
  );
};
