// ملف لضمان تحميل React بشكل صحيح في جميع البيئات
import * as React from 'react';
import * as ReactDOMClient from 'react-dom/client';
import ReactDOM from 'react-dom';

// ضمان تحميل React في النطاق العالمي
if (typeof window !== 'undefined') {
  // تأكد من وجود React في النطاق العالمي
  (window as any).React = React;
  (window as any).ReactDOM = {
    ...ReactDOM,
    createRoot: ReactDOMClient.createRoot,
    hydrateRoot: ReactDOMClient.hydrateRoot
  };

  // تأكد من وجود CryptoJS (اختياري)
  if ((window as any).CryptoJS) {
    console.log('✅ CryptoJS is available globally');
  }

  // تأكد من وجود createContext
  if (!React.createContext) {
    console.error('React.createContext is not available!');
  } else {
    console.log('✅ React.createContext is available');
  }

  // تأكد من وجود useState
  if (!React.useState) {
    console.error('React.useState is not available!');
  } else {
    console.log('✅ React.useState is available');
  }

  // تأكد من وجود useEffect
  if (!React.useEffect) {
    console.error('React.useEffect is not available!');
  } else {
    console.log('✅ React.useEffect is available');
  }
}

// تصدير React للاستخدام في باقي التطبيق
export { React, ReactDOM };
export default React;
