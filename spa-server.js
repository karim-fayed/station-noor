const express = require('express');
const path = require('path');
const app = express();
const port = 4173;

// Serve static files from dist directory
app.use(express.static(path.join(__dirname, 'dist')));

// Handle SPA routing - send all non-static requests to index.html
app.get('*', (req, res) => {
  // Don't redirect static assets
  if (req.path.startsWith('/assets') ||
      req.path.endsWith('.js') ||
      req.path.endsWith('.css') ||
      req.path.endsWith('.ico') ||
      req.path.endsWith('.png') ||
      req.path.endsWith('.jpg') ||
      req.path.endsWith('.svg') ||
      req.path.endsWith('.mp3') ||
      req.path.endsWith('.ogg') ||
      req.path.endsWith('.csv') ||
      req.path.startsWith('/api')) {
    // Let express.static handle these or return 404
    return res.status(404).send('Not found');
  }

  // For all other routes, serve index.html (SPA routing)
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(port, () => {
  console.log(`🚀 Production server running at:`);
  console.log(`   Local:   http://localhost:${port}`);
  console.log(`   Network: http://127.0.0.1:${port}`);
  console.log('');
  console.log('📱 Test URLs:');
  console.log(`   Main App:     http://localhost:${port}`);
  console.log(`   Admin Login:  http://localhost:${port}/admin/login`);
  console.log(`   Contact:      http://localhost:${port}/contact`);
  console.log(`   Services:     http://localhost:${port}/services`);
  console.log('');
  console.log('✅ SPA routing enabled - all routes will work!');
});
