/**
 * نظام مراقبة الأخطاء في بيئة الإنتاج
 * يقوم بتتبع وتسجيل الأخطاء بشكل مفصل لتسهيل التشخيص
 */

interface ErrorReport {
  timestamp: string;
  error: string;
  stack?: string;
  url: string;
  userAgent: string;
  environment: string;
  userId?: string;
  sessionId: string;
  additionalInfo?: any;
}

class ProductionErrorMonitor {
  private sessionId: string;
  private errorQueue: ErrorReport[] = [];
  private isProduction: boolean;

  constructor() {
    this.sessionId = this.generateSessionId();
    this.isProduction = import.meta.env.PROD;
    this.initializeErrorHandlers();
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private initializeErrorHandlers(): void {
    // معالج الأخطاء العامة
    window.addEventListener('error', (event) => {
      this.logError({
        error: event.error?.message || event.message || 'Unknown error',
        stack: event.error?.stack,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        type: 'javascript_error'
      });
    });

    // معالج أخطاء Promise غير المعالجة
    window.addEventListener('unhandledrejection', (event) => {
      this.logError({
        error: event.reason?.message || event.reason || 'Unhandled promise rejection',
        stack: event.reason?.stack,
        type: 'unhandled_promise_rejection'
      });
    });

    // معالج أخطاء الشبكة
    this.interceptFetch();
  }

  private interceptFetch(): void {
    const originalFetch = window.fetch;

    window.fetch = async (...args) => {
      try {
        const response = await originalFetch(...args);

        // تسجيل الأخطاء HTTP
        if (!response.ok) {
          const url = args[0]?.toString() || '';
          const isBootstrapRpc = url.includes('/rpc/execute_sql') || url.includes('/rpc/create_execute_sql_function');

          if (!isBootstrapRpc) {
            this.logError({
              error: `HTTP Error: ${response.status} ${response.statusText}`,
              url: url || 'unknown',
              type: 'http_error',
              status: response.status,
              statusText: response.statusText
            });
          }
        }

        return response;
      } catch (error) {
        this.logError({
          error: `Network Error: ${error instanceof Error ? error.message : 'Unknown network error'}`,
          stack: error instanceof Error ? error.stack : undefined,
          url: args[0]?.toString() || 'unknown',
          type: 'network_error'
        });
        throw error;
      }
    };
  }

  public logError(errorInfo: any): void {
    const errorMessage = errorInfo.error || errorInfo.message || 'Unknown error';

    // تجاهل أخطاء MapBox المؤقتة والشائعة وأخطاء Select
    const ignoredErrors = [
      'signal is aborted without reason',
      'Network Error: signal is aborted',
      'AbortError: signal is aborted',
      'Failed to fetch',
      'NetworkError when attempting to fetch resource',
      'Load failed',
      'The operation was aborted',
      'A <Select.Item /> must have a value prop that is not an empty string'
    ];

    if (ignoredErrors.some(ignored => errorMessage.includes(ignored))) {
      return; // تجاهل هذه الأخطاء
    }

    const errorReport: ErrorReport = {
      timestamp: new Date().toISOString(),
      error: errorMessage,
      stack: errorInfo.stack,
      url: window.location.href,
      userAgent: navigator.userAgent,
      environment: this.isProduction ? 'production' : 'development',
      sessionId: this.sessionId,
      additionalInfo: {
        ...errorInfo,
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight
        },
        connection: (navigator as any).connection ? {
          effectiveType: (navigator as any).connection.effectiveType,
          downlink: (navigator as any).connection.downlink
        } : undefined
      }
    };

    // إضافة التقرير إلى القائمة
    this.errorQueue.push(errorReport);

    // الاحتفاظ بآخر 50 خطأ فقط
    if (this.errorQueue.length > 50) {
      this.errorQueue.shift();
    }

    // طباعة الخطأ في الكونسول (في التطوير فقط)
    if (!this.isProduction) {
      console.error('Error Monitor:', errorReport);
    }

    // محاولة إرسال التقرير إلى الخادم
    this.sendErrorReport(errorReport);
  }

  private async sendErrorReport(errorReport: ErrorReport): Promise<void> {
    // في بيئة الإنتاج، نحاول إرسال التقرير إلى قاعدة البيانات
    if (this.isProduction) {
      try {
        // يمكن إضافة إرسال إلى Supabase هنا إذا أردت
        // await supabase.from('error_logs').insert([errorReport]);

        // حالياً نحفظ في localStorage كنسخة احتياطية
        this.saveToLocalStorage(errorReport);
      } catch (error) {
        // في حالة فشل الإرسال، نحفظ محلياً
        this.saveToLocalStorage(errorReport);
      }
    }
  }

  private saveToLocalStorage(errorReport: ErrorReport): void {
    try {
      const existingErrors = JSON.parse(localStorage.getItem('error_reports') || '[]');
      existingErrors.push(errorReport);

      // الاحتفاظ بآخر 20 خطأ فقط في localStorage
      if (existingErrors.length > 20) {
        existingErrors.splice(0, existingErrors.length - 20);
      }

      localStorage.setItem('error_reports', JSON.stringify(existingErrors));
    } catch (error) {
      // تجاهل أخطاء localStorage
    }
  }

  public getErrorReports(): ErrorReport[] {
    return [...this.errorQueue];
  }

  public clearErrorReports(): void {
    this.errorQueue = [];
    localStorage.removeItem('error_reports');
  }

  public getStoredErrors(): ErrorReport[] {
    try {
      return JSON.parse(localStorage.getItem('error_reports') || '[]');
    } catch {
      return [];
    }
  }

  // دالة خاصة لتسجيل أخطاء التقييم
  public logFeedbackError(error: any, feedbackData?: any): void {
    this.logError({
      error: error.message || error,
      stack: error.stack,
      type: 'feedback_submission_error',
      feedbackData: feedbackData ? {
        customer_name: feedbackData.customer_name,
        quality_rating: feedbackData.quality_rating,
        app_rating: feedbackData.app_rating,
        has_suggestion: !!feedbackData.suggestion,
        has_location: !!(feedbackData.latitude && feedbackData.longitude)
      } : undefined
    });
  }

  // دالة خاصة لتسجيل أخطاء تسجيل الدخول
  public logLoginError(error: any, email?: string): void {
    this.logError({
      error: error.message || error,
      stack: error.stack,
      type: 'login_error',
      loginInfo: {
        email: email ? email.substring(0, 3) + '***' : undefined, // إخفاء معظم الإيميل
        hasEmail: !!email,
        errorCode: error.code,
        errorStatus: error.status
      }
    });
  }
}

// إنشاء مثيل واحد للمراقب
export const errorMonitor = new ProductionErrorMonitor();

// تصدير الكلاس أيضاً للاستخدام المتقدم
export default ProductionErrorMonitor;
