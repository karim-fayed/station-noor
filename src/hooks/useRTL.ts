import { useLanguage } from '@/i18n/LanguageContext';
import { 
  isRTL, 
  getTextDirection, 
  getTextAlignment, 
  getRTLMargin, 
  getRTLPadding,
  getDirectionClass,
  getAlignmentClass,
  reverseArrayForRTL,
  formatNumber,
  formatDate,
  formatTime,
  applyRTLText,
  getSpaceClass,
  supportsArabic
} from '@/lib/rtl-utils';

/**
 * Hook لاستخدام ميزات RTL بسهولة في المكونات
 */
export const useRTL = () => {
  const { language } = useLanguage();

  return {
    // اللغة والاتجاه
    isRTL: isRTL(language),
    direction: getTextDirection(language),
    alignment: getTextAlignment(language),
    
    // الفئات المساعدة
    dirClass: getDirectionClass(language),
    alignClass: getAlignmentClass(language),
    
    // دوال التحويل
    getMargin: (margin: string) => getRTLMargin(language, margin),
    getPadding: (padding: string) => getRTLPadding(language, padding),
    getSpace: (space: string) => getSpaceClass(language, space),
    reverseArray: <T>(array: T[]) => reverseArrayForRTL(language, array),
    
    // التنسيق
    formatNumber: (number: number) => formatNumber(language, number),
    formatDate: (date: Date) => formatDate(language, date),
    formatTime: (date: Date) => formatTime(language, date),
    applyRTL: (text: string) => applyRTLText(language, text),
    
    // التحقق
    supportsArabic: supportsArabic(),
    
    // دوال مساعدة إضافية
    /**
     * الحصول على فئة CSS للاتجاه والمحاذاة
     */
    getDirectionStyles: () => ({
      direction: getTextDirection(language),
      textAlign: getTextAlignment(language),
    }),
    
    /**
     * الحصول على خصائص CSS للاتجاه
     */
    getDirectionProps: () => ({
      dir: getTextDirection(language),
      style: {
        textAlign: getTextAlignment(language),
      },
    }),
    
    /**
     * تحويل CSS properties بناءً على اللغة
     */
    transformStyles: (styles: React.CSSProperties): React.CSSProperties => {
      if (!isRTL(language)) return styles;
      
      const rtlStyles: React.CSSProperties = { ...styles };
      
      // عكس الهوامش
      if (styles.marginLeft !== undefined) {
        rtlStyles.marginRight = styles.marginLeft;
        delete rtlStyles.marginLeft;
      }
      if (styles.marginRight !== undefined) {
        rtlStyles.marginLeft = styles.marginRight;
        delete rtlStyles.marginRight;
      }
      
      // عكس الحشوة
      if (styles.paddingLeft !== undefined) {
        rtlStyles.paddingRight = styles.paddingLeft;
        delete rtlStyles.paddingLeft;
      }
      if (styles.paddingRight !== undefined) {
        rtlStyles.paddingLeft = styles.paddingRight;
        delete rtlStyles.paddingRight;
      }
      
      // عكس الموضع
      if (styles.left !== undefined) {
        rtlStyles.right = styles.left;
        delete rtlStyles.left;
      }
      if (styles.right !== undefined) {
        rtlStyles.left = styles.right;
        delete rtlStyles.right;
      }
      
      return rtlStyles;
    },
    
    /**
     * إنشاء فئات CSS ديناميكية للاتجاه
     */
    createDirectionClasses: (baseClass: string, options?: {
      rtlSuffix?: string;
      ltrSuffix?: string;
    }) => {
      const { rtlSuffix = '-rtl', ltrSuffix = '-ltr' } = options || {};
      return `${baseClass}${isRTL(language) ? rtlSuffix : ltrSuffix}`;
    },
    
    /**
     * التحقق من دعم الخطوط العربية
     */
    checkArabicFontSupport: (fontFamily: string = 'Cairo'): Promise<boolean> => {
      return new Promise((resolve) => {
        if (typeof document === 'undefined') {
          resolve(false);
          return;
        }
        
        const testText = 'العربية';
        const testElement = document.createElement('span');
        testElement.style.fontFamily = fontFamily;
        testElement.style.fontSize = '16px';
        testElement.style.position = 'absolute';
        testElement.style.left = '-9999px';
        testElement.textContent = testText;
        
        document.body.appendChild(testElement);
        
        setTimeout(() => {
          const width = testElement.offsetWidth;
          document.body.removeChild(testElement);
          
          // إذا كان العرض أكبر من 0، فالخط مدعوم
          resolve(width > 0);
        }, 100);
      });
    }
  };
};

/**
 * Hook مبسط للتحقق من اتجاه RTL فقط
 */
export const useRTLCheck = (): boolean => {
  const { language } = useLanguage();
  return isRTL(language);
};

/**
 * Hook للحصول على فئة الاتجاه
 */
export const useDirectionClass = (): string => {
  const { language } = useLanguage();
  return getDirectionClass(language);
};

/**
 * Hook للحصول على خصائص الاتجاه
 */
export const useDirectionProps = () => {
  const { language } = useLanguage();
  return {
    dir: getTextDirection(language),
    style: { textAlign: getTextAlignment(language) },
  };
};
