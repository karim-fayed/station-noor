// تحميل React setup أولاً
import './react-setup';

import React from 'react'
import { createRoot } from 'react-dom/client'
import { StrictMode } from 'react'
import App from './App.tsx'
import './index.css'
import { LanguageProvider } from './i18n/LanguageContext'
import { UserLocationProvider } from './hooks/useUserLocation'
import { LocationProvider } from './contexts/LocationContext'
import ErrorBoundary from './components/ErrorBoundary'
import { initEmergencyDiagnostics } from './utils/emergencyDiagnostics'

// تشغيل التشخيص الطارئ في وضع التطوير فقط لتجنب التأثير على سرعة التحميل
if (import.meta.env.DEV) {
  initEmergencyDiagnostics();
}

// تحسين أداء التحميل الأولي
const root = document.getElementById("root");
if (!root) {
  console.error('❌ Root element not found!');
  throw new Error('Root element not found');
}

// استخدام StrictMode في وضع التطوير فقط
const isDevelopment = import.meta.env.DEV;

const app = isDevelopment ? (
  <StrictMode>
    <ErrorBoundary>
      <LanguageProvider>
        <LocationProvider>
          <UserLocationProvider>
            <App />
          </UserLocationProvider>
        </LocationProvider>
      </LanguageProvider>
    </ErrorBoundary>
  </StrictMode>
) : (
  <ErrorBoundary>
    <LanguageProvider>
      <LocationProvider>
        <UserLocationProvider>
          <App />
        </UserLocationProvider>
      </LocationProvider>
    </LanguageProvider>
  </ErrorBoundary>
);

try {
  createRoot(root).render(app);
  console.log('✅ App rendered successfully');
} catch (error) {
  console.error('❌ Failed to render app:', error);

  // عرض رسالة خطأ بسيطة
  root.innerHTML = `
    <div style="
      padding: 40px;
      text-align: center;
      font-family: Arial, sans-serif;
      background: #f8f9fa;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <div style="
        background: white;
        padding: 30px;
        border-radius: 8px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        max-width: 500px;
      ">
        <h1 style="color: #dc3545; margin-bottom: 20px;">⚠️ خطأ في تحميل التطبيق</h1>
        <p style="color: #6c757d; margin-bottom: 20px;">
          نعتذر، حدث خطأ في تحميل التطبيق. يرجى إعادة تحميل الصفحة.
        </p>
        <button onclick="window.location.reload()" style="
          background: #007bff;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
        ">
          🔄 إعادة تحميل
        </button>
      </div>
    </div>
  `;
}
