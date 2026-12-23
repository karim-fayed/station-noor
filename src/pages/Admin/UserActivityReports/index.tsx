/**
 * صفحة تقارير أنشطة المستخدمين
 * تعرض تقارير مفصلة عن جميع أنشطة المستخدمين في النظام
 */

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  Activity,
  Filter,
  Download,
  Calendar,
  User,
  Shield,
  AlertCircle,
  CheckCircle,
  XCircle,
  Clock,
  ArrowLeft,
  Home
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { userActivityService, UserActivity } from '@/services/userActivityService';
import { useLanguage } from '@/i18n/LanguageContext';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import AnalyticsDashboard from '@/components/analytics/AnalyticsDashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BarChart3 } from 'lucide-react';

interface UserActivityReportsProps {
  isEmbedded?: boolean;
  userRole?: string | null;
  userPermissions?: string[];
}

const UserActivityReports: React.FC<UserActivityReportsProps> = ({ isEmbedded = false, userRole, userPermissions = [] }) => {
  const [activities, setActivities] = useState<UserActivity[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    user_id: '',
    action_type: '',
    target_type: '',
    status: '',
    date_from: '',
    date_to: '',
    limit: 50,
    offset: 0
  });
  const { toast } = useToast();
  const { t, language } = useLanguage();

  useEffect(() => {
    fetchActivities();
  }, []);

  const fetchActivities = async () => {
    setLoading(true);
    try {
      console.log('جاري جلب الأنشطة مع الفلاتر:', filters);
      const data = await userActivityService.getActivities(filters);
      console.log('تم جلب الأنشطة:', data);
      setActivities(data || []);
    } catch (error) {
      console.error('خطأ في جلب الأنشطة:', error);
      toast({
        title: t('common', 'error'),
        description: t('common', 'error'),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key: string, value: string) => {
    // تحويل "all" إلى قيمة فارغة للفلاتر
    const filterValue = value === 'all' ? '' : value;

    setFilters(prev => ({
      ...prev,
      [key]: filterValue,
      offset: 0 // إعادة تعيين الصفحة عند تغيير الفلاتر
    }));
  };

  const applyFilters = () => {
    fetchActivities();
  };

  const clearFilters = () => {
    setFilters({
      user_id: '',
      action_type: '',
      target_type: '',
      status: '',
      date_from: '',
      date_to: '',
      limit: 50,
      offset: 0
    });
    setTimeout(fetchActivities, 100);
  };

  const createSampleData = async () => {
    try {
      setLoading(true);
      console.log('بدء إنشاء البيانات التجريبية...');

      const success = await userActivityService.createSampleActivities();

      if (success) {
        toast({
          title: language === 'ar' ? 'تم إنشاء البيانات التجريبية' : 'Sample data created',
          description: language === 'ar' ? 'تم إنشاء بعض الأنشطة التجريبية لاختبار النظام' : 'Sample activities created for testing',
        });
        // انتظار قليل قبل إعادة تحميل البيانات
        setTimeout(() => {
          fetchActivities();
        }, 1000);
      } else {
        toast({
          title: t('common', 'error'),
          description: language === 'ar' ? 'فشل في إنشاء البيانات التجريبية' : 'Failed to create sample data',
          variant: 'destructive',
        });
      }
    } catch (error) {
      console.error('خطأ في إنشاء البيانات التجريبية:', error);
      toast({
        title: t('common', 'error'),
        description: t('common', 'error'),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = () => {
    const headers = [
      language === 'ar' ? 'التاريخ' : 'Date',
      language === 'ar' ? 'المستخدم' : 'User',
      language === 'ar' ? 'نوع العملية' : 'Action Type',
      language === 'ar' ? 'نوع الهدف' : 'Target Type',
      language === 'ar' ? 'اسم الهدف' : 'Target Name',
      language === 'ar' ? 'الوصف' : 'Description',
      language === 'ar' ? 'الحالة' : 'Status',
      language === 'ar' ? 'رقم الاعتماد' : 'Approval Code',
      language === 'ar' ? 'وافق عليها' : 'Approved By'
    ];

    const csvData = activities.map(activity => [
      new Date(activity.created_at).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US'),
      activity.user_email || '',
      getActionTypeLabel(activity.action_type),
      activity.target_type || '',
      activity.target_name || '',
      activity.description,
      getStatusLabel(activity.status),
      activity.approval_code || '',
      activity.approved_by_email || ''
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `user_activities_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const getActionTypeLabel = (actionType: string): string => {
    const labels: { [key: string]: string } = {
      'CREATE_USER': language === 'ar' ? 'إنشاء مستخدم' : 'Create User',
      'UPDATE_USER': language === 'ar' ? 'تحديث مستخدم' : 'Update User',
      'DELETE_USER': language === 'ar' ? 'حذف مستخدم' : 'Delete User',
      'RESET_PASSWORD': language === 'ar' ? 'إعادة تعيين كلمة المرور' : 'Reset Password',
      'CREATE_STATION': language === 'ar' ? 'إنشاء محطة' : 'Create Station',
      'UPDATE_STATION': language === 'ar' ? 'تحديث محطة' : 'Update Station',
      'DELETE_STATION': language === 'ar' ? 'حذف محطة' : 'Delete Station',
      'CREATE_REGION': language === 'ar' ? 'إنشاء منطقة' : 'Create Region',
      'UPDATE_REGION': language === 'ar' ? 'تحديث منطقة' : 'Update Region',
      'DELETE_REGION': language === 'ar' ? 'حذف منطقة' : 'Delete Region',
      'LOGIN': language === 'ar' ? 'تسجيل دخول' : 'Login',
      'LOGOUT': language === 'ar' ? 'تسجيل خروج' : 'Logout',
      'CHANGE_ROLE': language === 'ar' ? 'تغيير الدور' : 'Change Role',
      'APPROVE_ACTION': language === 'ar' ? 'الموافقة على عملية' : 'Approve Action'
    };
    return labels[actionType] || actionType;
  };

  const getStatusLabel = (status: string): string => {
    const labels: { [key: string]: string } = {
      'PENDING': language === 'ar' ? 'في الانتظار' : 'Pending',
      'COMPLETED': language === 'ar' ? 'مكتملة' : 'Completed',
      'FAILED': language === 'ar' ? 'فشلت' : 'Failed',
      'CANCELLED': language === 'ar' ? 'ملغية' : 'Cancelled'
    };
    return labels[status] || status;
  };

  const getStatusBadge = (status: string) => {
    const variants: { [key: string]: any } = {
      'PENDING': { variant: 'secondary', icon: Clock },
      'COMPLETED': { variant: 'default', icon: CheckCircle },
      'FAILED': { variant: 'destructive', icon: XCircle },
      'CANCELLED': { variant: 'outline', icon: AlertCircle }
    };

    const config = variants[status] || variants['COMPLETED'];
    const Icon = config.icon;

    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {getStatusLabel(status)}
      </Badge>
    );
  };

  const loadMore = () => {
    setFilters(prev => ({
      ...prev,
      offset: prev.offset + prev.limit
    }));
    setTimeout(fetchActivities, 100);
  };

  if (isEmbedded) {
    const counts = {
      total: activities.length,
      completed: activities.filter(a => a.status === 'COMPLETED').length,
      pending: activities.filter(a => a.status === 'PENDING').length,
      failed: activities.filter(a => a.status === 'FAILED').length,
    };

    return (
      <div className={`space-y-6 ${language === 'ar' ? 'text-right' : 'text-left'}`} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        {/* Header Title */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-2 border-b border-slate-100">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2.5">
              <span className="p-2 bg-gradient-to-br from-noor-purple/10 to-noor-orange/10 text-noor-purple rounded-xl border border-purple-100">
                <Shield className="h-5 w-5" />
              </span>
              {language === 'ar' ? 'سجل الأمان وتدقيق العمليات' : 'Security Audit Trail'}
            </h2>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">
              {language === 'ar'
                ? 'سجل دقيق ومفصل لجميع الأنشطة والإجراءات وتفويضات المشرفين'
                : 'Detailed audit log of all system activities and supervisor approvals'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={exportToCSV}
              disabled={activities.length === 0}
              className="flex items-center gap-1.5 rounded-xl border-slate-200 text-xs font-bold h-9 shadow-2xs"
            >
              <Download className="h-3.5 w-3.5" />
              {language === 'ar' ? 'تصدير CSV' : 'Export CSV'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={fetchActivities}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-xl border-purple-200 text-noor-purple hover:bg-purple-50 text-xs font-bold h-9 shadow-2xs"
            >
              <Clock className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {language === 'ar' ? 'تحديث' : 'Refresh'}
            </Button>
          </div>
        </div>

        {/* KPI Mini-Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-2xs font-bold text-slate-500">
                {language === 'ar' ? 'إجمالي السجلات' : 'Total Logs'}
              </span>
              <Activity className="h-4 w-4 text-slate-400" />
            </div>
            <p className="text-2xl font-black text-slate-800">{counts.total}</p>
          </div>

          <div className="p-4 bg-white rounded-2xl border border-emerald-100 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-2xs font-bold text-emerald-600">
                {language === 'ar' ? 'عمليات مكتملة' : 'Completed'}
              </span>
              <CheckCircle className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="text-2xl font-black text-emerald-700">{counts.completed}</p>
          </div>

          <div className="p-4 bg-white rounded-2xl border border-amber-100 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-2xs font-bold text-amber-600">
                {language === 'ar' ? 'في الانتظار' : 'Pending'}
              </span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="text-2xl font-black text-amber-700">{counts.pending}</p>
          </div>

          <div className="p-4 bg-white rounded-2xl border border-rose-100 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-2xs font-bold text-rose-600">
                {language === 'ar' ? 'فشلت / مرفوضة' : 'Failed / Alert'}
              </span>
              <XCircle className="h-4 w-4 text-rose-500" />
            </div>
            <p className="text-2xl font-black text-rose-700">{counts.failed}</p>
          </div>
        </div>

        {/* Filters Toolbar */}
        <div className="p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <Label htmlFor="action_type" className="text-2xs font-bold text-slate-600 block mb-1">
                {language === 'ar' ? 'نوع العملية' : 'Action Type'}
              </Label>
              <Select value={filters.action_type || 'all'} onValueChange={(value) => handleFilterChange('action_type', value)}>
                <SelectTrigger className="h-9 rounded-xl border-slate-200 bg-white text-xs">
                  <SelectValue placeholder={language === 'ar' ? 'جميع العمليات' : 'All Actions'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{language === 'ar' ? 'جميع العمليات' : 'All Actions'}</SelectItem>
                  <SelectItem value="CREATE_USER">{language === 'ar' ? 'إنشاء مستخدم' : 'Create User'}</SelectItem>
                  <SelectItem value="UPDATE_USER">{language === 'ar' ? 'تحديث مستخدم' : 'Update User'}</SelectItem>
                  <SelectItem value="DELETE_USER">{language === 'ar' ? 'حذف مستخدم' : 'Delete User'}</SelectItem>
                  <SelectItem value="DELETE_STATION">{language === 'ar' ? 'حذف محطة' : 'Delete Station'}</SelectItem>
                  <SelectItem value="LOGIN">{language === 'ar' ? 'تسجيل دخول' : 'Login'}</SelectItem>
                  <SelectItem value="LOGOUT">{language === 'ar' ? 'تسجيل خروج' : 'Logout'}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="status" className="text-2xs font-bold text-slate-600 block mb-1">
                {language === 'ar' ? 'حالة العملية' : 'Status'}
              </Label>
              <Select value={filters.status || 'all'} onValueChange={(value) => handleFilterChange('status', value)}>
                <SelectTrigger className="h-9 rounded-xl border-slate-200 bg-white text-xs">
                  <SelectValue placeholder={language === 'ar' ? 'جميع الحالات' : 'All Statuses'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{language === 'ar' ? 'جميع الحالات' : 'All Statuses'}</SelectItem>
                  <SelectItem value="COMPLETED">{language === 'ar' ? 'مكتملة' : 'Completed'}</SelectItem>
                  <SelectItem value="PENDING">{language === 'ar' ? 'في الانتظار' : 'Pending'}</SelectItem>
                  <SelectItem value="FAILED">{language === 'ar' ? 'فشلت' : 'Failed'}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="date_from" className="text-2xs font-bold text-slate-600 block mb-1">
                {language === 'ar' ? 'من تاريخ' : 'From Date'}
              </Label>
              <Input
                id="date_from"
                type="date"
                className="h-9 rounded-xl border-slate-200 bg-white text-xs"
                value={filters.date_from}
                onChange={(e) => handleFilterChange('date_from', e.target.value)}
              />
            </div>

            <div className="flex items-end gap-2">
              <Button size="sm" onClick={applyFilters} disabled={loading} className="flex-1 h-9 rounded-xl bg-gradient-to-r from-noor-purple to-noor-orange text-white font-bold text-xs shadow-xs">
                <Filter className={`h-3.5 w-3.5 ${language === 'ar' ? 'ml-1.5' : 'mr-1.5'}`} />
                {language === 'ar' ? 'تطبيق الفلتر' : 'Apply'}
              </Button>
              <Button size="sm" variant="ghost" onClick={clearFilters} className="h-9 px-3 rounded-xl text-xs text-slate-500 hover:text-slate-700">
                {language === 'ar' ? 'إعادة تعيين' : 'Reset'}
              </Button>
            </div>
          </div>
        </div>

        {/* Table Content */}
        <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-2xs">
          {activities.length === 0 ? (
            <div className="text-center py-16 bg-slate-50/40">
              <div className="p-4 bg-white rounded-full shadow-xs w-fit mx-auto mb-3">
                <Activity className="h-10 w-10 text-slate-300" />
              </div>
              <p className="text-base font-bold text-slate-700">
                {language === 'ar' ? 'لا توجد سجلات أمان حالياً' : 'No activity records found'}
              </p>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                {language === 'ar'
                  ? 'يتم تسجيل جميع أنشطة الدخول والتعديلات والحذف وتفويضات المشرفين تلقائياً'
                  : 'All logins, edits, deletions, and supervisor approvals are automatically audited here'}
              </p>
              {!loading && (
                <Button variant="link" onClick={createSampleData} className="mt-3 text-noor-purple font-bold text-xs">
                  {language === 'ar' ? 'إنشاء بيانات تجريبية للاختبار' : 'Create sample audit data'}
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/80 border-b border-slate-200/80">
                  <TableRow>
                    <TableHead className={`text-xs font-bold text-slate-600 ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                      {language === 'ar' ? 'التاريخ والوقت' : 'Date & Time'}
                    </TableHead>
                    <TableHead className={`text-xs font-bold text-slate-600 ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                      {language === 'ar' ? 'المستخدم المنفذ' : 'Executed By'}
                    </TableHead>
                    <TableHead className={`text-xs font-bold text-slate-600 ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                      {language === 'ar' ? 'نوع الإجراء' : 'Action'}
                    </TableHead>
                    <TableHead className={`text-xs font-bold text-slate-600 ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                      {language === 'ar' ? 'تفاصيل العملية' : 'Description'}
                    </TableHead>
                    <TableHead className={`text-xs font-bold text-slate-600 ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                      {language === 'ar' ? 'الحالة' : 'Status'}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activities.map((activity, idx) => (
                    <TableRow key={activity.id} className={idx % 2 === 1 ? 'bg-slate-50/40 hover:bg-slate-50/80' : 'hover:bg-slate-50/60'}>
                      <TableCell className="font-mono text-2xs text-slate-500 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3 w-3 text-slate-400" />
                          <span>{new Date(activity.created_at).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US')}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-noor-purple/20 to-noor-orange/20 text-noor-purple flex items-center justify-center font-bold text-2xs">
                            {(activity.user_name || activity.user_email || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-xs text-slate-800 truncate">
                              {activity.user_name || activity.user_email}
                            </span>
                            <span className="text-[10px] text-slate-400 font-medium">
                              {activity.user_role || 'user'}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-bold rounded-lg ${
                            activity.action_type.includes('DELETE')
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : activity.action_type.includes('CREATE')
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : activity.action_type.includes('UPDATE')
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}
                        >
                          {getActionTypeLabel(activity.action_type)}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[280px] text-xs text-slate-600 truncate font-medium" title={activity.description}>
                        {activity.description}
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(activity.status)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {activities.length > 0 && activities.length >= filters.limit && (
            <div className="flex justify-center p-4 border-t border-slate-100 bg-slate-50/50">
              <Button variant="outline" size="sm" onClick={loadMore} disabled={loading} className="rounded-xl text-xs font-bold">
                {language === 'ar' ? 'تحميل المزيد من السجلات' : 'Load More Logs'}
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-gradient-to-br from-purple-50 via-white to-orange-50 ${language === 'ar' ? 'text-right' : 'text-left'}`} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div className="w-full max-w-none px-2 sm:px-4 py-4">
        {/* Header */}
        <AdminPageHeader
          title={language === 'ar' ? 'النظام والبيانات والتحليلات العميقة' : 'System Data & Deep Analytics'}
          description={language === 'ar' ? 'تتبع تفاعل الزوار مع المحطات، وسجلات الأنشطة والعمليات الإدارية' : 'Track user interaction with stations and administrative audit logs'}
          icon={Activity}
          badgeText={language === 'ar' ? 'بيانات فعلية 100%' : '100% Real Data'}
          badgeVariant="purple"
          backUrl="/admin/dashboard"
          breadcrumbs={[
            { label: language === 'ar' ? 'النظام والبيانات' : 'System & Data' }
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Link to="/admin/dashboard">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-1.5 border-purple-200 text-noor-purple hover:bg-purple-50 rounded-xl h-9 text-xs font-bold"
                >
                  <Home size={15} /> {language === 'ar' ? 'الرئيسية' : 'Home'}
                </Button>
              </Link>
            </div>
          }
        />

        <Tabs defaultValue="deep-analytics" className="w-full mb-8">
          <TabsList className="grid w-full grid-cols-2 mb-6 h-12 bg-white/80 backdrop-blur-md rounded-2xl border border-purple-100 p-1 shadow-xs">
            <TabsTrigger
              value="deep-analytics"
              className="rounded-xl font-bold text-xs sm:text-sm data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-md transition-all flex items-center justify-center gap-2"
            >
              <BarChart3 className="w-4 h-4" />
              <span>{language === 'ar' ? 'تحليلات النظام العميقة' : 'Deep System Analytics'}</span>
            </TabsTrigger>
            <TabsTrigger
              value="activity-logs"
              className="rounded-xl font-bold text-xs sm:text-sm data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-md transition-all flex items-center justify-center gap-2"
            >
              <Activity className="w-4 h-4" />
              <span>{language === 'ar' ? 'سجلات أنشطة المستخدمين' : 'User Activity Audit Logs'}</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="deep-analytics" className="mt-0">
            <AnalyticsDashboard />
          </TabsContent>

          <TabsContent value="activity-logs" className="mt-0 space-y-6">

        {/* Filters */}
        {(userRole === 'owner' || userPermissions.includes('view_users')) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Filter className="h-5 w-5" />
                  {language === 'ar' ? 'فلاتر البحث' : 'Search Filters'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                  <div>
                    <Label htmlFor="action_type">{language === 'ar' ? 'نوع العملية' : 'Action Type'}</Label>
                    <Select value={filters.action_type || 'all'} onValueChange={(value) => handleFilterChange('action_type', value)}>
                      <SelectTrigger>
                        <SelectValue placeholder={language === 'ar' ? 'جميع العمليات' : 'All Actions'} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{language === 'ar' ? 'جميع العمليات' : 'All Actions'}</SelectItem>
                        <SelectItem value="CREATE_USER">{language === 'ar' ? 'إنشاء مستخدم' : 'Create User'}</SelectItem>
                        <SelectItem value="UPDATE_USER">{language === 'ar' ? 'تحديث مستخدم' : 'Update User'}</SelectItem>
                        <SelectItem value="DELETE_USER">{language === 'ar' ? 'حذف مستخدم' : 'Delete User'}</SelectItem>
                        <SelectItem value="LOGIN">{language === 'ar' ? 'تسجيل دخول' : 'Login'}</SelectItem>
                        <SelectItem value="LOGOUT">{language === 'ar' ? 'تسجيل خروج' : 'Logout'}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="target_type">{language === 'ar' ? 'نوع الهدف' : 'Target Type'}</Label>
                    <Select value={filters.target_type || 'all'} onValueChange={(value) => handleFilterChange('target_type', value)}>
                      <SelectTrigger>
                        <SelectValue placeholder={language === 'ar' ? 'جميع الأهداف' : 'All Targets'} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{language === 'ar' ? 'جميع الأهداف' : 'All Targets'}</SelectItem>
                        <SelectItem value="USER">{language === 'ar' ? 'مستخدم' : 'User'}</SelectItem>
                        <SelectItem value="STATION">{language === 'ar' ? 'محطة' : 'Station'}</SelectItem>
                        <SelectItem value="REGION">{language === 'ar' ? 'منطقة' : 'Region'}</SelectItem>
                        <SelectItem value="SYSTEM">{language === 'ar' ? 'النظام' : 'System'}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="status">{language === 'ar' ? 'الحالة' : 'Status'}</Label>
                    <Select value={filters.status || 'all'} onValueChange={(value) => handleFilterChange('status', value)}>
                      <SelectTrigger>
                        <SelectValue placeholder={language === 'ar' ? 'جميع الحالات' : 'All Statuses'} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{language === 'ar' ? 'جميع الحالات' : 'All Statuses'}</SelectItem>
                        <SelectItem value="COMPLETED">{language === 'ar' ? 'مكتملة' : 'Completed'}</SelectItem>
                        <SelectItem value="PENDING">{language === 'ar' ? 'في الانتظار' : 'Pending'}</SelectItem>
                        <SelectItem value="FAILED">{language === 'ar' ? 'فشلت' : 'Failed'}</SelectItem>
                        <SelectItem value="CANCELLED">{language === 'ar' ? 'ملغية' : 'Cancelled'}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="date_from">{language === 'ar' ? 'من تاريخ' : 'From Date'}</Label>
                    <Input
                      id="date_from"
                      type="date"
                      value={filters.date_from}
                      onChange={(e) => handleFilterChange('date_from', e.target.value)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="date_to">{language === 'ar' ? 'إلى تاريخ' : 'To Date'}</Label>
                    <Input
                      id="date_to"
                      type="date"
                      value={filters.date_to}
                      onChange={(e) => handleFilterChange('date_to', e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex gap-2 mt-4">
                  <Button onClick={applyFilters} disabled={loading}>
                    <Filter className={`h-4 w-4 ${language === 'ar' ? 'mr-2' : 'ml-2'}`} />
                    {language === 'ar' ? 'تطبيق الفلاتر' : 'Apply Filters'}
                  </Button>
                  <Button variant="outline" onClick={clearFilters}>
                    {language === 'ar' ? 'مسح الفلاتر' : 'Clear Filters'}
                  </Button>
                  <Button variant="outline" onClick={exportToCSV} disabled={activities.length === 0}>
                    <Download className={`h-4 w-4 ${language === 'ar' ? 'mr-2' : 'ml-2'}`} />
                    {language === 'ar' ? 'تصدير CSV' : 'Export CSV'}
                  </Button>
                  {activities.length === 0 && (
                    <Button variant="secondary" onClick={createSampleData}>
                      <Activity className={`h-4 w-4 ${language === 'ar' ? 'mr-2' : 'ml-2'}`} />
                      {language === 'ar' ? 'إنشاء بيانات تجريبية' : 'Create Sample Data'}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Activities Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>{language === 'ar' ? 'سجل الأنشطة' : 'Activity Log'} ({activities.length})</span>
                {loading && <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-purple-600"></div>}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <div className="text-center py-8">
                  <Activity className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">{language === 'ar' ? 'لا توجد أنشطة للعرض' : 'No activities to display'}</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className={language === 'ar' ? 'text-right' : 'text-left'}>{language === 'ar' ? 'التاريخ والوقت' : 'Date & Time'}</TableHead>
                        <TableHead className={language === 'ar' ? 'text-right' : 'text-left'}>{language === 'ar' ? 'المستخدم' : 'User'}</TableHead>
                        <TableHead className={language === 'ar' ? 'text-right' : 'text-left'}>{language === 'ar' ? 'العملية' : 'Action'}</TableHead>
                        <TableHead className={language === 'ar' ? 'text-right' : 'text-left'}>{language === 'ar' ? 'الهدف' : 'Target'}</TableHead>
                        <TableHead className={language === 'ar' ? 'text-right' : 'text-left'}>{language === 'ar' ? 'الوصف' : 'Description'}</TableHead>
                        <TableHead className={language === 'ar' ? 'text-right' : 'text-left'}>{language === 'ar' ? 'الحالة' : 'Status'}</TableHead>
                        <TableHead className={language === 'ar' ? 'text-right' : 'text-left'}>{language === 'ar' ? 'رقم الاعتماد' : 'Approval Code'}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activities.map((activity) => (
                        <TableRow key={activity.id}>
                          <TableCell className="font-mono text-sm">
                            {new Date(activity.created_at).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US')}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <User className="h-4 w-4 text-gray-500" />
                              <div>
                                <div className="font-medium">{activity.user_name || activity.user_email}</div>
                                <div className="text-xs text-gray-500">{activity.user_role}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {getActionTypeLabel(activity.action_type)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {activity.target_type && (
                              <div>
                                <div className="font-medium">{activity.target_type}</div>
                                {activity.target_name && (
                                  <div className="text-xs text-gray-500">{activity.target_name}</div>
                                )}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="max-w-xs">
                            <div className="truncate" title={activity.description}>
                              {activity.description}
                            </div>
                          </TableCell>
                          <TableCell>
                            {getStatusBadge(activity.status)}
                          </TableCell>
                          <TableCell>
                            {activity.approval_code && (
                              <div className="flex items-center gap-2">
                                <Shield className="h-4 w-4 text-orange-500" />
                                <span className="font-mono text-sm">{activity.approval_code}</span>
                                {activity.approved_by_name && (
                                  <div className="text-xs text-gray-500">
                                    {language === 'ar' ? 'بواسطة:' : 'By:'} {activity.approved_by_name}
                                  </div>
                                )}
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {activities.length > 0 && activities.length >= filters.limit && (
                <div className="flex justify-center mt-4">
                  <Button variant="outline" onClick={loadMore} disabled={loading}>
                    {language === 'ar' ? 'تحميل المزيد' : 'Load More'}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default UserActivityReports;
