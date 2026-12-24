import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  cacheDir: 'node_modules/.vite_dev',
  base: "/",
  plugins: [react()],
  server: {
    host: true,
    //host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    hmr: {
      overlay: true
    },
    proxy: {
      '/api/create-admin-account': {
        target: 'https://jtnqcyouncjoebqcalzh.supabase.co/functions/v1/create-admin-account',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/create-admin-account/, ''),
      },
    }
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
    'global': 'globalThis',
  },
  build: {
    target: ['es2020', 'safari14', 'edge88', 'chrome88'],
    outDir: 'dist_release',
    emptyOutDir: false,
    chunkSizeWarningLimit: 1200,
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('node_modules')) {
            // 1. الخرائط (فصل mapbox عن leaflet لتقليل الحجم)
            if (id.includes('mapbox-gl')) {
              return 'vendor-mapbox';
            }
            if (id.includes('leaflet')) {
              return 'vendor-leaflet';
            }
            // 2. مكتبة Supabase
            if (id.includes('@supabase')) {
              return 'vendor-supabase';
            }
            // 3. مكتبة Excel
            if (id.includes('xlsx')) {
              return 'vendor-xlsx';
            }
            // 4. الرسوم المتحركة (Framer Motion)
            if (id.includes('framer-motion')) {
              return 'vendor-motion';
            }
            // 5. الأيقونات (Lucide)
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            // 6. المخططات (Recharts)
            if (id.includes('recharts')) {
              return 'vendor-charts';
            }
            // 7. أساسيات React
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router') || id.includes('react-is')) {
              return 'vendor-react';
            }
            // 8. مكتبات UI الأساسية (Radix)
            if (id.includes('@radix-ui')) {
              return 'vendor-ui';
            }
            // 9. Firebase (يُحمّل فقط عند طلب الإشعارات)
            if (id.includes('firebase')) {
              return 'vendor-firebase';
            }
            // 10. TanStack Query & Date/Validation utils
            if (id.includes('@tanstack') || id.includes('date-fns') || id.includes('zod') || id.includes('dompurify')) {
              return 'vendor-utils';
            }
          }
        }
      }
    }
  }
});
// هذا الملف هو إعدادات Vite لمشروع React مع تحسينات الأداء
// تم إضافة تحليل حجم الباندل، وتحسينات في الإخراج، وإعدادات الخادم
// كما تم تضمين إعدادات لتحسين الأداء في الإنتاج مثل حذف console.info
// وconsole.debug، وتقسيم الكود إلى أجزاء منفصلة لتحسين التحميل
// تأكد من تثبيت الحزم المطلوبة مثل rollup-plugin-visualizer لتحليل الباندل
// يمكنك تشغيل التحليل باستخدام الأمر: ANALYZE=true npm run build