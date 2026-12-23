import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 4000;
const DIST_DIR = path.join(__dirname, 'dist');

// MIME types
const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json'
};

const server = http.createServer((req, res) => {
  const timestamp = new Date().toLocaleTimeString();
  console.log(`${timestamp} ${req.method} ${req.url}`);

  // معالجة API calls
  if (req.url.startsWith('/api/stations')) {
    console.log('⚠️ API call to /api/stations - returning mock data');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      message: 'API endpoint not implemented yet',
      stations: []
    }));
    return;
  }

  // تحديد مسار الملف
  let filePath = path.join(DIST_DIR, req.url === '/' ? 'index.html' : req.url);

  // مسارات SPA - إرجاع index.html
  const spaRoutes = ['/admin', '/services', '/contact', '/security-examples'];
  const isSpaRoute = spaRoutes.some(route => 
    req.url === route || req.url.startsWith(route + '/')
  );

  if (isSpaRoute) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  // تحقق من وجود الملف
  fs.access(filePath, fs.constants.F_OK, (err) => {
    if (err) {
      // إذا لم يوجد الملف، أرسل index.html (SPA fallback)
      filePath = path.join(DIST_DIR, 'index.html');
    }

    // قراءة الملف
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('File not found');
        console.log(`❌ 404: ${req.url}`);
        return;
      }

      // تحديد MIME type
      const ext = path.extname(filePath);
      const contentType = mimeTypes[ext] || 'text/plain';

      res.writeHead(200, { 'Content-Type': contentType });
      res.end(data);
      console.log(`✅ 200: ${req.url} (${contentType})`);
    });
  });
});

server.listen(PORT, () => {
  console.log(`🚀 Simple server running at http://localhost:${PORT}`);
  console.log(`📁 Serving files from: ${DIST_DIR}`);
  console.log(`✅ SPA routing enabled for React Router`);
  console.log(`🔧 API endpoints mocked for testing`);
});
