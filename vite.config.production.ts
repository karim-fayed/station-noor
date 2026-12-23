import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

// تكوين الإنتاج المحسن
export default defineConfig({
  plugins: [react()],
  
  // إعدادات الخادم
  server: {
    port: 5173,
    host: true,
    open: true
  },
  
  // إعدادات البناء المحسنة للإنتاج
  build: {
    outDir: 'dist',
    sourcemap: false,
    minify: 'esbuild',
    target: 'es2015',
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html')
      },
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          router: ['react-router-dom'],
          ui: ['@radix-ui/react-dialog', '@radix-ui/react-select'],
          supabase: ['@supabase/supabase-js'],
          utils: ['date-fns', 'clsx']
        }
      }
    }
  },
  
  // إعدادات الحلول
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  
  // تحسينات CSS
  css: {
    modules: false,
    postcss: './postcss.config.js'
  },
  
  // تحسين التبعيات
  optimizeDeps: {
    include: [
      'react', 
      'react-dom', 
      'react-router-dom',
      '@supabase/supabase-js',
      '@tanstack/react-query'
    ],
    exclude: ['@vite/client', '@vite/env']
  },
  
  // متغيرات البيئة
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version || '1.0.0'),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString())
  }
});
