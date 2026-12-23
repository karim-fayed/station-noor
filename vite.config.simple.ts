import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

// تكوين بسيط جداً لـ Vite
export default defineConfig({
  plugins: [react()],
  
  // إعدادات الخادم
  server: {
    port: 5173,
    host: true,
    open: true
  },
  
  // إعدادات البناء
  build: {
    outDir: 'dist-simple',
    sourcemap: false,
    minify: 'esbuild',
    target: 'es2015',
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index-simple.html')
      }
    }
  },
  
  // إعدادات الحلول
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  
  // إعدادات CSS
  css: {
    modules: false
  },
  
  // تعطيل التحسينات المعقدة
  optimizeDeps: {
    include: ['react', 'react-dom']
  }
});
