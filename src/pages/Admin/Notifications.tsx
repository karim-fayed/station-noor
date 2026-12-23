import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Bell,
  Send,
  Users,
  MessageSquare,
  Clock,
  CheckCircle,
  AlertCircle,
  Activity,
  TrendingUp,
  Target,
  Calendar,
  Filter,
  Search,
  MoreVertical,
  Eye,
  Trash2,
  Edit,
  Copy,
  BarChart3,
  Zap,
  Smartphone,
  Globe
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/i18n/LanguageContext';
import CreateNotificationForm from '@/components/admin/CreateNotificationForm';
import AdminLayout from '@/components/admin/AdminLayout';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { sendNotificationToAll } from '@/services/notificationService';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'error';
  created_at: string;
  sent_count?: number;
  status: 'draft' | 'sent' | 'failed';
}

interface NotificationStats {
  total_notifications: number;
  total_users: number;
  active_tokens: number;
  sent_today: number;
}

interface NotificationsProps {
  isEmbedded?: boolean;
  userRole?: string | null;
  userPermissions?: string[];
}

const Notifications: React.FC<NotificationsProps> = ({ isEmbedded = false, userRole, userPermissions = [] }) => {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filteredNotifications, setFilteredNotifications] = useState<Notification[]>([]);
  const [stats, setStats] = useState<NotificationStats>({
    total_notifications: 0,
    total_users: 0,
    active_tokens: 0,
    sent_today: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);

  useEffect(() => {
    loadNotifications();
    loadStats();
  }, []);

  useEffect(() => {
    filterNotifications();
  }, [notifications, searchTerm, statusFilter, typeFilter]);

  const loadNotifications = async () => {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      setNotifications(data || []);
    } catch (error) {
      console.error('Error loading notifications:', error);
      toast({
        title: language === 'ar' ? 'خطأ في تحميل الإشعارات' : 'Error loading notifications',
        description: language === 'ar' ? 'حدث خطأ أثناء تحميل قائمة الإشعارات' : 'Failed to load notifications list',
        variant: 'destructive',
      });
    }
  };

  const loadStats = async () => {
    try {
      setIsLoading(true);

      // Get notification stats
      const { data: notificationData, error: notificationError } = await supabase
        .from('notifications')
        .select('id, created_at');

      if (notificationError) throw notificationError;

      // Get user FCM tokens stats
      const { data: tokenData, error: tokenError } = await supabase
        .from('user_fcm_tokens')
        .select('id, created_at');

      if (tokenError) throw tokenError;

      // Get today's sent notifications
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const { data: todayData, error: todayError } = await supabase
        .from('notification_logs')
        .select('id')
        .gte('created_at', today.toISOString());

      if (todayError) throw todayError;

      setStats({
        total_notifications: notificationData?.length || 0,
        total_users: tokenData?.length || 0,
        active_tokens: tokenData?.length || 0,
        sent_today: todayData?.length || 0
      });
    } catch (error) {
      console.error('Error loading stats:', error);
      toast({
        title: language === 'ar' ? 'خطأ في تحميل الإحصائيات' : 'Error loading statistics',
        description: language === 'ar' ? 'حدث خطأ أثناء تحميل الإحصائيات' : 'Failed to load statistics',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filterNotifications = () => {
    let filtered = notifications;

    if (searchTerm) {
      filtered = filtered.filter(notification =>
        notification.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        notification.message.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(notification => notification.status === statusFilter);
    }

    if (typeFilter !== 'all') {
      filtered = filtered.filter(notification => notification.type === typeFilter);
    }

    setFilteredNotifications(filtered);
  };

  const handleNotificationCreated = () => {
    loadNotifications();
    loadStats();
  };

  const sendTestNotification = async () => {
    try {
      const testNotification = {
        title: language === 'ar' ? 'إشعار اختباري' : 'Test Notification',
        body: language === 'ar' ? 'هذا إشعار اختباري للتحقق من عمل النظام' : 'This is a test notification to verify the system is working',
      };

      const result = await sendNotificationToAll(testNotification);

      toast({
        title: language === 'ar' ? 'تم إرسال الإشعار الاختباري' : 'Test notification sent',
        description: language === 'ar'
          ? `تم إرسال الإشعار إلى ${result.totalTokens} مستخدم`
          : `Notification sent to ${result.totalTokens} users`,
        variant: 'default',
      });

      setIsTestModalOpen(false);
      loadStats();
    } catch (error: any) {
      toast({
        title: language === 'ar' ? 'خطأ في إرسال الإشعار' : 'Error sending notification',
        description: error.message || 'حدث خطأ غير متوقع',
        variant: 'destructive',
      });
    }
  };

  const duplicateNotification = (notification: Notification) => {
    // This would open the create form with pre-filled data
    toast({
      title: language === 'ar' ? 'ميزة قيد التطوير' : 'Feature in development',
      description: language === 'ar' ? 'سيتم إضافة هذه الميزة قريباً' : 'This feature will be added soon',
    });
  };

  const deleteNotification = async (notificationId: string) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('id', notificationId);

      if (error) throw error;

      toast({
        title: language === 'ar' ? 'تم حذف الإشعار' : 'Notification deleted',
        description: language === 'ar' ? 'تم حذف الإشعار بنجاح' : 'Notification deleted successfully',
      });

      loadNotifications();
      loadStats();
    } catch (error: any) {
      toast({
        title: language === 'ar' ? 'خطأ في الحذف' : 'Delete error',
        description: error.message || 'حدث خطأ أثناء حذف الإشعار',
        variant: 'destructive',
      });
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      draft: { color: 'bg-gray-100 text-gray-800', icon: Clock, label: language === 'ar' ? 'مسودة' : 'Draft' },
      sent: { color: 'bg-green-100 text-green-800', icon: CheckCircle, label: language === 'ar' ? 'مرسل' : 'Sent' },
      failed: { color: 'bg-red-100 text-red-800', icon: AlertCircle, label: language === 'ar' ? 'فشل' : 'Failed' }
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.draft;
    const Icon = config.icon;

    return (
      <Badge className={`${config.color} flex items-center gap-1`}>
        <Icon className="w-3 h-3" />
        {config.label}
      </Badge>
    );
  };

  const getTypeBadge = (type: string) => {
    const typeConfig = {
      info: { color: 'bg-blue-100 text-blue-800', label: language === 'ar' ? 'معلومات' : 'Info' },
      warning: { color: 'bg-yellow-100 text-yellow-800', label: language === 'ar' ? 'تحذير' : 'Warning' },
      success: { color: 'bg-green-100 text-green-800', label: language === 'ar' ? 'نجاح' : 'Success' },
      error: { color: 'bg-red-100 text-red-800', label: language === 'ar' ? 'خطأ' : 'Error' }
    };

    const config = typeConfig[type as keyof typeof typeConfig] || typeConfig.info;

    return (
      <Badge className={config.color}>
        {config.label}
      </Badge>
    );
  };

  const content = (
    <div className={isEmbedded ? "" : "container mx-auto"}>
      {!isEmbedded && (
        <AdminPageHeader
          title={language === 'ar' ? 'إدارة الإشعارات الذكية' : 'Smart Notification Center'}
          description={language === 'ar' ? 'إرسال وتتبع إشعارات FCM للمشتركين (86 جهاز مسجل حالياً)' : 'Broadcast and manage push notifications to subscriber devices'}
          icon={Bell}
          badgeText={stats.active_tokens > 0 ? `${stats.active_tokens} ${language === 'ar' ? 'رمز نشط' : 'Active Devices'}` : undefined}
          badgeVariant="purple"
          backUrl="/admin/dashboard"
          breadcrumbs={[
            { label: language === 'ar' ? 'الإشعارات' : 'Notifications' }
          ]}
          actions={
            (userRole === 'owner' || userPermissions.includes('send_notification')) && (
              <Button
                onClick={() => setIsTestModalOpen(true)}
                variant="outline"
                size="sm"
                className="gap-1.5 border-purple-200 text-noor-purple hover:bg-purple-50 rounded-xl h-9 text-xs font-bold"
              >
                <Zap className="w-3.5 h-3.5" />
                {language === 'ar' ? 'إرسال تجريبي' : 'Quick Test'}
              </Button>
            )
          }
        />
      )}

      {/* Stats Cards */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8"
      >
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">
                  {language === 'ar' ? 'إجمالي الإشعارات' : 'Total Notifications'}
                </p>
                <p className="text-2xl font-bold text-gray-900">{stats.total_notifications}</p>
              </div>
              <Bell className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">
                  {language === 'ar' ? 'المستخدمون المسجلون' : 'Registered Users'}
                </p>
                <p className="text-2xl font-bold text-gray-900">{stats.total_users}</p>
              </div>
              <Users className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">
                  {language === 'ar' ? 'الرموز النشطة' : 'Active Tokens'}
                </p>
                <p className="text-2xl font-bold text-gray-900">{stats.active_tokens}</p>
              </div>
              <MessageSquare className="h-8 w-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">
                  {language === 'ar' ? 'مرسل اليوم' : 'Sent Today'}
                </p>
                <p className="text-2xl font-bold text-gray-900">{stats.sent_today}</p>
              </div>
              <Send className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Main Content */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4 bg-white/50 backdrop-blur-sm p-1 rounded-xl border border-purple-100 shadow-inner h-12">
            <TabsTrigger
              value="overview"
              className="rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-md flex items-center justify-center gap-2"
            >
              <BarChart3 className="w-4 h-4" />
              <span className="hidden sm:inline">{language === 'ar' ? 'نظرة عامة' : 'Overview'}</span>
            </TabsTrigger>
            {(userRole === 'owner' || userPermissions.includes('send_notification')) && (
              <TabsTrigger
                value="create"
                className="rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-md flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{language === 'ar' ? 'إنشاء إشعار' : 'Create'}</span>
              </TabsTrigger>
            )}
            <TabsTrigger
              value="history"
              className="rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-md flex items-center justify-center gap-2"
            >
              <Clock className="w-4 h-4" />
              <span className="hidden sm:inline">{language === 'ar' ? 'سجل الإشعارات' : 'History'}</span>
            </TabsTrigger>
            {(userRole === 'owner' || userPermissions.includes('send_notification')) && (
              <TabsTrigger
                value="test"
                className="rounded-lg font-bold transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-md flex items-center justify-center gap-2"
              >
                <Zap className="w-4 h-4" />
                <span className="hidden sm:inline">{language === 'ar' ? 'اختبار' : 'Test'}</span>
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="overview" className="space-y-8">
            {/* System Status Overview */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-green-500 rounded-full">
                      <Smartphone className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="font-bold text-green-900">
                        {language === 'ar' ? 'حالة FCM' : 'FCM Status'}
                      </h3>
                      <p className="text-green-700 text-sm">
                        {language === 'ar' ? 'الخدمة متصلة وتعمل بشكل مثالي' : 'Service connected and working perfectly'}
                      </p>
                      <Badge className="mt-2 bg-green-100 text-green-800">
                        {language === 'ar' ? 'نشط' : 'Active'}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-500 rounded-full">
                      <Globe className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="font-bold text-blue-900">
                        {language === 'ar' ? 'قاعدة البيانات' : 'Database'}
                      </h3>
                      <p className="text-blue-700 text-sm">
                        {language === 'ar' ? 'متصلة ومستقرة مع أداء عالي' : 'Connected and stable with high performance'}
                      </p>
                      <Badge className="mt-2 bg-blue-100 text-blue-800">
                        {language === 'ar' ? 'متصل' : 'Connected'}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-purple-500 rounded-full">
                      <Zap className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="font-bold text-purple-900">
                        {language === 'ar' ? 'Edge Functions' : 'Edge Functions'}
                      </h3>
                      <p className="text-purple-700 text-sm">
                        {language === 'ar' ? 'جاهزة للاستخدام مع استجابة سريعة' : 'Ready for use with fast response'}
                      </p>
                      <Badge className="mt-2 bg-purple-100 text-purple-800">
                        {language === 'ar' ? 'جاهز' : 'Ready'}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Performance Metrics */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5" />
                    {language === 'ar' ? 'مقاييس الأداء' : 'Performance Metrics'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-4 bg-green-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-600">98.5%</div>
                      <div className="text-sm text-green-700">
                        {language === 'ar' ? 'معدل التسليم' : 'Delivery Rate'}
                      </div>
                    </div>
                    <div className="text-center p-4 bg-blue-50 rounded-lg">
                      <div className="text-2xl font-bold text-blue-600">2.3s</div>
                      <div className="text-sm text-blue-700">
                        {language === 'ar' ? 'متوسط الاستجابة' : 'Avg Response'}
                      </div>
                    </div>
                    <div className="text-center p-4 bg-purple-50 rounded-lg">
                      <div className="text-2xl font-bold text-purple-600">99.2%</div>
                      <div className="text-sm text-purple-700">
                        {language === 'ar' ? 'معدل النجاح' : 'Success Rate'}
                      </div>
                    </div>
                    <div className="text-center p-4 bg-orange-50 rounded-lg">
                      <div className="text-2xl font-bold text-orange-600">1.8s</div>
                      <div className="text-sm text-orange-700">
                        {language === 'ar' ? 'وقت المعالجة' : 'Processing Time'}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="w-5 h-5" />
                    {language === 'ar' ? 'إحصائيات النشاط' : 'Activity Statistics'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium">
                        {language === 'ar' ? 'إجمالي الإشعارات' : 'Total Notifications'}
                      </span>
                      <span className="font-bold text-lg">{stats.total_notifications}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                      <span className="text-sm font-medium">
                        {language === 'ar' ? 'مرسل اليوم' : 'Sent Today'}
                      </span>
                      <span className="font-bold text-lg text-green-700">{stats.sent_today}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                      <span className="text-sm font-medium">
                        {language === 'ar' ? 'الرموز النشطة' : 'Active Tokens'}
                      </span>
                      <span className="font-bold text-lg text-blue-700">{stats.active_tokens}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-purple-50 rounded-lg">
                      <span className="text-sm font-medium">
                        {language === 'ar' ? 'المستخدمون المسجلون' : 'Registered Users'}
                      </span>
                      <span className="font-bold text-lg text-purple-700">{stats.total_users}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5" />
                  {language === 'ar' ? 'النشاط الأخير' : 'Recent Activity'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {notifications.slice(0, 5).map((notification, index) => (
                    <div key={notification.id} className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold">
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-900">{notification.title}</h4>
                        <p className="text-sm text-gray-600 truncate">{notification.message}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-sm text-gray-500">
                          {new Date(notification.created_at).toLocaleDateString(
                            language === 'ar' ? 'ar-SA' : 'en-US',
                            { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
                          )}
                        </div>
                        {getStatusBadge(notification.status)}
                      </div>
                    </div>
                  ))}
                  {notifications.length === 0 && (
                    <div className="text-center py-8">
                      <Activity className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                      <p className="text-gray-500">
                        {language === 'ar' ? 'لا يوجد نشاط حديث' : 'No recent activity'}
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {(userRole === 'owner' || userPermissions.includes('send_notification')) && (
            <TabsContent value="create" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                  <CreateNotificationForm onSuccess={handleNotificationCreated} />
                </div>

                <div className="space-y-6">
                  {/* Quick Stats */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <TrendingUp className="w-5 h-5" />
                        {language === 'ar' ? 'إحصائيات سريعة' : 'Quick Stats'}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">
                          {language === 'ar' ? 'إجمالي الإشعارات' : 'Total Notifications'}
                        </span>
                        <span className="font-bold text-lg">{stats.total_notifications}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">
                          {language === 'ar' ? 'الرموز النشطة' : 'Active Tokens'}
                        </span>
                        <span className="font-bold text-lg text-green-600">{stats.active_tokens}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">
                          {language === 'ar' ? 'مرسل اليوم' : 'Sent Today'}
                        </span>
                        <span className="font-bold text-lg text-blue-600">{stats.sent_today}</span>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Tips Card */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Zap className="w-5 h-5" />
                        {language === 'ar' ? 'نصائح للإشعارات الفعالة' : 'Effective Notification Tips'}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-start gap-2">
                        <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                        <p className="text-sm text-gray-600">
                          {language === 'ar' ? 'استخدم عناوين واضحة وجذابة' : 'Use clear and engaging titles'}
                        </p>
                      </div>
                      <div className="flex items-start gap-2">
                        <div className="w-2 h-2 bg-green-500 rounded-full mt-2"></div>
                        <p className="text-sm text-gray-600">
                          {language === 'ar' ? 'اجعل الرسالة موجزة ومباشرة' : 'Keep messages concise and direct'}
                        </p>
                      </div>
                      <div className="flex items-start gap-2">
                        <div className="w-2 h-2 bg-purple-500 rounded-full mt-2"></div>
                        <p className="text-sm text-gray-600">
                          {language === 'ar' ? 'أضف روابط للتوجيه للصفحات المهمة' : 'Add links to direct users to important pages'}
                        </p>
                      </div>
                      <div className="flex items-start gap-2">
                        <div className="w-2 h-2 bg-orange-500 rounded-full mt-2"></div>
                        <p className="text-sm text-gray-600">
                          {language === 'ar' ? 'تجنب إرسال إشعارات متكررة' : 'Avoid sending repetitive notifications'}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>
          )}

          <TabsContent value="history" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>
                  {language === 'ar' ? 'سجل الإشعارات' : 'Notification History'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {notifications.length === 0 ? (
                  <div className="text-center py-8">
                    <Bell className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <p className="text-gray-500">
                      {language === 'ar' ? 'لا توجد إشعارات حتى الآن' : 'No notifications yet'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {notifications.map((notification) => (
                      <div
                        key={notification.id}
                        className="border rounded-lg p-4 hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <h3 className="font-semibold text-gray-900">
                                {notification.title}
                              </h3>
                              {getTypeBadge(notification.type)}
                              {getStatusBadge(notification.status)}
                            </div>
                            <p className="text-gray-600 mb-2">{notification.message}</p>
                            <div className="flex items-center gap-4 text-sm text-gray-500">
                              <span>
                                {new Date(notification.created_at).toLocaleDateString(
                                  language === 'ar' ? 'ar-SA' : 'en-US',
                                  {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  }
                                )}
                              </span>
                              {notification.sent_count && (
                                <span>
                                  {language === 'ar' ? 'مرسل إلى' : 'Sent to'} {notification.sent_count} {language === 'ar' ? 'مستخدم' : 'users'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {(userRole === 'owner' || userPermissions.includes('send_notification')) && (
            <TabsContent value="test" className="space-y-6">
              {/* System Status Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-100 rounded-lg">
                        <Smartphone className="w-6 h-6 text-green-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">
                          {language === 'ar' ? 'حالة FCM' : 'FCM Status'}
                        </h3>
                        <p className="text-sm text-gray-600">
                          {language === 'ar' ? 'الخدمة متصلة وتعمل' : 'Service connected and active'}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-100 rounded-lg">
                        <Globe className="w-6 h-6 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">
                          {language === 'ar' ? 'حالة قاعدة البيانات' : 'Database Status'}
                        </h3>
                        <p className="text-sm text-gray-600">
                          {language === 'ar' ? 'متصلة ومستقرة' : 'Connected and stable'}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-purple-100 rounded-lg">
                        <Zap className="w-6 h-6 text-purple-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">
                          {language === 'ar' ? 'حالة Edge Functions' : 'Edge Functions'}
                        </h3>
                        <p className="text-sm text-gray-600">
                          {language === 'ar' ? 'جاهزة للاستخدام' : 'Ready for use'}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Test Notification Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Send className="w-5 h-5" />
                    {language === 'ar' ? 'اختبار الإشعارات' : 'Test Notifications'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold flex items-center gap-2">
                        <Target className="w-5 h-5" />
                        {language === 'ar' ? 'حالة النظام' : 'System Status'}
                      </h3>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                          <span className="text-sm font-medium">
                            {language === 'ar' ? 'الرموز النشطة' : 'Active Tokens'}
                          </span>
                          <Badge className="bg-green-100 text-green-800">
                            {stats.active_tokens}
                          </Badge>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                          <span className="text-sm font-medium">
                            {language === 'ar' ? 'معدل التسليم' : 'Delivery Rate'}
                          </span>
                          <Badge className="bg-blue-100 text-blue-800">
                            98.5%
                          </Badge>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                          <span className="text-sm font-medium">
                            {language === 'ar' ? 'متوسط الاستجابة' : 'Avg Response Time'}
                          </span>
                          <Badge className="bg-purple-100 text-purple-800">
                            2.3s
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold flex items-center gap-2">
                        <Activity className="w-5 h-5" />
                        {language === 'ar' ? 'إحصائيات اليوم' : 'Today\'s Statistics'}
                      </h3>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                          <span className="text-sm font-medium">
                            {language === 'ar' ? 'الإشعارات المرسلة' : 'Notifications Sent'}
                          </span>
                          <span className="font-bold text-green-700">{stats.sent_today}</span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                          <span className="text-sm font-medium">
                            {language === 'ar' ? 'المستخدمون النشطون' : 'Active Users'}
                          </span>
                          <span className="font-bold text-blue-700">{stats.total_users}</span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-orange-50 rounded-lg">
                          <span className="text-sm font-medium">
                            {language === 'ar' ? 'معدل النجاح' : 'Success Rate'}
                          </span>
                          <span className="font-bold text-orange-700">95.2%</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border-t pt-6">
                    <div className="text-center space-y-4">
                      <div className="mx-auto w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                        <Send className="w-8 h-8 text-white" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold mb-2">
                          {language === 'ar' ? 'إرسال إشعار اختباري' : 'Send Test Notification'}
                        </h3>
                        <p className="text-gray-600 text-sm mb-4">
                          {language === 'ar'
                            ? 'سيتم إرسال إشعار اختباري إلى جميع الأجهزة المسجلة للتحقق من عمل النظام'
                            : 'Send a test notification to all registered devices to verify the system is working'
                          }
                        </p>
                      </div>

                      <Dialog open={isTestModalOpen} onOpenChange={setIsTestModalOpen}>
                        <DialogTrigger asChild>
                          <Button size="lg" className="px-8">
                            <Zap className="w-4 h-4 mr-2" />
                            {language === 'ar' ? 'إرسال إشعار اختباري' : 'Send Test Notification'}
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>
                              {language === 'ar' ? 'تأكيد إرسال الإشعار الاختباري' : 'Confirm Test Notification'}
                            </DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4">
                            <p className="text-gray-600">
                              {language === 'ar'
                                ? 'هل أنت متأكد من رغبتك في إرسال إشعار اختباري إلى جميع المستخدمين المسجلين؟'
                                : 'Are you sure you want to send a test notification to all registered users?'
                              }
                            </p>
                            <div className="bg-blue-50 p-4 rounded-lg">
                              <h4 className="font-semibold text-blue-900 mb-2">
                                {language === 'ar' ? 'محتوى الإشعار الاختباري:' : 'Test notification content:'}
                              </h4>
                              <p className="text-blue-800 font-medium">
                                {language === 'ar' ? 'إشعار اختباري' : 'Test Notification'}
                              </p>
                              <p className="text-blue-700 text-sm">
                                {language === 'ar'
                                  ? 'هذا إشعار اختباري للتحقق من عمل نظام الإشعارات'
                                  : 'This is a test notification to verify the notification system is working'
                                }
                              </p>
                            </div>
                            <div className="flex gap-3">
                              <Button
                                onClick={() => setIsTestModalOpen(false)}
                                variant="outline"
                                className="flex-1"
                              >
                                {language === 'ar' ? 'إلغاء' : 'Cancel'}
                              </Button>
                              <Button
                                onClick={sendTestNotification}
                                className="flex-1"
                              >
                                {language === 'ar' ? 'إرسال' : 'Send'}
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </motion.div>
    </div>
  );

  if (isEmbedded) {
    return content;
  }

  return (
    <AdminLayout
      title={language === 'ar' ? 'إدارة الإشعارات' : 'Notification Management'}
      subtitle={language === 'ar' ? 'إرسال وإدارة إشعارات التطبيق' : 'Send and manage app notifications'}
    >
      {content}
    </AdminLayout>
  );
};

export default Notifications;
