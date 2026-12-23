/**
 * إصلاح مشاكل المصادقة في الإنتاج
 * Authentication fixes for production environment
 */

import { supabase } from '@/integrations/supabase/client';
import logger from '@/utils/logger';

/**
 * إصلاح مشاكل تسجيل الدخول في الإنتاج
 */
export const fixProductionAuth = async () => {
  try {
    console.log('🧹 Starting auth cleanup process');

    // مسح localStorage فقط (تجنب signOut لتجنب مشاكل Kaspersky)
    if (typeof window !== 'undefined') {
      // مسح جميع مفاتيح Supabase
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.includes('supabase') || key.includes('sb-'))) {
          keysToRemove.push(key);
        }
      }

      keysToRemove.forEach(key => {
        try {
          localStorage.removeItem(key);
        } catch (removeError) {
          console.debug(`Error removing key ${key}:`, removeError);
        }
      });

      // مسح sessionStorage أيضاً
      try {
        sessionStorage.clear();
      } catch (sessionError) {
        console.debug('Error clearing sessionStorage:', sessionError);
      }

      console.log(`✅ Cleared ${keysToRemove.length} auth storage keys`);
    }

    return true;
  } catch (error) {
    console.error('❌ Error fixing production auth:', error);
    return false;
  }
};

/**
 * تسجيل دخول محسن للإنتاج
 */
export const productionSignIn = async (email: string, password: string) => {
  try {
    console.log('🔐 Starting production sign in process');
    console.log('📧 Email:', email);
    console.log('🌐 Environment:', import.meta.env.MODE);
    console.log('🔗 Supabase URL:', import.meta.env.VITE_SUPABASE_URL);

    // تنظيف البيانات (لا نغير كلمة المرور أبداً)
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password; // لا نطبق trim على كلمة المرور

    // التحقق من صحة البيانات
    if (!cleanEmail || !cleanPassword) {
      console.error('❌ Missing credentials');
      throw new Error('Email and password are required');
    }

    // محاولة تسجيل الدخول مباشرة أولاً
    console.log('🚀 Attempting direct sign in');

    // فحص سلامة كائن supabase قبل الطلب
    if (!supabase || !supabase.auth) {
      console.error('❌ Supabase client is not initialized');
      throw new Error('Supabase initialization failed');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: cleanPassword
    });

    if (error) {
      console.error('❌ Production sign in error:', error);

      // فحص آمن للخطأ قبل الوصول للمؤشرات
      const errorMessage = error?.message || 'Unknown authentication error';
      const errorStatus = error?.status || 500;

      // إذا كان الخطأ متعلق بالجلسة، امسح الجلسات القديمة وحاول مرة أخرى
      if (errorMessage.includes('session') || errorStatus === 400) {
        console.log('🧹 Clearing old sessions and retrying');

        // مسح الجلسات القديمة
        await fixProductionAuth();

        // انتظار قصير
        await new Promise(resolve => setTimeout(resolve, 800));

        // محاولة مرة أخرى مع فحص إضافي
        console.log('🔄 Retrying sign in');
        const retryResult = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPassword
        });

        if (retryResult.error) {
          console.error('❌ Retry sign in failed:', retryResult.error);
          throw retryResult.error;
        }

        console.log('✅ Retry sign in successful');
        return retryResult;
      }

      throw error;
    }

    // فحص أمني لكائن البيانات قبل العودة
    if (!data || !data.user) {
      console.error('❌ Sign in returned success but missing user data');
      throw new Error('Authentication failed: Missing response data');
    }

    console.log('✅ Direct sign in successful');
    console.log('👤 User:', data.user.email);
    return { data, error: null };
  } catch (error) {
    console.error('💥 Error in production sign in:', error);
    throw error;
  }
};

/**
 * التحقق من حالة المصادقة
 */
export const checkAuthStatus = async () => {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();

    if (error) {
      logger.error('Error checking auth status:', error);
      return null;
    }

    return session;
  } catch (error) {
    logger.error('Error in checkAuthStatus:', error);
    return null;
  }
};

/**
 * إعادة تعيين المصادقة
 */
export const resetAuth = async () => {
  try {
    // تسجيل الخروج
    await supabase.auth.signOut();

    // مسح التخزين المحلي
    if (typeof window !== 'undefined') {
      localStorage.clear();
      sessionStorage.clear();
    }

    // إعادة تحميل الصفحة
    if (typeof window !== 'undefined') {
      window.location.reload();
    }

    return true;
  } catch (error) {
    logger.error('Error resetting auth:', error);
    return false;
  }
};

export default {
  fixProductionAuth,
  productionSignIn,
  checkAuthStatus,
  resetAuth
};
