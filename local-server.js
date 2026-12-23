import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 4000;
const DIST_DIR = path.join(__dirname, 'dist');

// Middleware لتسجيل الطلبات
app.use((req, res, next) => {
  console.log(`${new Date().toLocaleTimeString()} ${req.method} ${req.url}`);
  next();
});

// خدمة الملفات الثابتة
app.use(express.static(DIST_DIR));

// معالجة مسارات SPA
const spaRoutes = [
  '/admin',
  '/admin/*',
  '/services',
  '/contact',
  '/security-examples'
];

spaRoutes.forEach(route => {
  app.get(route, (req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
});

// معالجة API routes (مؤقتاً)
app.get('/api/stations', (req, res) => {
  console.log('⚠️ API call to /api/stations - returning mock data');
  res.json({
    message: 'API endpoint not implemented yet',
    stations: []
  });
});

// Fallback لجميع المسارات الأخرى
app.get('*', (req, res) => {
  // تحقق إذا كان الملف موجود
  const filePath = path.join(DIST_DIR, req.url);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    res.sendFile(filePath);
  } else {
    // إرسال index.html للمسارات غير الموجودة (SPA routing)
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Local server running at http://localhost:${PORT}`);
  console.log(`📁 Serving files from: ${DIST_DIR}`);
  console.log(`✅ SPA routing enabled for React Router`);
});
