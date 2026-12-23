// Production Diagnostics Tool
// أداة تشخيص مشاكل الإنتاج

import { supabase } from '@/integrations/supabase/client';
import logger from './logger';

interface DiagnosticResult {
  test: string;
  status: 'success' | 'error' | 'warning';
  message: string;
  details?: any;
}

class ProductionDiagnostics {
  private results: DiagnosticResult[] = [];

  /**
   * تشغيل جميع اختبارات التشخيص
   */
  async runAllTests(): Promise<DiagnosticResult[]> {
    this.results = [];
    
    console.log('🔍 بدء تشخيص مشاكل الإنتاج...');
    
    await this.testEnvironmentVariables();
    await this.testSupabaseConnection();
    await this.testSupabaseAuth();
    await this.testNetworkConnectivity();
    await this.testBrowserCompatibility();
    await this.testCORSSettings();
    await this.testSSLCertificate();
    
    this.printResults();
    return this.results;
  }

  /**
   * اختبار متغيرات البيئة
   */
  private async testEnvironmentVariables(): Promise<void> {
    try {
      const requiredVars = [
        'VITE_SUPABASE_URL',
        'VITE_SUPABASE_ANON_KEY'
      ];

      const missingVars = requiredVars.filter(varName => !import.meta.env[varName]);
      
      if (missingVars.length > 0) {
        this.addResult('Environment Variables', 'error', 
          `متغيرات البيئة المفقودة: ${missingVars.join(', ')}`);
      } else {
        this.addResult('Environment Variables', 'success', 
          'جميع متغيرات البيئة المطلوبة موجودة');
      }

      // التحقق من صحة URL
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      if (supabaseUrl && !supabaseUrl.startsWith('https://')) {
        this.addResult('Supabase URL', 'warning', 
          'رابط Supabase لا يستخدم HTTPS');
      }

    } catch (error) {
      this.addResult('Environment Variables', 'error', 
        'خطأ في فحص متغيرات البيئة', error);
    }
  }

  /**
   * اختبار الاتصال بـ Supabase
   */
  private async testSupabaseConnection(): Promise<void> {
    try {
      const startTime = Date.now();
      
      // محاولة الحصول على معلومات المشروع
      const { data, error } = await supabase
        .from('admin_users')
        .select('count')
        .limit(1);

      const responseTime = Date.now() - startTime;

      if (error) {
        this.addResult('Supabase Connection', 'error', 
          `فشل الاتصال بـ Supabase: ${error.message}`, error);
      } else {
        this.addResult('Supabase Connection', 'success', 
          `تم الاتصال بـ Supabase بنجاح (${responseTime}ms)`);
      }

    } catch (error) {
      this.addResult('Supabase Connection', 'error', 
        'خطأ في اختبار الاتصال بـ Supabase', error);
    }
  }

  /**
   * اختبار مصادقة Supabase
   */
  private async testSupabaseAuth(): Promise<void> {
    try {
      // التحقق من حالة المصادقة الحالية
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) {
        this.addResult('Supabase Auth', 'error', 
          `خطأ في جلسة المصادقة: ${sessionError.message}`, sessionError);
        return;
      }

      if (sessionData.session) {
        this.addResult('Supabase Auth', 'success', 
          'المستخدم مسجل الدخول حالياً');
      } else {
        this.addResult('Supabase Auth', 'warning', 
          'لا يوجد مستخدم مسجل الدخول');
      }

      // اختبار إعدادات المصادقة
      const authSettings = supabase.auth;
      this.addResult('Auth Settings', 'success', 
        'إعدادات المصادقة تم تحميلها بنجاح', {
          autoRefreshToken: authSettings.autoRefreshToken,
          persistSession: authSettings.persistSession
        });

    } catch (error) {
      this.addResult('Supabase Auth', 'error', 
        'خطأ في اختبار المصادقة', error);
    }
  }

  /**
   * اختبار الاتصال بالشبكة
   */
  private async testNetworkConnectivity(): Promise<void> {
    try {
      // اختبار الاتصال بالإنترنت
      const online = navigator.onLine;
      
      if (!online) {
        this.addResult('Network Connectivity', 'error', 
          'لا يوجد اتصال بالإنترنت');
        return;
      }

      // اختبار سرعة الاتصال
      const startTime = Date.now();
      const response = await fetch('https://www.google.com/favicon.ico', { 
        mode: 'no-cors',
        cache: 'no-cache'
      });
      const responseTime = Date.now() - startTime;

      this.addResult('Network Connectivity', 'success', 
        `الاتصال بالإنترنت متاح (${responseTime}ms)`);

    } catch (error) {
      this.addResult('Network Connectivity', 'error', 
        'مشكلة في الاتصال بالشبكة', error);
    }
  }

  /**
   * اختبار توافق المتصفح
   */
  private async testBrowserCompatibility(): Promise<void> {
    try {
      const userAgent = navigator.userAgent;
      const features = {
        localStorage: typeof Storage !== 'undefined',
        sessionStorage: typeof sessionStorage !== 'undefined',
        fetch: typeof fetch !== 'undefined',
        promises: typeof Promise !== 'undefined',
        es6: typeof Symbol !== 'undefined'
      };

      const unsupportedFeatures = Object.entries(features)
        .filter(([, supported]) => !supported)
        .map(([feature]) => feature);

      if (unsupportedFeatures.length > 0) {
        this.addResult('Browser Compatibility', 'error', 
          `ميزات غير مدعومة: ${unsupportedFeatures.join(', ')}`, { userAgent });
      } else {
        this.addResult('Browser Compatibility', 'success', 
          'المتصفح يدعم جميع الميزات المطلوبة', { userAgent });
      }

    } catch (error) {
      this.addResult('Browser Compatibility', 'error', 
        'خطأ في فحص توافق المتصفح', error);
    }
  }

  /**
   * اختبار إعدادات CORS
   */
  private async testCORSSettings(): Promise<void> {
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      
      if (!supabaseUrl) {
        this.addResult('CORS Settings', 'error', 'رابط Supabase غير محدد');
        return;
      }

      // محاولة طلب OPTIONS للتحقق من CORS
      const response = await fetch(`${supabaseUrl}/rest/v1/`, {
        method: 'OPTIONS',
        headers: {
          'Origin': window.location.origin,
          'Access-Control-Request-Method': 'GET'
        }
      });

      if (response.ok) {
        this.addResult('CORS Settings', 'success', 
          'إعدادات CORS تعمل بشكل صحيح');
      } else {
        this.addResult('CORS Settings', 'warning', 
          `استجابة CORS غير متوقعة: ${response.status}`);
      }

    } catch (error) {
      this.addResult('CORS Settings', 'error', 
        'خطأ في اختبار CORS', error);
    }
  }

  /**
   * اختبار شهادة SSL
   */
  private async testSSLCertificate(): Promise<void> {
    try {
      const isHTTPS = window.location.protocol === 'https:';
      
      if (!isHTTPS && window.location.hostname !== 'localhost') {
        this.addResult('SSL Certificate', 'warning', 
          'الموقع لا يستخدم HTTPS');
      } else {
        this.addResult('SSL Certificate', 'success', 
          'شهادة SSL صالحة أو بيئة تطوير محلية');
      }

    } catch (error) {
      this.addResult('SSL Certificate', 'error', 
        'خطأ في فحص شهادة SSL', error);
    }
  }

  /**
   * إضافة نتيجة اختبار
   */
  private addResult(test: string, status: 'success' | 'error' | 'warning', message: string, details?: any): void {
    this.results.push({ test, status, message, details });
  }

  /**
   * طباعة النتائج
   */
  private printResults(): void {
    console.log('\n📊 نتائج التشخيص:');
    console.log('='.repeat(50));
    
    this.results.forEach(result => {
      const icon = result.status === 'success' ? '✅' : 
                   result.status === 'error' ? '❌' : '⚠️';
      
      console.log(`${icon} ${result.test}: ${result.message}`);
      
      if (result.details) {
        console.log('   التفاصيل:', result.details);
      }
    });
    
    const errorCount = this.results.filter(r => r.status === 'error').length;
    const warningCount = this.results.filter(r => r.status === 'warning').length;
    
    console.log('\n📈 الملخص:');
    console.log(`   الأخطاء: ${errorCount}`);
    console.log(`   التحذيرات: ${warningCount}`);
    console.log(`   النجاحات: ${this.results.length - errorCount - warningCount}`);
  }

  /**
   * الحصول على النتائج
   */
  getResults(): DiagnosticResult[] {
    return this.results;
  }
}

// إنشاء مثيل واحد
export const productionDiagnostics = new ProductionDiagnostics();

// تصدير دالة سريعة للتشخيص
export const runQuickDiagnostics = async (): Promise<DiagnosticResult[]> => {
  return await productionDiagnostics.runAllTests();
};

export default productionDiagnostics;
