import React, { createContext, useContext, useEffect, useState } from 'react';
import { performSecurityCheck, logSecurityViolation } from '@/utils/securitySanitizer';

interface SecurityContextType {
  isSecurityEnabled: boolean;
  securityLevel: 'low' | 'medium' | 'high';
  violationCount: number;
  lastViolation: Date | null;
  reportViolation: (violation: any) => void;
  getSecurityStatus: () => SecurityStatus;
}

interface SecurityStatus {
  isSecure: boolean;
  level: 'low' | 'medium' | 'high';
  violations: number;
  recommendations: string[];
}

const SecurityContext = createContext<SecurityContextType | undefined>(undefined);

interface SecurityProviderProps {
  children: React.ReactNode;
  securityLevel?: 'low' | 'medium' | 'high';
}

export const SecurityProvider: React.FC<SecurityProviderProps> = ({
  children,
  securityLevel = 'high'
}) => {
  const [isSecurityEnabled, setIsSecurityEnabled] = useState(true);
  const [violationCount, setViolationCount] = useState(0);
  const [lastViolation, setLastViolation] = useState<Date | null>(null);

  // تفعيل الحماية عند تحميل المكون
  useEffect(() => {
    // فحص البيئة
    const isDevelopment = process.env.NODE_ENV === 'development';
    
    // في بيئة التطوير، يمكن تقليل مستوى الحماية
    if (isDevelopment && securityLevel === 'high') {
      console.warn('🔒 Security Provider: Running in development mode with high security');
    }

    // تفعيل مراقبة الأمان
    enableSecurityMonitoring();

    return () => {
      disableSecurityMonitoring();
    };
  }, [securityLevel]);

  // تفعيل مراقبة الأمان
  const enableSecurityMonitoring = () => {
    // مراقبة console للكشف عن محاولات التلاعب
    if (securityLevel === 'high') {
      monitorConsole();
    }

    // مراقبة DevTools
    if (securityLevel === 'high' && process.env.NODE_ENV === 'production') {
      monitorDevTools();
    }

    // مراقبة النسخ واللصق
    monitorClipboard();

    // مراقبة تغييرات DOM المشبوهة
    monitorDOMChanges();
  };

  // إيقاف مراقبة الأمان
  const disableSecurityMonitoring = () => {
    // إزالة مستمعي الأحداث
    document.removeEventListener('copy', handleClipboardEvent);
    document.removeEventListener('paste', handleClipboardEvent);
    document.removeEventListener('keydown', handleKeyboardEvent);
  };

  // مراقبة console
  const monitorConsole = () => {
    const originalLog = console.log;
    const originalWarn = console.warn;
    const originalError = console.error;

    console.log = (...args) => {
      checkConsoleUsage('log', args);
      originalLog.apply(console, args);
    };

    console.warn = (...args) => {
      checkConsoleUsage('warn', args);
      originalWarn.apply(console, args);
    };

    console.error = (...args) => {
      checkConsoleUsage('error', args);
      originalError.apply(console, args);
    };
  };

  // فحص استخدام console
  const checkConsoleUsage = (type: string, args: any[]) => {
    const message = args.join(' ');
    const suspiciousPatterns = [
      /script/i,
      /eval/i,
      /function/i,
      /document\.cookie/i,
      /localStorage/i,
      /sessionStorage/i
    ];

    if (suspiciousPatterns.some(pattern => pattern.test(message))) {
      reportViolation({
        type: 'Suspicious Console Usage',
        details: { type, message: message.substring(0, 100) },
        timestamp: new Date()
      });
    }
  };

  // مراقبة DevTools
  const monitorDevTools = () => {
    let devtools = { open: false, orientation: null };
    
    setInterval(() => {
      if (window.outerHeight - window.innerHeight > 200 || 
          window.outerWidth - window.innerWidth > 200) {
        if (!devtools.open) {
          devtools.open = true;
          reportViolation({
            type: 'DevTools Opened',
            details: { timestamp: new Date() },
            timestamp: new Date()
          });
        }
      } else {
        devtools.open = false;
      }
    }, 500);
  };

  // مراقبة النسخ واللصق
  const monitorClipboard = () => {
    document.addEventListener('copy', handleClipboardEvent);
    document.addEventListener('paste', handleClipboardEvent);
  };

  const handleClipboardEvent = (event: ClipboardEvent) => {
    if (securityLevel === 'high') {
      const selection = window.getSelection()?.toString() || '';
      
      if (selection.length > 1000) {
        reportViolation({
          type: 'Large Clipboard Operation',
          details: { 
            type: event.type, 
            size: selection.length,
            preview: selection.substring(0, 50) + '...'
          },
          timestamp: new Date()
        });
      }
    }
  };

  // مراقبة لوحة المفاتيح
  const handleKeyboardEvent = (event: KeyboardEvent) => {
    // منع بعض اختصارات المطورين في الإنتاج
    if (process.env.NODE_ENV === 'production' && securityLevel === 'high') {
      // F12 (DevTools)
      if (event.key === 'F12') {
        event.preventDefault();
        reportViolation({
          type: 'DevTools Shortcut Blocked',
          details: { key: 'F12' },
          timestamp: new Date()
        });
      }

      // Ctrl+Shift+I (DevTools)
      if (event.ctrlKey && event.shiftKey && event.key === 'I') {
        event.preventDefault();
        reportViolation({
          type: 'DevTools Shortcut Blocked',
          details: { key: 'Ctrl+Shift+I' },
          timestamp: new Date()
        });
      }

      // Ctrl+U (View Source)
      if (event.ctrlKey && event.key === 'u') {
        event.preventDefault();
        reportViolation({
          type: 'View Source Blocked',
          details: { key: 'Ctrl+U' },
          timestamp: new Date()
        });
      }
    }
  };

  // مراقبة تغييرات DOM
  const monitorDOMChanges = () => {
    if (typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === 'childList') {
            mutation.addedNodes.forEach((node) => {
              if (node.nodeType === Node.ELEMENT_NODE) {
                const element = node as Element;
                
                // فحص العناصر المشبوهة
                if (element.tagName === 'SCRIPT' || 
                    element.tagName === 'IFRAME' ||
                    element.tagName === 'OBJECT') {
                  reportViolation({
                    type: 'Suspicious DOM Element Added',
                    details: { 
                      tagName: element.tagName,
                      innerHTML: element.innerHTML.substring(0, 100)
                    },
                    timestamp: new Date()
                  });
                }
              }
            });
          }
        });
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
    }
  };

  // تسجيل مخالفة أمنية
  const reportViolation = (violation: any) => {
    setViolationCount(prev => prev + 1);
    setLastViolation(new Date());

    // تسجيل المخالفة
    logSecurityViolation({
      type: violation.type,
      input: JSON.stringify(violation.details),
      userAgent: navigator.userAgent,
      timestamp: violation.timestamp
    });

    // في حالة تجاوز عدد معين من المخالفات، يمكن اتخاذ إجراءات إضافية
    if (violationCount > 10 && securityLevel === 'high') {
      console.warn('🚨 High number of security violations detected');
      
      // يمكن إضافة إجراءات مثل:
      // - إعادة توجيه المستخدم
      // - تعطيل بعض الوظائف
      // - إرسال تقرير للخادم
    }
  };

  // الحصول على حالة الأمان
  const getSecurityStatus = (): SecurityStatus => {
    const recommendations: string[] = [];

    if (violationCount > 5) {
      recommendations.push('تم اكتشاف نشاط مشبوه متكرر');
    }

    if (process.env.NODE_ENV === 'development') {
      recommendations.push('التطبيق يعمل في بيئة التطوير');
    }

    if (!isSecurityEnabled) {
      recommendations.push('نظام الحماية معطل');
    }

    return {
      isSecure: violationCount < 5 && isSecurityEnabled,
      level: securityLevel,
      violations: violationCount,
      recommendations
    };
  };

  // تفعيل مراقبة لوحة المفاتيح
  useEffect(() => {
    document.addEventListener('keydown', handleKeyboardEvent);
    return () => {
      document.removeEventListener('keydown', handleKeyboardEvent);
    };
  }, [securityLevel]);

  const contextValue: SecurityContextType = {
    isSecurityEnabled,
    securityLevel,
    violationCount,
    lastViolation,
    reportViolation,
    getSecurityStatus
  };

  return (
    <SecurityContext.Provider value={contextValue}>
      {children}
    </SecurityContext.Provider>
  );
};

// Hook لاستخدام السياق الأمني
export const useSecurity = (): SecurityContextType => {
  const context = useContext(SecurityContext);
  if (!context) {
    throw new Error('useSecurity must be used within a SecurityProvider');
  }
  return context;
};

export default SecurityProvider;
