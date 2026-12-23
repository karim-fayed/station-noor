#!/usr/bin/env node

/**
 * التحقق من صحة البناء قبل النشر
 * Verify build setup before deployment
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('🔍 Verifying build setup...');

// التحقق من الملفات المطلوبة
const requiredFiles = [
  'package.json',
  'build.js',
  'vite.config.ts',
  'public/_headers',
  'public/_redirects'
];

let allFilesExist = true;

requiredFiles.forEach(file => {
  if (fs.existsSync(file)) {
    console.log(`✅ ${file} exists`);
  } else {
    console.log(`❌ ${file} missing`);
    allFilesExist = false;
  }
});

// التحقق من package.json
try {
  const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  console.log(`✅ package.json is valid`);
  console.log(`📦 Project: ${packageJson.name}`);
  console.log(`🔧 Build script: ${packageJson.scripts.build}`);
} catch (error) {
  console.log(`❌ package.json is invalid: ${error.message}`);
  allFilesExist = false;
}

// التحقق من المجلد الحالي
console.log(`📁 Current directory: ${process.cwd()}`);
console.log(`📋 Files in current directory:`);
fs.readdirSync('.').forEach(file => {
  const stats = fs.statSync(file);
  console.log(`   ${stats.isDirectory() ? '📁' : '📄'} ${file}`);
});

if (allFilesExist) {
  console.log('\n✅ Build setup is ready!');
  console.log('🚀 You can now deploy to Cloudflare Pages');
  process.exit(0);
} else {
  console.log('\n❌ Build setup has issues');
  console.log('🔧 Please fix the missing files before deploying');
  process.exit(1);
}
