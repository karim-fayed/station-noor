/**
 * أدوات التشخيص الطارئة للصفحة البيضاء
 */

import React from 'react';
import * as ReactDOMClient from 'react-dom/client';
import { getEnvironmentInfo, checkRequiredEnvironmentVariables } from '@/config/environment';

/**
 * تشخيص سريع للمشاكل الحرجة
 */
export const runEmergencyDiagnostics = async (): Promise<boolean> => {
  console.log('🚨 تشخيص طارئ للصفحة البيضاء');
  console.log('='.repeat(50));

  try {
    // 1. فحص البيئة الأساسية
    console.log('📊 فحص البيئة:');
    const envInfo = getEnvironmentInfo();
    console.log('- الوضع:', envInfo.mode);
    console.log('- الإنتاج:', envInfo.prod);
    console.log('- Base URL:', envInfo.baseUrl);

    // 2. فحص متغيرات البيئة الحرجة
    console.log('🔧 فحص متغيرات البيئة:');
    const hasRequiredVars = checkRequiredEnvironmentVariables();

    if (!hasRequiredVars) {
      console.error('❌ متغيرات البيئة مفقودة - هذا قد يكون سبب الصفحة البيضاء!');
      return false;
    }

    // 3. فحص المكتبات
    console.log('📚 فحص المكتبات:');
    checkLibraries();

    // 4. فحص React
    console.log('⚛️ فحص React:');
    await checkReact();

    // 5. فحص DOM
    console.log('🌐 فحص DOM:');
    checkDOM();

    // 6. فحص الأخطاء في Console
    console.log('🐛 فحص الأخطاء:');
    checkConsoleErrors();

    console.log('✅ التشخيص الطارئ مكتمل');
    return true;

  } catch (error) {
    console.error('❌ خطأ في التشخيص الطارئ:', error);
    return false;
  }
};

/**
 * فحص المكتبات الأساسية
 */
const checkLibraries = () => {
  try {
    const libs = {
      'React': !!(window as any).React,
      'ReactDOM': !!(window as any).ReactDOM,
      'CryptoJS': !!(window as any).CryptoJS || !!((window as any).CryptoJSNamespace),
      'createRoot': !!((window as any).ReactDOM && (window as any).ReactDOM.createRoot),
      'hydrateRoot': !!((window as any).ReactDOM && (window as any).ReactDOM.hydrateRoot)
    };

    Object.entries(libs).forEach(([name, available]) => {
      console.log(`${available ? '✅' : '❌'} ${name} ${available ? 'محمل' : 'غير محمل'}`);
    });

    if ((window as any).React) {
      console.log('- React Version:', (window as any).React.version);
    }
  } catch (error) {
    console.error('❌ خطأ في فحص المكتبات:', error);
  }
};

/**
 * فحص React والمكونات الأساسية
 */
const checkReact = async () => {
  try {
    console.log('✅ React محمل، الإصدار:', React.version);
    console.log('✅ React DOM Client محمل');

    // فحص العنصر الجذر
    const rootElement = document.getElementById('root');
    if (rootElement) {
      console.log('✅ عنصر #root موجود');
      console.log('- محتوى العنصر:', rootElement.innerHTML.length > 0 ? 'موجود' : 'فارغ');
    } else {
      console.error('❌ عنصر #root مفقود!');
    }

  } catch (error) {
    console.error('❌ خطأ في تحميل React:', error);
    throw error;
  }
};

/**
 * فحص DOM والعناصر المطلوبة
 */
const checkDOM = () => {
  try {
    console.log('📄 حالة الصفحة:');
    console.log('- العنوان:', document.title);
    console.log('- الجاهزية:', document.readyState);
    console.log('- عدد العناصر:', document.querySelectorAll('*').length);

    // فحص العناصر المهمة
    const importantElements = {
      'html': document.documentElement,
      'head': document.head,
      'body': document.body,
      '#root': document.getElementById('root')
    };

    Object.entries(importantElements).forEach(([selector, element]) => {
      if (element) {
        console.log(`✅ ${selector} موجود`);
      } else {
        console.error(`❌ ${selector} مفقود!`);
      }
    });

    // فحص الـ scripts
    const scripts = document.querySelectorAll('script');
    console.log('📜 عدد الـ scripts:', scripts.length);

    scripts.forEach((script, index) => {
      if (script.src) {
        console.log(`- Script ${index + 1}:`, script.src);
      }
    });

  } catch (error) {
    console.error('❌ خطأ في فحص DOM:', error);
  }
};

/**
 * فحص الأخطاء في Console
 */
const checkConsoleErrors = () => {
  try {
    // تسجيل معلومات المتصفح
    console.log('🌐 معلومات المتصفح:');
    console.log('- User Agent:', navigator.userAgent);
    console.log('- اللغة:', navigator.language);
    console.log('- الاتصال:', navigator.onLine ? 'متصل' : 'غير متصل');

    // فحص دعم الميزات المطلوبة
    const features = {
      'Fetch API': typeof fetch !== 'undefined',
      'Local Storage': typeof localStorage !== 'undefined',
      'Session Storage': typeof sessionStorage !== 'undefined',
      'WebGL': !!document.createElement('canvas').getContext('webgl')
    };

    console.log('🔧 دعم الميزات:');
    Object.entries(features).forEach(([feature, supported]) => {
      console.log(`${supported ? '✅' : '❌'} ${feature}`);
    });

  } catch (error) {
    console.error('❌ خطأ في فحص Console:', error);
  }
};

/**
 * عرض معلومات التشخيص في الصفحة
 */
export const displayDiagnosticsOnPage = () => {
  const diagnosticsDiv = document.createElement('div');
  diagnosticsDiv.id = 'emergency-diagnostics';
  diagnosticsDiv.style.cssText = `
    position: fixed;
    top: 10px;
    right: 10px;
    background: #f8f9fa;
    border: 2px solid #dc3545;
    border-radius: 8px;
    padding: 15px;
    max-width: 400px;
    z-index: 9999;
    font-family: monospace;
    font-size: 12px;
    box-shadow: 0 4px 6px rgba(0,0,0,0.1);
  `;

  diagnosticsDiv.innerHTML = `
    <h3 style="margin: 0 0 10px 0; color: #dc3545;">🚨 تشخيص الصفحة البيضاء</h3>
    <div id="diagnostics-content">جاري التشخيص...</div>
    <button onclick="this.parentElement.remove()" style="
      margin-top: 10px;
      padding: 5px 10px;
      background: #dc3545;
      color: white;
      border: none;
      border-radius: 4px;
      cursor: pointer;
    ">إغلاق</button>
  `;

  document.body.appendChild(diagnosticsDiv);

  // تشغيل التشخيص وعرض النتائج
  runEmergencyDiagnostics().then(success => {
    const content = document.getElementById('diagnostics-content');
    if (content) {
      content.innerHTML = `
        <div>الحالة: ${success ? '✅ مكتمل' : '❌ فشل'}</div>
        <div>الوقت: ${new Date().toLocaleTimeString()}</div>
        <div>تحقق من Console للتفاصيل</div>
      `;
    }
  });
};

/**
 * تشغيل التشخيص عند تحميل الصفحة
 */
export const initEmergencyDiagnostics = () => {
  if (typeof window !== 'undefined') {
    // تشغيل التشخيص عند تحميل الصفحة
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', runEmergencyDiagnostics);
    } else {
      runEmergencyDiagnostics();
    }

    // إضافة معالج للأخطاء العامة
    window.addEventListener('error', (event) => {
      console.error('🚨 خطأ عام في الصفحة:', event.error);
      console.error('📍 المصدر:', event.filename, 'السطر:', event.lineno);
    });

    // إضافة معالج لأخطاء Promise مع تصفية أخطاء Geolocation
    window.addEventListener('unhandledrejection', (event) => {
      // تصفية أخطاء Geolocation المتوقعة
      if (event.reason && event.reason.constructor && event.reason.constructor.name === 'GeolocationPositionError') {
        // منع عرض أخطاء Geolocation في وحدة التحكم لأنها مُعالجة
        event.preventDefault();
        console.log('🔍 Geolocation error handled:', event.reason.message);
        return;
      }

      console.error('🚨 Promise مرفوض:', event.reason);
    });
  }
};
