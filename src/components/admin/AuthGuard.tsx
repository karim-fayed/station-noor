
import { ReactNode, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import LoadingSpinner from "@/components/ui/loading-spinner";
import sessionManager from "@/utils/sessionManager";
import logger from "@/utils/logger";
import { applyDatabaseFixes } from "@/integrations/supabase/databaseFixes";

interface AuthGuardProps {
  children: ReactNode;
  requireOwner?: boolean;
}

const AuthGuard = ({ children, requireOwner = false }: AuthGuardProps) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        // التحقق من حالة الجلسة عند تحميل الصفحة (خمول + إغلاق متصفح)
        const isSessionValid = await sessionManager.checkSessionOnLoad();

        if (!isSessionValid) {
          setIsAuthenticated(false);
          setLoading(false);
          return;
        }

        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
          setIsAuthenticated(false);
          setLoading(false);
          return;
        }

        // التحقق من دور المستخدم
        const { data: userData, error } = await supabase
          .from('admin_users')
          .select('role')
          .eq('id', session.user.id)
          .single();

        if (error) {
          setIsAuthenticated(false);
          setLoading(false);
          return;
        }

        // تهيئة الجلسة وبدء المستمعات
        await sessionManager.initializeSession();
        sessionManager.startHeartbeat();

        setIsAuthenticated(true);
        setUserRole(userData?.role || null);

        // تشغيل إصلاحات قاعدة البيانات في الخلفية للمشرفين فقط
        // هذا يمنع ظهور أخطاء 404 للزوار العاديين
        applyDatabaseFixes().catch(e => logger.debug('Background DB fix error:', e));

      } catch (error) {
        setIsAuthenticated(false);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();

    return () => {
      sessionManager.stopHeartbeat();
    };
  }, []);

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  if (requireOwner && userRole !== 'owner') {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <>{children}</>;
};

export default AuthGuard;
