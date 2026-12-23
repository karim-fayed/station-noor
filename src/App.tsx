import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useEffect, useState, Suspense, lazy, useMemo } from "react";
import WhatsAppButton from "./components/WhatsAppButton";
import { soundService } from "@/services/SoundService";
import PermissionsDialog from "@/components/permissions/PermissionsDialog";
import { EmergencyLoading } from "@/components/ui/emergency-loading";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { UserLocationProvider } from "@/hooks/useUserLocation";
import SecureAccessGuide from "@/components/SecureAccessGuide";
import FloatingMenuButton from "@/components/FloatingMenuButton";
import FloatingQuickTipsButton from "@/components/FloatingQuickTipsButton";
import "./styles/rtl.css"; // استيراد أنماط RTL
import logger from "@/utils/logger";



// دالة مساعدة لتحميل المكونات بتأخير مع محاولات إعادة المحاولة عند فشل الشبكة
const lazyWithRetry = (componentImport: () => Promise<any>) =>
  lazy(async () => {
    const pageHasAlreadyBeenForceRefreshed = JSON.parse(
      window.localStorage.getItem('page-has-been-force-refreshed') || 'false'
    );

    try {
      return await componentImport();
    } catch (error) {
      if (!pageHasAlreadyBeenForceRefreshed) {
        window.localStorage.setItem('page-has-been-force-refreshed', 'true');
        return window.location.reload();
      }
      throw error;
    }
  });

// Lazy load auth components
const AuthGuard = lazyWithRetry(() => import(/* webpackChunkName: "admin" */ "@/components/admin/AuthGuard"));

// Direct import for main home page to eliminate loading flash and waterfall delay
import Index from "./pages/Index";

// Lazy load public pages with preload hints
const Services = lazyWithRetry(() => import(/* webpackChunkName: "services" */ "./pages/Services"));
const Contact = lazyWithRetry(() => import(/* webpackChunkName: "contact" */ "./pages/Contact"));
const NotFound = lazyWithRetry(() => import(/* webpackChunkName: "notfound" */ "./pages/NotFound"));

// Lazy load NeuroFractal components
const EnhancedChat = lazyWithRetry(() => import(/* webpackChunkName: "neurofractal" */ "@/components/neurofractal/EnhancedChat"));
const NeuroFractalDashboard = lazyWithRetry(() => import(/* webpackChunkName: "neurofractal" */ "@/components/neurofractal/NeuroFractalDashboard"));

// Lazy load admin pages as a separate chunk
const AdminPages = {
  Login: lazyWithRetry(() => import(/* webpackChunkName: "admin" */ "./pages/Admin/Login")),
  Dashboard: lazyWithRetry(() => import(/* webpackChunkName: "admin" */ "./pages/Admin/Dashboard")),
  UserManagement: lazyWithRetry(() => import(/* webpackChunkName: "admin" */ "./pages/Admin/UserManagement")),
  Profile: lazyWithRetry(() => import(/* webpackChunkName: "admin" */ "./pages/Admin/Profile")),
  DatabaseManagement: lazyWithRetry(() => import(/* webpackChunkName: "admin" */ "./pages/Admin/DatabaseManagement")),
  RegionsManagement: lazyWithRetry(() => import(/* webpackChunkName: "admin" */ "./pages/Admin/RegionsManagement")),
  Feedbacks: lazyWithRetry(() => import(/* webpackChunkName: "admin" */ "./pages/Admin/Feedbacks")),
  UserActivityReports: lazyWithRetry(() => import(/* webpackChunkName: "admin" */ "./pages/Admin/UserActivityReports")),
  Notifications: lazyWithRetry(() => import(/* webpackChunkName: "admin" */ "./pages/Admin/Notifications")),
  ContactMessages: lazyWithRetry(() => import(/* webpackChunkName: "admin" */ "./pages/Admin/ContactMessages")),
};

// Lazy load security examples separately
const SecurityExamples = lazyWithRetry(() => import(/* webpackChunkName: "security" */ "./pages/SecurityExamples"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 دقائق
      gcTime: 10 * 60 * 1000, // 10 دقائق
      retry: 1,
      refetchOnWindowFocus: false, // تقليل الطلبات غير الضرورية
      refetchOnMount: false, // تقليل الطلبات عند التحميل
    },
  },
});

const AdminRoute = ({ children }: { children: React.ReactNode }) => (
  <Suspense fallback={<EmergencyLoading />}>
    {children}
  </Suspense>
);

// مكون منفصل للتحكم في ظهور أزرار التطبيق بناءً على المسار
const AppFloatingButtons = () => {
  const location = useLocation();
  // إخفاء الأزرار في كافة صفحات الإدارة
  const isHidden = location.pathname.startsWith('/admin/');

  if (isHidden) return null;

  return (
    <>
      <WhatsAppButton />
      <FloatingQuickTipsButton />
      <FloatingMenuButton />
    </>
  );
};

const App = () => {
  const [showPermissionDialog, setShowPermissionDialog] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // إظهار التطبيق فوراً بدون انتظار
    setIsLoading(false);

    // تهيئة التطبيق في الخلفية بدون تأثير على العرض
    const initializeAppBackground = () => {
      try {
        console.log('🛡️ App initialized');

        // التحقق من الإعدادات الأساسية فقط
        // ملاحظة: تم نقل إصلاحات قاعدة البيانات (applyDatabaseFixes) 
        // إلى AuthGuard ليتم تنفيذها فقط للمشرفين، منعاً لأخطاء الـ 404 للزوار.

      } catch (error) {
        console.warn('⚠️ Background initialization warning:', error);
      }
    };

    // بدء التهيئة في الخلفية
    setTimeout(initializeAppBackground, 100);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />

        {isLoading && <EmergencyLoading />}

        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Suspense fallback={<EmergencyLoading />}>
            <Routes>
                  <Route path="/" element={<Index />} />
                  <Route path="/services" element={<Services />} />
                  <Route path="/contact" element={<Contact />} />

                  {/* Admin Routes */}
                  <Route path="/admin/login" element={
                    <AdminRoute>
                      <AdminPages.Login />
                    </AdminRoute>
                  } />
                  <Route path="/admin/dashboard" element={
                    <AdminRoute>
                      <AuthGuard>
                        <AdminPages.Dashboard />
                      </AuthGuard>
                    </AdminRoute>
                  } />
                  <Route path="/admin/users" element={
                    <AdminRoute>
                      <AuthGuard requireOwner={true}>
                        <AdminPages.UserManagement />
                      </AuthGuard>
                    </AdminRoute>
                  } />
                  <Route path="/admin/profile" element={
                    <AdminRoute>
                      <AuthGuard>
                        <AdminPages.Profile />
                      </AuthGuard>
                    </AdminRoute>
                  } />
                  <Route path="/admin/database" element={
                    <AdminRoute>
                      <AuthGuard requireOwner={true}>
                        <AdminPages.DatabaseManagement />
                      </AuthGuard>
                    </AdminRoute>
                  } />
                  <Route path="/admin/security-examples" element={
                    <AdminRoute>
                      <AuthGuard requireOwner={true}>
                        <SecurityExamples />
                      </AuthGuard>
                    </AdminRoute>
                  } />
                  <Route path="/admin/feedbacks" element={
                    <AdminRoute>
                      <AuthGuard requireOwner={true}>
                        <AdminPages.Feedbacks />
                      </AuthGuard>
                    </AdminRoute>
                  } />
                  <Route path="/admin/regions" element={
                    <AdminRoute>
                      <AuthGuard requireOwner={true}>
                        <AdminPages.RegionsManagement />
                      </AuthGuard>
                    </AdminRoute>
                  } />
                  <Route path="/admin/activity-reports" element={
                    <AdminRoute>
                      <AuthGuard requireOwner={true}>
                        <AdminPages.UserActivityReports />
                      </AuthGuard>
                    </AdminRoute>
                  } />
                  <Route path="/admin/notifications" element={
                    <AdminRoute>
                      <AuthGuard requireOwner={true}>
                        <AdminPages.Notifications />
                      </AuthGuard>
                    </AdminRoute>
                  } />
                  <Route path="/admin/contact-messages" element={
                    <AdminRoute>
                      <AuthGuard requireOwner={true}>
                        <AdminPages.ContactMessages />
                      </AuthGuard>
                    </AdminRoute>
                  } />

                  {/* NeuroFractal Routes - محمية بـ AuthGuard */}
                  <Route path="/neurofractal/chat" element={
                    <AdminRoute>
                      <AuthGuard>
                        <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50 dark:from-gray-900 dark:to-gray-800 p-4">
                          <div className="max-w-4xl mx-auto">
                            <EnhancedChat />
                          </div>
                        </div>
                      </AuthGuard>
                    </AdminRoute>
                  } />
                  <Route path="/neurofractal/dashboard" element={
                    <AdminRoute>
                      <AuthGuard>
                        <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50 dark:from-gray-900 dark:to-gray-800 p-4">
                          <div className="max-w-6xl mx-auto">
                            <NeuroFractalDashboard />
                          </div>
                        </div>
                      </AuthGuard>
                    </AdminRoute>
                  } />

                  {/* Catch-all route */}
                  <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>

          <AppFloatingButtons />

          {showPermissionDialog && (
            <PermissionsDialog
              onPermissionsGranted={() => {
                console.log('تم منح الأذونات المطلوبة');
                setShowPermissionDialog(false);
              }}
            />
          )}
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
