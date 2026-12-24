import { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus, BarChart3, Building2, RefreshCw, Loader2, Bell, Users, Activity, User, MapPin, Database, Star, Trash2, ArrowRightLeft, Settings, Brain, Shield, Database as DatabaseIcon, Zap, Lock, Mail, MessageSquare, AlertTriangle, Globe, ClipboardCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { GasStation } from "@/types/station";
import { supabase } from "@/integrations/supabase/client";
import { insertStationDirect } from "@/services/stationDirectInsert";
import {
  fetchStations,
  addStation,
  updateStation,
  deleteStation,
  adminLogout,
  checkAdminStatus,
  checkDuplicateStation,
  checkDuplicateStationsInList,
  deleteDuplicateStations,
  getRealDuplicateCount,
  clearStationsCache
} from "@/services/stationService";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  ADMIN_TAB_ORDER,
  AdminTabId,
  canAccessAdminTab,
  getFirstAccessibleTab,
  hasPermission,
  isReadOnlyRole,
} from "@/constants/permissions";

import DashboardHeader from "@/components/admin/DashboardHeader";
import { useAdminPwaConfig } from "@/components/admin/AdminPwaInstallBanner";
import DashboardTabs from "@/components/admin/DashboardTabs";
import StationDialog from "@/components/admin/StationDialog";
import DeleteStationDialog from "@/components/admin/DeleteStationDialog";
import DuplicateStationDialog from "@/components/admin/DuplicateStationDialog";
import DeleteDuplicatesDialog from "@/components/admin/DeleteDuplicatesDialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import Notifications from "@/pages/Admin/Notifications";
import UserManagement from "@/pages/Admin/UserManagement";
import UserActivityReports from "@/pages/Admin/UserActivityReports";
import ApprovalCodeManager from "@/components/admin/ApprovalCodeManager";
import ManagementWrapper from "@/components/admin/ManagementWrapper";
import DataMigrationButton from "@/components/admin/DataMigrationButton";
import FieldMonitoringDashboard from "@/components/admin/field-monitoring/FieldMonitoringDashboard";

import DatabaseAdvisor from "@/components/admin/DatabaseAdvisor";
import FeedbacksView from "@/pages/Admin/Feedbacks";
import ContactMessages from "@/pages/Admin/ContactMessages";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AnalyticsDashboard from "@/components/analytics/AnalyticsDashboard";
import NetworkMapDashboard from "@/components/admin/NetworkMapDashboard";

const Dashboard = () => {
  useAdminPwaConfig();
  const [stations, setStations] = useState<GasStation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDuplicateDialogOpen, setIsDuplicateDialogOpen] = useState(false);
  const [isDeleteDuplicatesDialogOpen, setIsDeleteDuplicatesDialogOpen] = useState(false);
  const [currentStation, setCurrentStation] = useState<Partial<GasStation>>({});
  const [duplicateStation, setDuplicateStation] = useState<GasStation | null>(null);
  const [pendingAddStation, setPendingAddStation] = useState<Partial<GasStation> | null>(null);
  const [duplicateStationsCount, setDuplicateStationsCount] = useState<number>(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(2000); // زيادة حجم الصفحة لتحميل جميع المحطات لضمان دقة حساب المكررات
  const [totalStationsCount, setTotalStationsCount] = useState(0);
  const [filterType, setFilterType] = useState<'all' | 'duplicates'>('all'); // حالة الفلترة
  const { toast } = useToast();
  const navigate = useNavigate();
  const [isAddingInProgress, setIsAddingInProgress] = useState(false);
  const { language, t } = useLanguage();
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string>('management');
  const [feedbackStats, setFeedbackStats] = useState<{ total: number; issues: number }>({ total: 0, issues: 0 });

  const loadFeedbackStats = useCallback(async () => {
    try {
      const { data } = await supabase
        .from('feedback')
        .select('id, device_info');
      if (data) {
        let issues = 0;
        data.forEach(item => {
          try {
            const parsed = typeof item.device_info === 'string' ? JSON.parse(item.device_info) : item.device_info;
            if (parsed?.type === 'issue_report') {
              issues++;
            }
          } catch {
            // ignore parse errors
          }
        });
        setFeedbackStats({ total: data.length, issues });
      }
    } catch (err) {
      console.error("Error loading feedback stats:", err);
    }
  }, []);

  useEffect(() => {
    const verifyAdmin = async () => {
      try {
        const { isAuthenticated, user } = await checkAdminStatus();
        if (!isAuthenticated) {
          navigate("/admin/login");
          return;
        }

        // Fetch user role and permissions from admin_users
        if (user) {
          const { data: adminData } = await supabase
            .from('admin_users')
            .select('role, permissions')
            .eq('id', user.id)
            .single();

          if (adminData) {
            setUserRole(adminData.role);
            setUserPermissions(adminData.permissions || []);
            setActiveTab((prevTab) =>
              canAccessAdminTab(adminData.role, adminData.permissions, prevTab as AdminTabId)
                ? prevTab
                : getFirstAccessibleTab(adminData.role, adminData.permissions)
            );
          }
        }
      } catch (error) {
        navigate("/admin/login");
      } finally {
        loadStationsOptimized();
        loadFeedbackStats();
      }
    };

    verifyAdmin();
  }, [navigate, page, loadFeedbackStats]);

  const fetchDuplicateCount = useCallback(async () => {
    try {
      console.log("جاري جلب عدد المحطات المكررة من قاعدة البيانات...");
      const count = await getRealDuplicateCount();

      if (count > 0) {
        console.log(`تم العثور على ${count} محطة مكررة عبر RPC`);
        setDuplicateStationsCount(count);
        return;
      }

      // إذا كانت النتيجة 0، قد تكون هناك مشكلة في تزامن الـ RPC أو البيانات
      // نقوم بالحساب محلياً كضمان إضافي للحصول على رقم دقيق
      if (stations.length > 0) {
        console.log("جاري حساب المكررات محلياً...");
        const duplicatePairsMap = await checkDuplicateStationsInList(stations);
        let localCount = 0;
        duplicatePairsMap.forEach(twins => {
          if (twins.length > 0) localCount++;
        });
        console.log(`تم العثور على ${localCount} محطة مكررة محلياً`);
        setDuplicateStationsCount(localCount);
      }
    } catch (error) {
      console.error("Error fetching duplicate count:", error);
    }
  }, [stations]);

  useEffect(() => {
    if (stations.length > 0) {
      fetchDuplicateCount();
    }
  }, [stations, fetchDuplicateCount]);

  const loadStationsOptimized = async () => {
    try {
      setIsLoading(true);

      // الحصول على العدد الإجمالي أولاً (باستبعاد المحطات المحذوفة)
      const { count, error: countError } = await supabase
        .from('stations')
        .select('*', { count: 'exact', head: true })
        .or('status.neq.deleted,status.is.null');

      if (countError) {
        console.error("Error fetching count:", countError);
      } else {
        setTotalStationsCount(count || 0);
      }

      // استخدام fetchStations المحسنة التي تجلب جميع السجلات عبر chunks
      const allStations = await fetchStations({ includeAdminFields: true });
      setStations(allStations);
      setTotalStationsCount(allStations.length);
    } catch (error) {
      console.error("Error loading stations:", error);
      toast({
        title: "خطأ في تحميل البيانات",
        description: "حدث خطأ أثناء تحميل بيانات المحطات",
        variant: "destructive",
      });
      setStations([]);
      setTotalStationsCount(0);
    } finally {
      setIsLoading(false);
    }
  };

  // تم إزالة وظائف التنقل بين الصفحات لأننا نقوم بتحميل جميع المحطات مرة واحدة

  const loadStations = async () => {
    try {
      const data = await fetchStations({ includeAdminFields: true });
      setStations(data);
    } catch (error) {
      console.error("Error loading stations:", error);
      toast({
        title: "خطأ في تحميل البيانات",
        description: "حدث خطأ أثناء تحميل بيانات المحطات",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddStation = async () => {
    try {
      if (!currentStation.name || !currentStation.region ||
        currentStation.latitude === undefined || currentStation.longitude === undefined) {
        toast({
          title: "بيانات غير مكتملة",
          description: "يرجى إدخال جميع البيانات المطلوبة (الاسم، المنطقة، خط العرض، خط الطول)",
          variant: "destructive",
        });
        return;
      }

      // التحقق من وجود محطة مكررة
      try {
        const { isDuplicate, duplicateStation: foundDuplicate } = await checkDuplicateStation(
          currentStation.name,
          Number(currentStation.latitude),
          Number(currentStation.longitude),
          (currentStation as any).heading !== undefined ? Number(currentStation.heading) : 0
        );

        if (isDuplicate && foundDuplicate) {
          // حفظ المحطة الحالية كمحطة معلقة
          setPendingAddStation({ ...currentStation });
          // حفظ المحطة المكررة
          setDuplicateStation(foundDuplicate);
          // فتح نافذة المحطة المكررة
          setIsDuplicateDialogOpen(true);
          return;
        }
      } catch (duplicateError) {
        console.error("Error checking for duplicate station:", duplicateError);
      }

      // بدء عملية الإضافة
      setIsAddingInProgress(true);

      try {
        // تحضير بيانات المحطة
        const stationData = {
          name: currentStation.name,
          region: (currentStation as any).region || '',
          sub_region: (currentStation as any).sub_region || '',
          latitude: Number(currentStation.latitude),
          longitude: Number(currentStation.longitude),
          fuel_types: (currentStation as any).fuel_types || '',
          additional_info: (currentStation as any).additional_info || '',
          heading: (currentStation as any).heading !== undefined ? Number(currentStation.heading) : 0,
          status: (currentStation as any).status || 'active'
        };

        let stationResult;
        let attempts = 0;
        const maxAttempts = 3;
        let lastError;

        // محاولة الإضافة عدة مرات مع تأخير متزايد بين المحاولات
        while (attempts < maxAttempts) {
          attempts++;
          try {
            console.log(`Attempt ${attempts} to add station`);

            // إظهار رسالة أثناء المحاولة إذا كانت ليست المحاولة الأولى
            if (attempts > 1) {
              toast({
                title: `المحاولة ${attempts} من ${maxAttempts}`,
                description: "يتم إعادة محاولة إضافة المحطة...",
                duration: 2000,
              });
            }

            // استخدام الدالة الجديدة المحسنة
            stationResult = await insertStationDirect(stationData);
            console.log(`Station added successfully on attempt ${attempts}:`, stationResult);

            // إذا نجحت العملية، نتوقف
            break;
          } catch (error) {
            console.error(`Error on attempt ${attempts}:`, error);
            lastError = error;

            // إذا وصلنا للمحاولة الأخيرة، نرمي الخطأ للمعالجة الخارجية
            if (attempts === maxAttempts) {
              throw error;
            }

            // انتظار قبل المحاولة التالية (زيادة الانتظار مع كل محاولة)
            const delayTime = attempts * 1500; // زيادة التأخير مع كل محاولة
            await new Promise(resolve => setTimeout(resolve, delayTime));
          }
        }

        if (!stationResult) {
          throw new Error("فشلت إضافة المحطة بعد عدة محاولات");
        }

        // تحديث قائمة المحطات
        setStations(prevStations => [stationResult, ...prevStations]);

        // تحديث العدد الإجمالي فوراً
        setTotalStationsCount(prevCount => prevCount + 1);

        setIsAddDialogOpen(false);
        setCurrentStation({});

        // إعادة تحميل البيانات لتحديث العدد الإجمالي والتأكد من التزامن
        await loadStationsOptimized();

        toast({
          title: "تمت الإضافة بنجاح",
          description: `تمت إضافة محطة ${stationResult.name} بنجاح`,
        });
      } finally {
        setIsAddingInProgress(false);
      }
    } catch (error) {
      console.error("Error adding station:", error);

      // تحسين رسالة الخطأ المعروضة للمستخدم
      let errorMsg = t('dashboard', 'errorAddingStation');

      if (error instanceof Error) {
        errorMsg = error.message;
      } else if (typeof error === 'object' && error !== null) {
        if ('code' in error && typeof error.code === 'string') {
          if (error.code === '21000') {
            errorMsg = language === 'ar' ? "خطأ في سياسات قاعدة البيانات. يرجى التواصل مع المطور." : "Database policy error. Please contact developer.";
          } else if (error.code === '42501') {
            errorMsg = t('dashboard', 'insufficientPermissions');
          } else if ('message' in error && typeof error.message === 'string') {
            errorMsg = error.message;
          }
        }
      }

      toast({
        title: t('dashboard', 'errorAddingStation'),
        description: errorMsg,
        variant: "destructive",
      });
    }
  };

  // إضافة المحطة بالقوة رغم وجود محطة مكررة
  const handleForceAddStation = async () => {
    try {
      if (!pendingAddStation) {
        console.error("No pending station to add");
        return;
      }

      console.log("Force adding station:", pendingAddStation);

      // بدء عملية الإضافة
      setIsAddingInProgress(true);

      try {
        // تحضير بيانات المحطة
        const stationData = {
          name: pendingAddStation.name,
          region: pendingAddStation.region || '',
          sub_region: pendingAddStation.sub_region || '',
          latitude: Number(pendingAddStation.latitude),
          longitude: Number(pendingAddStation.longitude),
          fuel_types: pendingAddStation.fuel_types || '',
          additional_info: pendingAddStation.additional_info || '',
          heading: pendingAddStation.heading !== undefined ? Number(pendingAddStation.heading) : 0,
          status: pendingAddStation.status || 'active'
        };

        let stationResult;
        let attempts = 0;
        const maxAttempts = 3;

        // محاولة الإضافة عدة مرات مع تأخير متزايد بين المحاولات
        while (attempts < maxAttempts) {
          attempts++;
          try {
            console.log(`Force add attempt ${attempts}`);

            // استخدام الدالة الجديدة المحسنة
            stationResult = await insertStationDirect(stationData);
            console.log(`Station force-added successfully on attempt ${attempts}:`, stationResult);

            // إذا نجحت العملية، نتوقف
            break;
          } catch (error) {
            console.error(`Error on force add attempt ${attempts}:`, error);

            // إذا وصلنا للمحاولة الأخيرة، نرمي الخطأ للمعالجة الخارجية
            if (attempts === maxAttempts) {
              throw error;
            }

            // انتظار قبل المحاولة التالية (زيادة الانتظار مع كل محاولة)
            await new Promise(resolve => setTimeout(resolve, attempts * 1000));
          }
        }

        if (!stationResult) {
          throw new Error("فشلت إضافة المحطة بالقوة بعد عدة محاولات");
        }

        // تحديث قائمة المحطات
        setStations(prevStations => [stationResult, ...prevStations]);

        // تحديث العدد الإجمالي فوراً
        setTotalStationsCount(prevCount => prevCount + 1);

        // إغلاق النوافذ وإعادة تعيين الحالة
        setIsDuplicateDialogOpen(false);
        setIsAddDialogOpen(false);
        setPendingAddStation(null);
        setDuplicateStation(null);
        setCurrentStation({});

        // إعادة تحميل البيانات لتحديث العدد الإجمالي والتأكد من التزامن
        await loadStationsOptimized();

        toast({
          title: t('dashboard', 'addSuccess'),
          description: t('dashboard', 'stationAddedSuccess', { name: stationResult.name }),
        });
      } finally {
        setIsAddingInProgress(false);
      }
    } catch (error) {
      console.error("Error force adding station:", error);
      toast({
        title: t('dashboard', 'errorAddingStation'),
        description: (error as Error).message || t('dashboard', 'errorAddingStation'),
        variant: "destructive",
      });
    }
  };

  const handleEditStation = async () => {
    try {
      if (!currentStation.id) return;

      const updatedStation = await updateStation(currentStation.id, currentStation) as GasStation;
      setStations(prev => prev.map(s => String(s.id) === String(updatedStation.id) ? updatedStation : s));
      setIsEditDialogOpen(false);
      setCurrentStation({});
      clearStationsCache();

      toast({
        title: t('dashboard', 'updateSuccess'),
        description: t('dashboard', 'stationUpdatedSuccess', { name: updatedStation.name }),
      });
    } catch (error) {
      console.error("Error updating station:", error);
      toast({
        title: language === 'ar' ? "خطأ في تحديث المحطة" : "Error updating station",
        description: t('dashboard', 'errorUpdatingStation'),
        variant: "destructive",
      });
    }
  };

  const handleDeleteStation = async (id?: string, approvalCode?: string, supervisorId?: string) => {
    try {
      // استخدام المعرف المقدم أو معرف المحطة الحالية مع تحويله لنص لضمان المطابقة
      const rawId = id || currentStation.id;
      if (!rawId) return;
      const stationId = String(rawId);

      // حفظ اسم المحطة قبل حذفها بمقارنة نصية آمنة
      const stationToDelete = stations.find(s => String(s.id) === stationId) || currentStation;
      const stationName = stationToDelete?.name || currentStation.name || (language === 'ar' ? 'محطة' : 'Station');

      await deleteStation(stationId, approvalCode, supervisorId);

      // 1. تحديث قائمة المحطات فوراً في الواجهة عبر Functional Updater
      setStations(prev => prev.filter(s => String(s.id) !== stationId));

      // 2. تحديث العدد الإجمالي فوراً
      setTotalStationsCount(prevCount => Math.max(0, prevCount - 1));

      // 3. تفريغ الكاش المحلي لضمان عدم عودة المحطة المحذوفة
      clearStationsCache();

      // 4. إغلاق نوافذ الحذف
      setIsDeleteDialogOpen(false);
      setIsDuplicateDialogOpen(false);

      // 5. إعادة تعيين المحطة الحالية
      if (String(currentStation.id) === stationId) {
        setCurrentStation({});
      }

      // 6. تحديث حساب المكررات فوراً لتحديث واجهة المكررات والعدادات
      fetchDuplicateCount();

      toast({
        title: t('dashboard', 'deleteSuccess'),
        description: t('dashboard', 'stationDeletedSuccess', { name: stationName }),
      });
    } catch (error: any) {
      console.error("Error deleting station:", error);

      // إذا كانت المشكلة تتطلب رقم اعتماد، أظهر نافذة رقم الاعتماد هنا
      if (error.message === "APPROVAL_REQUIRED") {
        toast({
          title: t('dashboard', 'approvalCodeRequired'),
          description: t('dashboard', 'approvalCodeRequiredDesc'),
          variant: "destructive",
        });
        return;
      }

      toast({
        title: language === 'ar' ? "خطأ في حذف المحطة" : "Error deleting station",
        description: error.message || t('dashboard', 'errorDeletingStation'),
        variant: "destructive",
      });
    }
  };

  const handleLogout = async () => {
    try {
      // تسجيل الخروج
      const success = await adminLogout();

      // إعادة تعيين حالة التطبيق
      setStations([]);
      setCurrentStation({});
      setIsLoading(true);

      // توجيه المستخدم إلى صفحة تسجيل الدخول
      navigate("/admin/login", { replace: true });

      // إظهار رسالة نجاح
      toast({
        title: "تم تسجيل الخروج بنجاح",
        description: "تم تسجيل خروجك من النظام بنجاح",
      });
    } catch (error) {
      console.error("Error logging out:", error);

      // حتى في حالة الخطأ، نقوم بتوجيه المستخدم إلى صفحة تسجيل الدخول
      navigate("/admin/login", { replace: true });
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;

    // تحويل القيم العددية باستخدام التحديث الدالي لمنع فقدان الحقول المتزامنة
    if (name === 'latitude' || name === 'longitude' || name === 'heading') {
      const parsed = parseFloat(value);
      setCurrentStation((prev) => ({ ...prev, [name]: Number.isFinite(parsed) ? parsed : value }));
    } else {
      setCurrentStation((prev) => ({ ...prev, [name]: value }));
    }
  };

  // التعامل مع تغيير القيم في القوائم المنسدلة
  const handleSelectChange = (name: string, value: string) => {
    setCurrentStation({ ...currentStation, [name]: value });
  };

  const handleOpenAddDialog = () => {
    setCurrentStation({});
    setIsAddDialogOpen(true);
  };

  const handleOpenEditDialog = (station: GasStation) => {
    setCurrentStation(station);
    setIsEditDialogOpen(true);
  };

  const handleOpenDeleteDialog = (station: GasStation) => {
    setCurrentStation(station);
    setIsDeleteDialogOpen(true);
  };

  // حذف المحطات المكررة
  const handleDeleteDuplicates = async () => {
    try {
      const result = await deleteDuplicateStations(stations);

      // تحديث قائمة المحطات بعد الحذف
      await loadStationsOptimized();
      await fetchDuplicateCount();

      // إغلاق النافذة
      setIsDeleteDuplicatesDialogOpen(false);

      // عرض رسالة نجاح
      toast({
        title: "تم حذف المحطات المكررة بنجاح",
        description: `تم حذف ${result.deleted} محطة مكررة وبقي ${result.remainingStations.length} محطة`,
      });
    } catch (error) {
      console.error("Error deleting duplicate stations:", error);
      toast({
        title: "خطأ في حذف المحطات المكررة",
        description: "حدث خطأ أثناء حذف المحطات المكررة",
        variant: "destructive",
      });
    }
  };

  const handleOpenDeleteDuplicatesDialog = () => {
    setIsDeleteDuplicatesDialogOpen(true);
  };

  const handleCloseDeleteDuplicatesDialog = () => {
    setIsDeleteDuplicatesDialogOpen(false);
  };

  // دوال التعامل مع الفلترة
  const handleShowAllStations = () => {
    setFilterType('all');
  };

  const handleShowDuplicateStations = () => {
    setFilterType('duplicates');
  };

  // إحصائيات
  // استخدام العدد الإجمالي من قاعدة البيانات بدلاً من طول المصفوفة المحلية
  const totalStations = totalStationsCount;
  const duplicateCount = duplicateStationsCount;

  return (
    <div className="min-h-screen bg-gradient-to-br from-white via-purple-50 to-orange-50">
      {/* هيدر متحرك */}
      <DashboardHeader
        onLogout={handleLogout}
        userRole={userRole}
      />

      {/* Professional Tabbed Interface */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.7 }}
        className="w-full max-w-none px-2.5 sm:px-6 lg:px-8 pt-1 pb-6"
      >
        {isReadOnlyRole(userRole) && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-sky-50 border border-sky-200 px-4 py-2 text-xs text-sky-900 font-semibold">
            <span>
              {language === 'ar'
                ? 'وضع المشاهدة فقط (Read-Only): يمكنك استعراض الصفحات المصرح لك بها دون إجراء تعديلات.'
                : 'Read-Only Mode: You can view permitted pages without making changes.'}
            </span>
          </div>
        )}
        {userRole === null ? (
          <div className="bg-white/80 rounded-2xl border border-purple-100 shadow-sm p-10 text-center max-w-md mx-auto my-10 flex flex-col items-center gap-3">
            <RefreshCw className="w-7 h-7 text-noor-purple animate-spin" />
            <p className="text-sm font-bold text-slate-600">
              {language === 'ar' ? 'جاري تحميل صلاحيات الحساب...' : 'Loading account permissions...'}
            </p>
          </div>
        ) : !ADMIN_TAB_ORDER.some((tab) => canAccessAdminTab(userRole, userPermissions, tab)) ? (
          <div className="bg-white rounded-2xl border border-amber-200 shadow-sm p-8 text-center max-w-xl mx-auto my-10 space-y-3" dir={language === 'ar' ? 'rtl' : 'ltr'}>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <Shield className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-black text-slate-900">
              {language === 'ar' ? 'لا توجد صلاحيات مفعّلة لهذا الحساب' : 'No Active Dashboard Permissions'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {language === 'ar'
                ? `الحساب مسجّل حالياً بدور (${userRole}) بدون تبويبات مفعّلة. يرجى من مالك النظام تعديل الدور إلى «مراقب ميداني» أو منح الصلاحيات المطلوبة من إدارة المستخدمين.`
                : `This account currently has role (${userRole}) with no accessible tabs. Please ask the system owner to update the role or assign permissions.`}
            </p>
          </div>
        ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full" dir={language === 'ar' ? 'rtl' : 'ltr'}>
          {ADMIN_TAB_ORDER.filter((tab) => canAccessAdminTab(userRole, userPermissions, tab)).length > 1 && (
          <TabsList className="flex flex-wrap lg:flex-nowrap w-full mb-5 sm:mb-8 bg-white shadow-md border rounded-xl p-1.5 h-auto lg:h-16 gap-1.5 sm:gap-2">
            {canAccessAdminTab(userRole, userPermissions, 'management') && (
              <TabsTrigger
                value="management"
                className="flex-1 flex items-center justify-center gap-2 py-3 px-2 md:px-4 rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg"
              >
                <Building2 className="h-5 w-5" />
                <span className="hidden sm:inline">{t('dashboard', 'managementTab')}</span>
                <span className="sm:hidden">{language === 'ar' ? 'إدارة' : 'Mgmt'}</span>
              </TabsTrigger>
            )}

            {canAccessAdminTab(userRole, userPermissions, 'field-monitoring') && (
              <TabsTrigger
                value="field-monitoring"
                className="flex-1 flex items-center justify-center gap-2 py-3 px-2 md:px-4 rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg"
              >
                <ClipboardCheck className="h-5 w-5" />
                <span className="hidden sm:inline">{language === 'ar' ? 'الرقابة الميدانية' : 'Field Monitoring'}</span>
                <span className="sm:hidden">{language === 'ar' ? 'رقابة' : 'Inspect'}</span>
              </TabsTrigger>
            )}

            {canAccessAdminTab(userRole, userPermissions, 'notifications') && (
              <TabsTrigger
                value="notifications"
                className="flex-1 flex items-center justify-center gap-2 py-3 px-2 md:px-4 rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg"
              >
                <Bell className="h-5 w-5" />
                <span className="hidden sm:inline">{t('dashboard', 'notificationsTab')}</span>
                <span className="sm:hidden">{language === 'ar' ? 'إشعارات' : 'Notif'}</span>
              </TabsTrigger>
            )}

            {canAccessAdminTab(userRole, userPermissions, 'users-security') && (
              <TabsTrigger
                value="users-security"
                className="flex-1 flex items-center justify-center gap-2 py-3 px-2 md:px-4 rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg"
              >
                <Shield className="h-5 w-5" />
                <span className="hidden sm:inline">{language === 'ar' ? 'المستخدمين' : 'Users'}</span>
                <span className="sm:hidden">{language === 'ar' ? 'أمان' : 'Sec'}</span>
              </TabsTrigger>
            )}

            {canAccessAdminTab(userRole, userPermissions, 'database') && (
              <TabsTrigger
                value="database"
                className="flex-1 flex items-center justify-center gap-2 py-3 px-2 md:px-4 rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg"
              >
                <DatabaseIcon className="h-5 w-5" />
                <span className="hidden sm:inline">{t('dashboard', 'database')}</span>
                <span className="sm:hidden">{language === 'ar' ? 'داتا' : 'DB'}</span>
              </TabsTrigger>
            )}

            {canAccessAdminTab(userRole, userPermissions, 'feedback') && (
              <TabsTrigger
                value="feedback"
                className="flex-1 flex items-center justify-center gap-2 py-3 px-2 md:px-4 rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg relative"
              >
                <MessageSquare className="h-5 w-5" />
                <span className="hidden sm:inline">{language === 'ar' ? 'بلاغات وتقييمات المحطات' : 'GPS Reports & Feedbacks'}</span>
                <span className="sm:hidden">{language === 'ar' ? 'بلاغات' : 'Reports'}</span>
                {feedbackStats.issues > 0 && (
                  <span className="bg-red-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full animate-pulse shadow-sm">
                    {feedbackStats.issues}
                  </span>
                )}
              </TabsTrigger>
            )}

            {canAccessAdminTab(userRole, userPermissions, 'data-operations') && (
              <TabsTrigger
                value="data-operations"
                className="flex-1 flex items-center justify-center gap-2 py-3 px-2 md:px-4 rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg"
              >
                <Zap className="h-5 w-5" />
                <span className="hidden sm:inline">{t('dashboard', 'systemTab')}</span>
                <span className="sm:hidden">{language === 'ar' ? 'نظام' : 'Sys'}</span>
              </TabsTrigger>
            )}

            {canAccessAdminTab(userRole, userPermissions, 'messages') && (
              <TabsTrigger
                value="messages"
                className="flex-1 flex items-center justify-center gap-2 py-3 px-2 md:px-4 rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg"
              >
                <Mail className="h-5 w-5" />
                <span className="hidden sm:inline">{language === 'ar' ? 'الرسائل' : 'Messages'}</span>
                <span className="sm:hidden">{language === 'ar' ? 'رسائل' : 'Msg'}</span>
              </TabsTrigger>
            )}

            {canAccessAdminTab(userRole, userPermissions, 'network-map') && (
              <TabsTrigger
                value="network-map"
                className="flex-1 flex items-center justify-center gap-2 py-3 px-2 md:px-4 rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg"
              >
                <Globe className="h-5 w-5" />
                <span className="hidden sm:inline">{language === 'ar' ? 'خريطة الشبكة' : 'Network Map'}</span>
                <span className="sm:hidden">{language === 'ar' ? 'الشبكة' : 'Map'}</span>
              </TabsTrigger>
            )}
          </TabsList>
          )}

          {/* Tab 1: Management - Stations Table and Add Station */}
          {canAccessAdminTab(userRole, userPermissions, 'management') && (
          <TabsContent value="management" className="space-y-6">
            <AdminPageHeader
              title={t('dashboard', 'stationManagement')}
              description={t('dashboard', 'stationManagementDesc')}
              icon={Building2}
              badgeText={`${totalStations} ${language === 'ar' ? 'محطة مسجلة' : 'Stations'}`}
              badgeVariant="purple"
              actions={
                hasPermission(userRole, userPermissions, 'add_station') ? (
                  <Button
                    onClick={handleOpenAddDialog}
                    className="bg-gradient-to-r from-noor-purple to-noor-orange text-white hover:opacity-95 rounded-xl font-bold h-9 text-xs px-4 shadow-sm flex items-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    {t('dashboard', 'addStationBtn')}
                  </Button>
                ) : null
              }
            />

            <div className="bg-white rounded-2xl shadow-sm border border-purple-100/70 p-6">

              {/* Statistics Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={`relative p-5 rounded-xl border-2 transition-all cursor-pointer overflow-hidden ${filterType === 'all'
                    ? 'border-noor-purple shadow-lg bg-gradient-to-br from-purple-50 to-white'
                    : 'border-gray-100 bg-white hover:border-purple-200'
                    }`}
                  onClick={handleShowAllStations}
                >
                  {filterType === 'all' && <div className="absolute top-0 left-0 w-1.5 h-full bg-noor-purple"></div>}
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-lg ${filterType === 'all' ? 'bg-noor-purple text-white' : 'bg-purple-50 text-noor-purple'}`}>
                      <Building2 className="h-6 w-6" />
                    </div>
                    <div>
                      <div className={`text-2xl font-black ${filterType === 'all' ? 'text-noor-purple' : 'text-gray-900'}`}>{totalStations}</div>
                      <div className="text-sm font-bold text-gray-500 uppercase tracking-wider">{t('dashboard', 'totalStations')}</div>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  whileHover={duplicateCount > 0 ? { scale: 1.02 } : {}}
                  whileTap={duplicateCount > 0 ? { scale: 0.98 } : {}}
                  className={`relative p-5 rounded-xl border-2 transition-all cursor-pointer overflow-hidden ${filterType === 'duplicates'
                    ? 'border-orange-500 shadow-lg bg-gradient-to-br from-orange-50 to-white'
                    : 'border-gray-100 bg-white hover:border-orange-200'
                    } ${duplicateCount === 0 ? 'opacity-60 grayscale' : ''}`}
                  onClick={duplicateCount > 0 ? handleShowDuplicateStations : undefined}
                >
                  {filterType === 'duplicates' && <div className="absolute top-0 left-0 w-1.5 h-full bg-orange-500"></div>}
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-lg ${filterType === 'duplicates' ? 'bg-orange-500 text-white' : 'bg-orange-50 text-orange-500'}`}>
                      <BarChart3 className="h-6 w-6" />
                    </div>
                    <div>
                      <div className={`text-2xl font-black ${filterType === 'duplicates' ? 'text-orange-600' : 'text-gray-900'}`}>{duplicateCount}</div>
                      <div className="text-sm font-bold text-gray-500 uppercase tracking-wider">{t('dashboard', 'duplicateStations')}</div>
                    </div>
                  </div>
                </motion.div>

                {/* كرت بلاغات وتقييمات المحطات */}
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="relative p-5 rounded-xl border-2 border-purple-100 bg-gradient-to-br from-white via-purple-50/30 to-orange-50/20 hover:border-noor-purple/60 transition-all cursor-pointer shadow-xs hover:shadow-md overflow-hidden group"
                  onClick={() => setActiveTab('feedback')}
                >
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-purple-100 text-noor-purple group-hover:scale-110 transition-transform">
                      <MessageSquare className="h-6 w-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl font-black text-gray-900">{feedbackStats.total}</span>
                        {feedbackStats.issues > 0 && (
                          <span className="bg-red-500 text-white text-[11px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 animate-pulse shadow-xs">
                            <AlertTriangle className="h-3 w-3" />
                            {feedbackStats.issues} بلاغ
                          </span>
                        )}
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-gray-600 truncate">
                        {language === 'ar' ? 'بلاغات وتقييمات المحطات' : 'GPS Reports & Feedbacks'}
                      </div>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="relative p-5 rounded-xl border-2 border-gray-100 bg-white hover:border-green-200 transition-all cursor-pointer overflow-hidden"
                >
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-green-50 text-green-500">
                      {isLoading ? (
                        <Loader2 className="h-6 w-6 animate-spin" />
                      ) : (
                        <RefreshCw className="h-6 w-6" />
                      )}
                    </div>
                    <div>
                      <div className="text-2xl font-black text-gray-900">
                        {isLoading ? t('dashboard', 'updating') : t('dashboard', 'updated')}
                      </div>
                      <div className="text-sm font-bold text-gray-500 uppercase tracking-wider">{t('dashboard', 'dataStatus')}</div>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* Stations Table */}
              {isLoading ? (
                <div className="flex flex-col items-center justify-center p-12">
                  <Loader2 className="h-12 w-12 text-noor-purple animate-spin mb-4" />
                  <div className="text-xl text-noor-purple">{t('dashboard', 'loadingStations')}</div>
                </div>
              ) : (
                <DashboardTabs
                  stations={stations}
                  onEdit={handleOpenEditDialog}
                  onDelete={handleOpenDeleteDialog}
                  filterType={filterType}
                  userRole={userRole}
                  userPermissions={userPermissions}
                />
              )}
            </div>
          </TabsContent>
          )}

          {/* Tab: Field Monitoring */}
          {canAccessAdminTab(userRole, userPermissions, 'field-monitoring') && (
            <TabsContent value="field-monitoring" className="space-y-6">
              <FieldMonitoringDashboard
                stations={stations}
                userRole={userRole}
                userPermissions={userPermissions}
                onStationPromoted={loadStations}
              />
            </TabsContent>
          )}

          {/* Tab 2: Notifications */}
          {canAccessAdminTab(userRole, userPermissions, 'notifications') && (
          <TabsContent value="notifications" className="space-y-6">
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  {t('dashboard', 'notifManagement')}
                </h2>
                <p className="text-gray-600">
                  {t('dashboard', 'notifManagementDesc')}
                </p>
              </div>
              <Notifications isEmbedded={true} />
            </div>
          </TabsContent>
          )}

          {(userRole === 'owner' || userRole === 'admin' || userRole === 'viewer') && (
            <>
              {/* Tab 3: Users & Security */}
              <TabsContent value="users-security" className="space-y-6">
                <Tabs defaultValue="users" className="w-full">
                  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6 bg-white/70 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-purple-100/80 shadow-xs">
                    <div>
                      <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2.5">
                        <span className="p-2 bg-gradient-to-br from-noor-purple/10 to-noor-orange/10 text-noor-purple rounded-xl border border-purple-100">
                          <Shield className="h-5 w-5" />
                        </span>
                        {language === 'ar' ? 'إدارة المستخدمين والأمان الرقمي' : t('dashboard', 'usersSecurityTab')}
                      </h2>
                      <p className="text-gray-500 text-xs sm:text-sm mt-1">
                        {language === 'ar'
                          ? 'التحكم في صلاحيات المستخدمين، متابعة سجلات الأمان، وتوليد أرقام الاعتماد'
                          : t('dashboard', 'usersSecurityDesc')}
                      </p>
                    </div>

                    <TabsList className="bg-slate-100/90 backdrop-blur-sm p-1.5 rounded-xl h-auto flex flex-wrap gap-1 shadow-inner border border-purple-100/80">
                      <TabsTrigger
                        value="users"
                        className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-white/60"
                      >
                        <Users className="h-4 w-4" />
                        {language === 'ar' ? 'إدارة المستخدمين' : 'User Management'}
                      </TabsTrigger>
                      <TabsTrigger
                        value="security-logs"
                        className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-white/60"
                      >
                        <Shield className="h-4 w-4" />
                        {language === 'ar' ? 'سجل الأمان والعمليات' : 'Security Logs'}
                      </TabsTrigger>
                      <TabsTrigger
                        value="approval-codes"
                        className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-white/60"
                      >
                        <Lock className="h-4 w-4" />
                        {language === 'ar' ? 'أرقام الاعتماد والتحقق' : 'Approval Codes'}
                      </TabsTrigger>
                    </TabsList>
                  </div>

                  <TabsContent value="users" className="mt-0">
                    <div className="bg-white rounded-2xl shadow-sm border border-purple-100/70 overflow-hidden">
                      <UserManagement isEmbedded={true} />
                    </div>
                  </TabsContent>

                  <TabsContent value="security-logs" className="mt-0">
                    <div className="bg-white rounded-2xl shadow-sm border border-purple-100/70 overflow-hidden p-4 sm:p-6">
                      <UserActivityReports isEmbedded={true} />
                    </div>
                  </TabsContent>

                  <TabsContent value="approval-codes" className="mt-0">
                    <div className="bg-white rounded-2xl shadow-sm border border-purple-100/70 overflow-hidden p-4 sm:p-6">
                      <ApprovalCodeManager />
                    </div>
                  </TabsContent>
                </Tabs>
              </TabsContent>

              {/* Tab 4: Database Advice */}
              <TabsContent value="database" className="space-y-6">
                <div className="bg-white rounded-2xl shadow-sm border border-purple-100/70 p-6">
                  <DatabaseAdvisor />
                </div>
              </TabsContent>

              {/* Tab 5: Feedback */}
              <TabsContent value="feedback" className="space-y-6">
                <div className="bg-white rounded-2xl shadow-sm border border-purple-100/70 p-4 sm:p-6">
                  <FeedbacksView isEmbedded={true} />
                </div>
              </TabsContent>

              {/* Tab 6: Messages */}
              <TabsContent value="messages" className="space-y-6">
                <div className="bg-white rounded-2xl shadow-sm border border-purple-100/70 p-4 sm:p-6">
                  <ContactMessages isEmbedded={true} userRole={userRole} />
                </div>
              </TabsContent>

              {/* Tab 8: Network Map Executive GIS Dashboard */}
              <TabsContent value="network-map" className="space-y-6">
                <NetworkMapDashboard
                  onStationsSaved={loadStationsOptimized}
                  isReadOnly={isReadOnlyRole(userRole)}
                />
              </TabsContent>

              {/* Tab 7: Operations & Deep Analytics (Owner / Super Admin Only) */}
              {userRole === 'owner' && (
              <TabsContent value="data-operations" className="space-y-6">
                <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-sm border border-purple-100/80 p-5 sm:p-6 space-y-6">
                  {/* Executive Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#50266F] to-[#F17B21] text-white flex items-center justify-center shadow-md shrink-0">
                        <Settings className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                          {t('dashboard', 'dataOperationsTab')}
                        </h2>
                        <p className="text-slate-500 text-xs sm:text-sm">
                          {language === 'ar'
                            ? 'مركز الصيانة التقنية، فحص جودة البيانات، وإدارة المزامنة والذكاء الاصطناعي'
                            : t('dashboard', 'dataOpsDesc')}
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={async () => {
                        clearStationsCache();
                        await loadStationsOptimized();
                        await fetchDuplicateCount();
                        toast({
                          title: language === 'ar' ? 'تم تحديث الكاش والمزامنة' : 'Cache refreshed',
                          description: language === 'ar'
                            ? 'تم مسح الكاش المحلي وجلب أحدث البيانات من قاعدة البيانات.'
                            : 'Local cache cleared and latest data synced.',
                        });
                      }}
                      className="h-9 px-4 rounded-xl border-purple-200 text-[#50266F] hover:bg-purple-50 font-bold text-xs flex items-center gap-2 self-start sm:self-auto"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                      <span>{language === 'ar' ? 'تحديث الكاش والمزامنة' : 'Sync & Clear Cache'}</span>
                    </Button>
                  </div>

                  {/* Data Quality & System Health Summary */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="rounded-xl p-3.5 bg-purple-50/70 border border-purple-100">
                      <div className="text-[11px] font-bold text-slate-500">
                        {language === 'ar' ? 'المحطات النشطة' : 'Active Stations'}
                      </div>
                      <div className="text-2xl font-black text-[#50266F] mt-1 font-mono">
                        {totalStationsCount}
                      </div>
                    </div>

                    <div className="rounded-xl p-3.5 bg-amber-50/70 border border-amber-100">
                      <div className="text-[11px] font-bold text-slate-500">
                        {language === 'ar' ? 'بدون اتجاه طريق (Heading)' : 'Missing Heading'}
                      </div>
                      <div className="text-2xl font-black text-amber-700 mt-1 font-mono">
                        {stations.filter((s) => !s.heading || s.heading === 0).length}
                      </div>
                    </div>

                    <div className="rounded-xl p-3.5 bg-emerald-50/70 border border-emerald-100">
                      <div className="text-[11px] font-bold text-slate-500">
                        {language === 'ar' ? 'حالة الإحداثيات' : 'Coordinates Health'}
                      </div>
                      <div className="text-sm font-extrabold text-emerald-700 mt-2 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span>
                          {stations.filter((s) => !s.latitude || !s.longitude).length === 0
                            ? (language === 'ar' ? 'مكتملة 100%' : '100% Valid')
                            : `${stations.filter((s) => !s.latitude || !s.longitude).length} ${language === 'ar' ? 'ناقصة' : 'missing'}`}
                        </span>
                      </div>
                    </div>

                    <div className={`rounded-xl p-3.5 border ${duplicateCount > 0 ? 'bg-red-50/70 border-red-200' : 'bg-slate-50 border-slate-200'}`}>
                      <div className="text-[11px] font-bold text-slate-500">
                        {language === 'ar' ? 'سجلات مكررة' : 'Duplicates'}
                      </div>
                      <div className={`text-2xl font-black mt-1 font-mono ${duplicateCount > 0 ? 'text-red-600' : 'text-slate-700'}`}>
                        {duplicateCount}
                      </div>
                    </div>
                  </div>

                  {/* Operational Tools Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {/* 1. Duplicate Cleanup */}
                    <motion.div
                      whileHover={{ y: -2 }}
                      className="rounded-2xl p-5 border border-red-200/80 bg-gradient-to-br from-red-50/60 via-white to-white shadow-xs flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                            <Trash2 className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-900 text-sm">{t('dashboard', 'deleteDuplicatesTitle')}</h3>
                            <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                              {language === 'ar'
                                ? 'فحص المحطات المتقاربة أو المتطابقة وحذف التكرار بأمان.'
                                : t('dashboard', 'deleteDuplicatesDesc')}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-red-100/70">
                        <span className={`text-xs font-bold ${duplicateCount > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                          {duplicateCount > 0
                            ? `${duplicateCount} ${language === 'ar' ? 'محطة مكررة' : 'duplicates'}`
                            : (language === 'ar' ? 'لا توجد مكررات' : 'Clean')}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant={duplicateCount > 0 ? "destructive" : "outline"}
                          onClick={handleOpenDeleteDuplicatesDialog}
                          className="h-8 text-xs font-bold rounded-lg"
                        >
                          {language === 'ar' ? 'فحص وتنظيف' : 'Inspect & Clean'}
                        </Button>
                      </div>
                    </motion.div>

                    {/* 2. Data Migration */}
                    <motion.div
                      whileHover={{ y: -2 }}
                      className="rounded-2xl p-5 border border-purple-200/80 bg-gradient-to-br from-purple-50/60 via-white to-white shadow-xs flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-purple-100 text-[#50266F] flex items-center justify-center shrink-0">
                          <ArrowRightLeft className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900 text-sm">{t('dashboard', 'dataMigration')}</h3>
                          <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                            {language === 'ar'
                              ? 'مزامنة البيانات الأساسية والمدن الأولية عند التهيئة فقط.'
                              : t('dashboard', 'dataMigrationDesc')}
                          </p>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-purple-100/70">
                        <DataMigrationButton className="w-full h-8 text-xs" />
                      </div>
                    </motion.div>

                    {/* 3. NeuroFractal AI */}
                    <motion.div
                      whileHover={{ y: -2 }}
                      className="rounded-2xl p-5 border border-orange-200/80 bg-gradient-to-br from-orange-50/60 via-white to-white shadow-xs flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#50266F] to-[#F17B21] text-white flex items-center justify-center shrink-0 shadow-xs">
                          <Brain className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900 text-sm">NeuroFractal AI</h3>
                          <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                            {language === 'ar'
                              ? 'لوحة التحليل الذكي والمساعد العصبي لإدارة الشبكة.'
                              : 'AI Neural Engine & Smart Assistant'}
                          </p>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-orange-100/70">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => window.open('/neurofractal/dashboard', '_blank')}
                          className="w-full h-8 text-xs font-bold rounded-lg bg-gradient-to-r from-[#50266F] to-[#F17B21] text-white hover:opacity-95"
                        >
                          {language === 'ar' ? 'فتح لوحة الذكاء الاصطناعي' : 'Open AI Dashboard'}
                        </Button>
                      </div>
                    </motion.div>
                  </div>

                  {/* Deep System Analytics Integration */}
                  <div className="pt-6 border-t border-slate-100">
                    <AnalyticsDashboard />
                  </div>
                </div>
              </TabsContent>
              )}
            </>
          )}
        </Tabs>
        )}
      </motion.div>

      {/* النوافذ المنبثقة */}
      <StationDialog
        isOpen={isAddDialogOpen || isEditDialogOpen}
        onClose={() => { setIsAddDialogOpen(false); setIsEditDialogOpen(false); }}
        station={currentStation}
        isEditing={isEditDialogOpen}
        onInputChange={handleInputChange}
        onSelectChange={handleSelectChange}
        onSubmit={isAddDialogOpen ? handleAddStation : handleEditStation}
      />
      <DeleteStationDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        stationId={currentStation.id || ""}
        stationName={currentStation.name || ''}
        onConfirm={handleDeleteStation}
      />
      <DuplicateStationDialog
        isOpen={isDuplicateDialogOpen}
        onClose={() => setIsDuplicateDialogOpen(false)}
        duplicateStation={duplicateStation}
        onDelete={handleDeleteStation}
        onContinueAnyway={handleForceAddStation}
      />
      <DeleteDuplicatesDialog
        isOpen={isDeleteDuplicatesDialogOpen}
        onClose={handleCloseDeleteDuplicatesDialog}
        onConfirm={handleDeleteDuplicates}
        duplicateCount={duplicateCount}
      />
    </div>
  );
};

export default Dashboard;
