#!/usr/bin/env node

/**
 * Build script for Cloudflare Pages
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

console.log('🚀 Starting Cloudflare Pages build...');

try {
  // التحقق من وجود package.json
  if (!fs.existsSync('package.json')) {
    throw new Error('package.json not found!');
  }
  
  console.log('✅ package.json found');
  
  // تشغيل البناء
  console.log('📦 Running build...');
  execSync('npm run build:vite', { stdio: 'inherit' });
  
  // نسخ ملفات Cloudflare
  console.log('📋 Copying Cloudflare files...');
  
  const filesToCopy = [
    { src: 'public/_headers', dest: 'dist/_headers' },
    { src: 'public/_redirects', dest: 'dist/_redirects' },
    { src: 'public/_routes.json', dest: 'dist/_routes.json' }
  ];
  
  filesToCopy.forEach(({ src, dest }) => {
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
      console.log(`✅ Copied ${src} to ${dest}`);
    }
  });
  
  // التحقق من وجود dist/index.html
  if (!fs.existsSync('dist/index.html')) {
    throw new Error('Build failed: dist/index.html not found!');
  }
  
  console.log('✅ Build completed successfully!');
  
} catch (error) {
  console.error('❌ Build failed:', error.message);
  process.exit(1);
}
