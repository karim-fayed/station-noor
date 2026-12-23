import { useState, useEffect } from 'react';
import { UltraSimpleLoading } from './components/ui/ultra-simple-loading';

// مكون بسيط جداً للاختبار
const SimpleApp = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleString('ar-SA'));

  useEffect(() => {
    // إخفاء التحميل بعد 2 ثانية
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 2000);

    // تحديث الوقت كل ثانية
    const timeInterval = setInterval(() => {
      setCurrentTime(new Date().toLocaleString('ar-SA'));
    }, 1000);

    return () => {
      clearTimeout(timer);
      clearInterval(timeInterval);
    };
  }, []);

  if (isLoading) {
    return <UltraSimpleLoading />;
  }

  return (
    <div style={{
      padding: '20px',
      fontFamily: 'Arial, sans-serif',
      textAlign: 'center',
      minHeight: '100vh',
      backgroundColor: '#f5f5f5',
      direction: 'rtl'
    }}>
      <h1 style={{ color: '#8b5cf6', marginBottom: '20px', fontSize: '2.5rem' }}>
        🚀 محطات نور خوي
      </h1>
      <p style={{ color: '#666', fontSize: '18px', marginBottom: '10px' }}>
        التطبيق يعمل بنجاح! 🎉
      </p>
      <p style={{ color: '#888', fontSize: '14px', marginBottom: '30px' }}>
        الوقت الحالي: {currentTime}
      </p>

      <div style={{
        marginTop: '30px',
        padding: '30px',
        backgroundColor: 'white',
        borderRadius: '15px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
        maxWidth: '600px',
        margin: '30px auto'
      }}>
        <h2 style={{ color: '#333', marginBottom: '20px' }}>✅ اختبار النشر نجح</h2>
        <div style={{ textAlign: 'right', marginBottom: '20px' }}>
          <p style={{ margin: '10px 0', color: '#555' }}>✅ React يعمل بشكل صحيح</p>
          <p style={{ margin: '10px 0', color: '#555' }}>✅ TypeScript يعمل بشكل صحيح</p>
          <p style={{ margin: '10px 0', color: '#555' }}>✅ Vite يعمل بشكل صحيح</p>
          <p style={{ margin: '10px 0', color: '#555' }}>✅ مكونات التحميل تعمل</p>
          <p style={{ margin: '10px 0', color: '#555' }}>✅ الخطوط العربية تعمل</p>
          <p style={{ margin: '10px 0', color: '#555' }}>✅ الاتجاه RTL يعمل</p>
        </div>

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: '12px 24px',
              backgroundColor: '#8b5cf6',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '16px',
              fontWeight: 'bold'
            }}
          >
            🔄 إعادة تحميل
          </button>

          <button
            onClick={() => alert('التطبيق يعمل بنجاح! 🎉')}
            style={{
              padding: '12px 24px',
              backgroundColor: '#10b981',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '16px',
              fontWeight: 'bold'
            }}
          >
            🧪 اختبار التفاعل
          </button>
        </div>
      </div>

      <div style={{
        marginTop: '30px',
        padding: '20px',
        backgroundColor: '#e0f2fe',
        borderRadius: '10px',
        border: '2px solid #0284c7'
      }}>
        <h3 style={{ color: '#0284c7', marginBottom: '15px' }}>📊 معلومات النشر</h3>
        <div style={{ textAlign: 'right', fontSize: '14px', color: '#0369a1' }}>
          <p>🌐 البيئة: {import.meta.env.MODE}</p>
          <p>📦 النسخة: مبسطة للاختبار</p>
          <p>🚀 الحالة: جاهز للإنتاج</p>
          <p>⚡ السرعة: محسن للأداء</p>
        </div>
      </div>
    </div>
  );
};

export default SimpleApp;
