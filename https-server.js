const express = require('express');
const https = require('https');
const path = require('path');

const app = express();

// تقديم الملفات الثابتة من مجلد dist
app.use(express.static(path.join(__dirname, 'dist')));

// معالجة جميع المسارات لإرجاع index.html (SPA routing)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// إنشاء شهادة SSL ذاتية التوقيع
const createSelfSignedCert = () => {
  try {
    const selfsigned = require('selfsigned');
    const attrs = [{ name: 'commonName', value: '192.168.100.8' }];
    const pems = selfsigned.generate(attrs, { days: 365 });

    return {
      key: pems.private,
      cert: pems.cert
    };
  } catch (error) {
    console.error('Error creating certificate:', error);
    return null;
  }
};

const PORT = process.env.PORT || 4173;

// إنشاء شهادة SSL
const httpsOptions = createSelfSignedCert();

if (!httpsOptions) {
  console.error('❌ Failed to create SSL certificate');
  process.exit(1);
}

// إنشاء خادم HTTPS
const server = https.createServer(httpsOptions, app);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🔒 HTTPS Server running on https://192.168.100.8:${PORT}`);
  console.log(`🔒 HTTPS Server running on https://localhost:${PORT}`);
  console.log('📱 Now you can access location services from mobile devices!');
  console.log('⚠️  You may need to accept the self-signed certificate in your browser');
});

// معالجة الأخطاء
server.on('error', (err) => {
  console.error('HTTPS Server error:', err);
});
