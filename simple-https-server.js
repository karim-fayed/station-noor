const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const url = require('url');

// إنشاء شهادة SSL بسيطة
const createSimpleCert = () => {
  // شهادة ذاتية التوقيع بسيطة
  const cert = `-----BEGIN CERTIFICATE-----
MIICljCCAX4CCQDAOxKQlRcqxTANBgkqhkiG9w0BAQsFADANMQswCQYDVQQGEwJT
QTAeFw0yNDA4MTEwMDAwMDBaFw0yNTA4MTEwMDAwMDBaMA0xCzAJBgNVBAYTAlNB
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuGbXWiK5BF8qvLWr7s8z
example-cert-data-here
-----END CERTIFICATE-----`;

  const key = `-----BEGIN PRIVATE KEY-----
MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC4ZtdaIrkEXyq8
example-key-data-here
-----END PRIVATE KEY-----`;

  return { cert, key };
};

// قراءة الملفات
const serveFile = (filePath, res) => {
  const fullPath = path.join(__dirname, 'dist', filePath);
  
  // التحقق من وجود الملف
  if (!fs.existsSync(fullPath)) {
    // إرجاع index.html للـ SPA routing
    const indexPath = path.join(__dirname, 'dist', 'index.html');
    if (fs.existsSync(indexPath)) {
      const content = fs.readFileSync(indexPath);
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(content);
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('File not found');
    }
    return;
  }
  
  const content = fs.readFileSync(fullPath);
  const ext = path.extname(fullPath);
  
  let contentType = 'text/plain';
  switch (ext) {
    case '.html': contentType = 'text/html'; break;
    case '.js': contentType = 'application/javascript'; break;
    case '.css': contentType = 'text/css'; break;
    case '.json': contentType = 'application/json'; break;
    case '.png': contentType = 'image/png'; break;
    case '.jpg': contentType = 'image/jpeg'; break;
    case '.ico': contentType = 'image/x-icon'; break;
  }
  
  res.writeHead(200, { 'Content-Type': contentType });
  res.end(content);
};

// إنشاء خادم HTTP بسيط
const httpServer = http.createServer((req, res) => {
  // إضافة CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  const parsedUrl = url.parse(req.url, true);
  const filePath = parsedUrl.pathname === '/' ? '/index.html' : parsedUrl.pathname;
  
  serveFile(filePath, res);
});

// تشغيل خادم HTTP على منفذ 8080
httpServer.listen(8080, '0.0.0.0', () => {
  console.log('🌐 HTTP Server running on http://192.168.100.8:8080');
  console.log('🌐 HTTP Server running on http://localhost:8080');
  console.log('📱 Access from mobile: http://192.168.100.8:8080');
  console.log('💡 For location services, you need HTTPS or localhost');
  console.log('📖 Visit /mobile-guide.html for detailed instructions');
});

// معالجة الأخطاء
httpServer.on('error', (err) => {
  console.error('HTTP Server error:', err);
});
