import React from 'react';
import * as ReactDOMClient from 'react-dom/client';
import SimpleApp from './App-simple';

// إنشاء root بطريقة بسيطة
const root = ReactDOMClient.createRoot(
  document.getElementById('root') as HTMLElement
);

// رندر التطبيق البسيط
root.render(
  <React.StrictMode>
    <SimpleApp />
  </React.StrictMode>
);

console.log('✅ التطبيق البسيط تم تحميله بنجاح');
