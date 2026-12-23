/**
 * مدير الجلسات - يتعامل مع جلسات المستخدم وتسجيل الخروج التلقائي
 * 
 * يوفر وظائف لإدارة جلسات المستخدم، بما في ذلك:
 * - تسجيل الخروج التلقائي عند إغلاق المتصفح أو التبويب
 * - الحفاظ على الجلسة عند تحديث الصفحة
 * - التعامل مع انتهاء صلاحية الجلسة
 */

import { supabase } from "@/integrations/supabase/client";
import secureStorage from "./secureStorage";
import logger from "@/utils/logger";

// مفاتيح لتخزين بيانات الجلسة
const SESSION_ID_KEY = 'noor_session_id';
const LAST_ACTIVITY_KEY = 'noor_last_activity';
const SESSION_STORAGE_KEY = 'noor_browser_session';

// مدة الخمول المسموح بها (30 دقيقة = 30 * 60 * 1000 مللي ثانية)
const IDLE_TIMEOUT = 30 * 60 * 1000;

/**
 * إنشاء معرف جلسة فريد
 */
const generateSessionId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
};

/**
 * تحديث وقت آخر نشاط
 */
const updateLastActivity = (): void => {
  try {
    secureStorage.setItem(LAST_ACTIVITY_KEY, Date.now().toString(), true);
  } catch (err) {
    // تجاهل الأخطاء الصامتة
  }
};

/**
 * التحقق من انتهاء وقت الخمول
 */
const checkIdleTimeout = async (): Promise<boolean> => {
  try {
    const lastActivity = secureStorage.getItem<string | null>(LAST_ACTIVITY_KEY, null);
    if (!lastActivity) return false;

    const lastTime = parseInt(lastActivity, 10);
    const currentTime = Date.now();

    if (currentTime - lastTime > IDLE_TIMEOUT) {
      logger.debug('انتهت صلاحية الجلسة بسبب الخمول');
      await logoutAndCleanup();
      // توجيه صامت لصفحة تسجيل الدخول
      if (window.location.pathname.startsWith('/admin') && !window.location.pathname.includes('/admin/login')) {
        window.location.href = '/admin/login';
      }
      return true;
    }
    return false;
  } catch (error) {
    return false;
  }
};

/**
 * تهيئة مدير الجلسات
 */
export const initializeSession = async (): Promise<void> => {
  try {
    logger.debug('بدء تهيئة مدير الجلسات');

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    // تهيئة البيانات
    const sessionId = generateSessionId();
    secureStorage.setItem(SESSION_ID_KEY, sessionId, true);
    secureStorage.setItem(LAST_ACTIVITY_KEY, Date.now().toString(), true);
    sessionStorage.setItem(SESSION_STORAGE_KEY, 'true');

    // إعداد مراقب النشاط
    setupActivityListeners();

    // بدء التحقق الدوري من الخمول (كل دقيقة)
    startIdleCheck();

    logger.debug('تم تهيئة مدير الجلسات بنجاح');
  } catch (error) {
    logger.error('خطأ في تهيئة مدير الجلسات:', error);
  }
};

let activityListenersAttached = false;
const setupActivityListeners = () => {
  if (activityListenersAttached) return;

  const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'mousemove'];
  events.forEach(event => {
    window.addEventListener(event, updateLastActivity, { passive: true });
  });

  activityListenersAttached = true;
};

let idleCheckInterval: any = null;
const startIdleCheck = () => {
  if (idleCheckInterval) clearInterval(idleCheckInterval);
  idleCheckInterval = setInterval(checkIdleTimeout, 60000); // تحقق كل دقيقة
};

/**
 * التحقق من حالة الجلسة عند تحميل الصفحة
 */
export const checkSessionOnLoad = async (): Promise<boolean> => {
  try {
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
      clearSessionData();
      return false;
    }

    // التحقق من وجود حالة تسجيل الدخول في sessionStorage
    // إذا كانت مفقودة، فهذا يعني إغلاق المتصفح/التبويب
    const hasBrowserSession = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!hasBrowserSession) {
      logger.debug('تم إغلاق المتصفح مسبقاً، تسجيل الخروج');
      await logoutAndCleanup();
      return false;
    }

    // التحقق من الخمول فوراً عند التحميل
    const isTimedOut = await checkIdleTimeout();
    if (isTimedOut) return false;

    // إعادة تفعيل المستمعين والمراقبين
    setupActivityListeners();
    startIdleCheck();
    updateLastActivity();

    return true;
  } catch (error) {
    logger.error('خطأ في التحقق من حالة الجلسة:', error);
    clearSessionData();
    return false;
  }
};

/**
 * مسح بيانات الجلسة محلياً
 */
export const clearSessionData = (): void => {
  try {
    secureStorage.removeItem(SESSION_ID_KEY);
    secureStorage.removeItem(LAST_ACTIVITY_KEY);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);

    // إيقاف الفواصل الزمنية
    if (idleCheckInterval) {
      clearInterval(idleCheckInterval);
      idleCheckInterval = null;
    }

    // إزالة المستمعين (اختياري، المتصفح سينظفهم عند التوجيه)
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'mousemove'];
    events.forEach(event => {
      window.removeEventListener(event, updateLastActivity);
    });
    activityListenersAttached = false;

    logger.debug('تم مسح بيانات الجلسة محلياً');
  } catch (error) {
    logger.error('خطأ في مسح بيانات الجلسة:', error);
  }
};

/**
 * تسجيل الخروج وتنظيف الجلسة بالكامل
 */
export const logoutAndCleanup = async (): Promise<void> => {
  try {
    clearSessionData();
    stopHeartbeat();

    await supabase.auth.signOut();
    localStorage.clear();
    sessionStorage.clear();

    logger.debug('تم تسجيل الخروج وتنظيف الجلسة بالكامل');
  } catch (error) {
    logger.error('خطأ في عملية تسجيل الخروج:', error);
  }
};

let heartbeatInterval: any = null;
export const startHeartbeat = () => {
  if (heartbeatInterval) return;

  const sessionId = secureStorage.getItem<string | null>(SESSION_ID_KEY, null);
  if (!sessionId) return;

  const runHeartbeat = async () => {
    try {
      const { userActivityService } = await import("@/services/userActivityService");
      await userActivityService.updateUserSession(sessionId);
    } catch (err) {
      // صامت
    }
  };

  runHeartbeat();
  heartbeatInterval = setInterval(runHeartbeat, 120000);
};

export const stopHeartbeat = () => {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }
};

export const sessionManager = {
  initializeSession,
  checkSessionOnLoad,
  clearSessionData,
  logoutAndCleanup,
  startHeartbeat,
  stopHeartbeat
};

export default sessionManager;
