/**
 * مكون إدارة أرقام الاعتماد للمشرفين
 * يسمح للمالك بإنشاء وإدارة وتتبع أرقام الاعتماد الرقمية
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  Shield,
  Plus,
  Copy,
  Check,
  Eye,
  EyeOff,
  Calendar,
  Users,
  Hash,
  Search,
  Filter,
  Lock,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Clock,
  UserCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { userActivityService, ApprovalCode } from '@/services/userActivityService';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/i18n/LanguageContext';

interface Supervisor {
  id: string;
  email: string;
  name?: string;
}

interface User {
  id: string;
  email: string;
  name?: string;
  role: string;
}

export const ApprovalCodeManager: React.FC = () => {
  const [codes, setCodes] = useState<ApprovalCode[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showCodes, setShowCodes] = useState<{ [key: string]: boolean }>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'used' | 'expired'>('all');
  const { toast } = useToast();
  const { t, language } = useLanguage();
  const isAr = language === 'ar';

  // بيانات النموذج
  const [formData, setFormData] = useState({
    supervisor_id: '',
    authorized_user_id: '',
    action_type: 'ANY',
    description: '',
    max_uses: 1,
    expires_at: ''
  });

  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);

  useEffect(() => {
    fetchCodes();
    fetchSupervisors();
    fetchUsers();
    fetchCurrentUserRole();

    // الاشتراك في التحديثات المباشرة
    const subscription = userActivityService.subscribeToCodes(() => {
      fetchCodes();
    });

    return () => {
      supabase.removeChannel(subscription);
    };
  }, []);

  const fetchCurrentUserRole = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const { data } = await supabase
        .from('admin_users')
        .select('role')
        .eq('id', session.user.id)
        .single();
      if (data) setCurrentUserRole(data.role);
    }
  };

  const fetchCodes = async () => {
    try {
      const result = await userActivityService.getApprovalCodes();
      setCodes(result || []);
    } catch (error) {
      console.error('خطأ في جلب أرقام الاعتماد:', error);
      setCodes([]);
      toast({
        title: t('common', 'warning'),
        description: t('dashboard', 'noApprovalCodes'),
        variant: 'default',
      });
    }
  };

  const fetchSupervisors = async () => {
    try {
      const { data, error } = await supabase
        .from('admin_users')
        .select('id, email, name')
        .eq('role', 'owner')
        .eq('is_deleted', false);

      if (error) {
        console.error('خطأ في جلب المشرفين:', error);
        return;
      }
      setSupervisors(data || []);
    } catch (error) {
      console.error('خطأ في جلب المشرفين:', error);
    }
  };

  const fetchUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('admin_users')
        .select('id, email, name, role')
        .eq('is_deleted', false)
        .order('role', { ascending: true })
        .order('email', { ascending: true });

      if (error) {
        console.error('خطأ في جلب المستخدمين:', error);
        return;
      }
      setUsers(data || []);
    } catch (error) {
      console.error('خطأ في جلب المستخدمين:', error);
    }
  };

  const handleCreateCode = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.supervisor_id) {
      toast({
        title: t('common', 'error'),
        description: t('dashboard', 'selectSupervisor'),
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);

    try {
      let isoExpiresAt = undefined;
      if (formData.expires_at) {
        try {
          const localDate = new Date(formData.expires_at);
          if (!isNaN(localDate.getTime())) {
            isoExpiresAt = localDate.toISOString();
          }
        } catch (e) {
          console.error('خطأ في تحويل التاريخ:', e);
        }
      }

      const newCode = await userActivityService.createApprovalCode({
        supervisor_id: formData.supervisor_id,
        authorized_user_id: formData.authorized_user_id === 'all' ? undefined : formData.authorized_user_id || undefined,
        action_type: formData.action_type,
        description: formData.description,
        max_uses: formData.max_uses,
        expires_at: isoExpiresAt
      });

      if (newCode) {
        toast({
          title: isAr ? 'تم توليد رقم الاعتماد بنجاح' : 'Approval Code Created',
          description: `${t('dashboard', 'approvalCodeLabel')}: ${newCode.code}`,
        });

        setFormData({
          supervisor_id: '',
          authorized_user_id: '',
          action_type: 'ANY',
          description: '',
          max_uses: 1,
          expires_at: ''
        });

        setShowCreateDialog(false);
        fetchCodes();
      }
    } catch (error: any) {
      toast({
        title: t('common', 'error'),
        description: error.message || t('common', 'error'),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async (id: string, code: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(code);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = code;
        textArea.style.position = "fixed";
        textArea.style.left = "-999999px";
        textArea.style.top = "-999999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
          document.execCommand('copy');
          textArea.remove();
        } catch {
          textArea.remove();
        }
      }

      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);

      toast({
        title: isAr ? 'تم نسخ رقم الاعتماد' : 'Copied to clipboard',
        description: code,
      });
    } catch (err) {
      console.error('Clipboard error:', err);
    }
  };

  const toggleShowCode = (codeId: string) => {
    setShowCodes(prev => ({
      ...prev,
      [codeId]: !prev[codeId]
    }));
  };

  const getCodeStatus = (code: ApprovalCode) => {
    if (!code.is_active) {
      return { status: 'inactive', label: isAr ? 'غير نشط' : 'Inactive', color: 'bg-slate-100 text-slate-600 border-slate-200' };
    }
    if (code.expires_at) {
      const expiryDate = new Date(code.expires_at);
      if (expiryDate.getTime() < Date.now() - 30000) {
        return { status: 'expired', label: isAr ? 'منتهي الصلاحية' : 'Expired', color: 'bg-red-50 text-red-700 border-red-200' };
      }
    }
    if (code.used_count >= code.max_uses) {
      return { status: 'used', label: isAr ? 'مستنفذ بالكامل' : 'Exhausted', color: 'bg-amber-50 text-amber-700 border-amber-200' };
    }
    return { status: 'active', label: isAr ? 'صالح ونشط' : 'Active & Valid', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  };

  const getSupervisorName = (supervisorId: string) => {
    const supervisor = supervisors.find(s => s.id === supervisorId);
    return supervisor?.name || supervisor?.email || (isAr ? 'مشرف غير معروف' : 'Unknown');
  };

  const getAuthorizedUserName = (userId?: string) => {
    if (!userId || userId === 'all') return isAr ? 'جميع المستخدمين المعتمدين' : 'All Authorized Users';
    const user = users.find(u => u.id === userId);
    return user?.name || user?.email || (isAr ? 'مستخدم مخصص' : 'Custom User');
  };

  const getActionBadge = (actionType: string) => {
    switch (actionType) {
      case 'STATION_DELETE':
      case 'DELETE_STATION':
        return { label: isAr ? 'حذف محطة وقود' : 'Delete Station', bg: 'bg-rose-50 text-rose-700 border-rose-200' };
      case 'USER_DELETE':
        return { label: isAr ? 'حذف مستخدم' : 'Delete User', bg: 'bg-red-50 text-red-700 border-red-200' };
      case 'USER_UPDATE':
        return { label: isAr ? 'تعديل مستخدم' : 'Update User', bg: 'bg-amber-50 text-amber-700 border-amber-200' };
      case 'ROLE_CHANGE':
        return { label: isAr ? 'تغيير الصلاحيات' : 'Role Change', bg: 'bg-purple-50 text-purple-700 border-purple-200' };
      case 'ANY':
      default:
        return { label: isAr ? 'شامل لجميع العمليات' : 'Any Action (Global)', bg: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
    }
  };

  // الإحصائيات
  const counts = useMemo(() => {
    let active = 0;
    let expired = 0;
    let used = 0;

    codes.forEach(c => {
      const st = getCodeStatus(c).status;
      if (st === 'active') active++;
      else if (st === 'expired') expired++;
      else if (st === 'used') used++;
    });

    return { total: codes.length, active, expired, used };
  }, [codes]);

  // التصفية والبحث
  const filteredCodes = useMemo(() => {
    return codes.filter(code => {
      const st = getCodeStatus(code).status;
      if (statusFilter !== 'all' && st !== statusFilter) return false;

      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase();
      const matchCode = code.code.toLowerCase().includes(term);
      const matchDesc = code.description?.toLowerCase().includes(term);
      const supervisorName = getSupervisorName(code.supervisor_id).toLowerCase();
      const authorizedName = getAuthorizedUserName(code.authorized_user_id).toLowerCase();
      return matchCode || matchDesc || supervisorName.includes(term) || authorizedName.includes(term);
    });
  }, [codes, statusFilter, searchTerm, supervisors, users]);

  return (
    <div className={`space-y-6 ${isAr ? 'text-right' : 'text-left'}`} dir={isAr ? 'rtl' : 'ltr'}>
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-2 border-b border-slate-100">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <span className="p-2 bg-gradient-to-br from-noor-purple/10 to-noor-orange/10 text-noor-purple rounded-xl border border-purple-100">
              <KeyRound className="h-5 w-5" />
            </span>
            {isAr ? 'إدارة أرقام الاعتماد والتحقق المشفرة' : 'Supervisor Approval Codes'}
          </h2>
          <p className="text-slate-500 text-xs sm:text-sm mt-1">
            {isAr
              ? 'إنشاء ومتابعة رموز التحقق الآمنة الممنوحة للمشرفين لإجراء العمليات الحساسة'
              : 'Generate and monitor secure operational authorization codes'}
          </p>
        </div>

        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2 bg-gradient-to-r from-noor-purple to-noor-orange hover:opacity-95 text-white font-bold h-10 px-5 rounded-xl shadow-xs transition-all text-xs sm:text-sm">
              <Plus className="h-4 w-4" />
              {isAr ? 'توليد رقم اعتماد جديد' : 'Generate Approval Code'}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg rounded-2xl" dir={isAr ? 'rtl' : 'ltr'}>
            <DialogHeader>
              <DialogTitle className="text-xl font-black flex items-center gap-2 text-slate-900">
                <Shield className="h-5 w-5 text-noor-purple" />
                {isAr ? 'توليد رقم اعتماد أمني جديد' : 'Generate Secure Approval Code'}
              </DialogTitle>
            </DialogHeader>

            <form onSubmit={handleCreateCode} className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label htmlFor="supervisor" className="text-xs font-bold text-slate-700">
                  {isAr ? 'المشرف المانح (المالك)' : 'Granting Supervisor'}
                </Label>
                <Select
                  value={formData.supervisor_id}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, supervisor_id: value }))}
                >
                  <SelectTrigger className="h-10 rounded-xl border-slate-200">
                    <SelectValue placeholder={isAr ? 'اختر المشرف المانح...' : 'Select supervisor'} />
                  </SelectTrigger>
                  <SelectContent>
                    {supervisors.map((supervisor) => (
                      <SelectItem key={supervisor.id} value={supervisor.id}>
                        {supervisor.name || supervisor.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="authorized_user" className="text-xs font-bold text-slate-700">
                  {isAr ? 'المستخدم المفوّض له بالتنفيذ' : 'Authorized User'} ({t('common', 'optional')})
                </Label>
                <Select
                  value={formData.authorized_user_id}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, authorized_user_id: value }))}
                >
                  <SelectTrigger className="h-10 rounded-xl border-slate-200">
                    <SelectValue placeholder={isAr ? 'جميع المستخدمين المعتمدين' : 'All Authorized Users'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{isAr ? 'جميع المستخدمين المعتمدين' : 'All Authorized Users'}</SelectItem>
                    {users.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.name || user.email} ({user.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="action_type" className="text-xs font-bold text-slate-700">
                  {isAr ? 'نوع الإجراء المسموح به' : 'Authorized Action Type'}
                </Label>
                <Select
                  value={formData.action_type}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, action_type: value }))}
                >
                  <SelectTrigger className="h-10 rounded-xl border-slate-200">
                    <SelectValue placeholder={isAr ? 'اختر نوع الإجراء...' : 'Select action type'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ANY">{isAr ? 'شامل لجميع العمليات (Global)' : 'Any Action (Global)'}</SelectItem>
                    <SelectItem value="STATION_DELETE">{isAr ? 'حذف محطة وقود (Station Delete)' : 'Delete Station'}</SelectItem>
                    <SelectItem value="USER_DELETE">{isAr ? 'حذف حساب مستخدم (User Delete)' : 'Delete User'}</SelectItem>
                    <SelectItem value="USER_UPDATE">{isAr ? 'تعديل بيانات مستخدم (User Update)' : 'Update User'}</SelectItem>
                    <SelectItem value="ROLE_CHANGE">{isAr ? 'تغيير صلاحيات ورتب (Role Change)' : 'Role Change'}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="max_uses" className="text-xs font-bold text-slate-700">
                    {isAr ? 'عدد مرات الاستخدام' : 'Max Uses'}
                  </Label>
                  <Input
                    id="max_uses"
                    type="number"
                    min="1"
                    max="10"
                    value={formData.max_uses}
                    onChange={(e) => setFormData(prev => ({ ...prev, max_uses: parseInt(e.target.value) || 1 }))}
                    className="h-10 rounded-xl border-slate-200"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="expires_at" className="text-xs font-bold text-slate-700">
                    {isAr ? 'تاريخ ووقت الانتهاء' : 'Expiration Date'}
                  </Label>
                  <Input
                    id="expires_at"
                    type="datetime-local"
                    value={formData.expires_at}
                    onChange={(e) => setFormData(prev => ({ ...prev, expires_at: e.target.value }))}
                    className="h-10 rounded-xl border-slate-200 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-xs font-bold text-slate-700">
                  {isAr ? 'الغرض والسبب الإداري' : 'Administrative Purpose'}
                </Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder={isAr ? 'مثال: تفويض لحذف محطة مكررة في الرياض...' : 'Purpose of the authorization code...'}
                  rows={2}
                  className="rounded-xl border-slate-200 text-xs"
                />
              </div>

              <div className="flex gap-2.5 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCreateDialog(false)}
                  disabled={loading}
                  className="w-1/2 h-10 rounded-xl font-bold"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-1/2 h-10 rounded-xl font-bold bg-gradient-to-r from-noor-purple to-noor-orange text-white shadow-xs"
                >
                  {loading ? (isAr ? 'جاري التوليد...' : 'Generating...') : (isAr ? 'تأكيد التوليد' : 'Generate Code')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div
          onClick={() => setStatusFilter('all')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'all'
              ? 'bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-md border-slate-900'
              : 'bg-white hover:bg-slate-50/80 border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className={`text-2xs font-bold ${statusFilter === 'all' ? 'text-slate-300' : 'text-slate-500'}`}>
              {isAr ? 'إجمالي الرموز' : 'Total Codes'}
            </span>
            <Hash className={`h-4 w-4 ${statusFilter === 'all' ? 'text-slate-300' : 'text-slate-400'}`} />
          </div>
          <p className={`text-2xl font-black ${statusFilter === 'all' ? 'text-white' : 'text-slate-800'}`}>
            {counts.total}
          </p>
        </div>

        <div
          onClick={() => setStatusFilter('active')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'active'
              ? 'bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-md border-emerald-600'
              : 'bg-white hover:bg-emerald-50/40 border-emerald-100 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className={`text-2xs font-bold ${statusFilter === 'active' ? 'text-emerald-100' : 'text-emerald-600'}`}>
              {isAr ? 'رموز نشطة وصالحة' : 'Active & Valid'}
            </span>
            <CheckCircle2 className={`h-4 w-4 ${statusFilter === 'active' ? 'text-emerald-200' : 'text-emerald-500'}`} />
          </div>
          <p className={`text-2xl font-black ${statusFilter === 'active' ? 'text-white' : 'text-emerald-700'}`}>
            {counts.active}
          </p>
        </div>

        <div
          onClick={() => setStatusFilter('used')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'used'
              ? 'bg-gradient-to-br from-amber-600 to-orange-600 text-white shadow-md border-amber-600'
              : 'bg-white hover:bg-amber-50/40 border-amber-100 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className={`text-2xs font-bold ${statusFilter === 'used' ? 'text-amber-100' : 'text-amber-600'}`}>
              {isAr ? 'مستنفذة بالكامل' : 'Exhausted'}
            </span>
            <Clock className={`h-4 w-4 ${statusFilter === 'used' ? 'text-amber-200' : 'text-amber-500'}`} />
          </div>
          <p className={`text-2xl font-black ${statusFilter === 'used' ? 'text-white' : 'text-amber-700'}`}>
            {counts.used}
          </p>
        </div>

        <div
          onClick={() => setStatusFilter('expired')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'expired'
              ? 'bg-gradient-to-br from-rose-600 to-red-600 text-white shadow-md border-rose-600'
              : 'bg-white hover:bg-rose-50/40 border-rose-100 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className={`text-2xs font-bold ${statusFilter === 'expired' ? 'text-rose-100' : 'text-rose-600'}`}>
              {isAr ? 'منتهية الصلاحية' : 'Expired'}
            </span>
            <AlertTriangle className={`h-4 w-4 ${statusFilter === 'expired' ? 'text-rose-200' : 'text-rose-500'}`} />
          </div>
          <p className={`text-2xl font-black ${statusFilter === 'expired' ? 'text-white' : 'text-rose-700'}`}>
            {counts.expired}
          </p>
        </div>
      </div>

      {/* Toolbar: Search and Filter Tabs */}
      <div className="bg-slate-50/70 p-3 sm:p-4 rounded-2xl border border-slate-200/80 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-96">
          <Search
            className={`absolute ${
              isAr ? 'right-3.5' : 'left-3.5'
            } top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400`}
          />
          <Input
            placeholder={isAr ? 'بحث برقم الاعتماد، المشرف، أو الغرض...' : 'Search codes...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`${
              isAr ? 'pr-10' : 'pl-10'
            } h-10 rounded-xl border-slate-200 bg-white focus:border-noor-purple text-xs sm:text-sm font-medium shadow-2xs`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
          {(['all', 'active', 'used', 'expired'] as const).map((s) => {
            const isActive = statusFilter === s;
            const label =
              s === 'all'
                ? isAr ? 'الكل' : 'All'
                : s === 'active'
                ? isAr ? 'النشطة' : 'Active'
                : s === 'used'
                ? isAr ? 'المستنفذة' : 'Exhausted'
                : isAr ? 'المنتهية' : 'Expired';
            return (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                  isActive
                    ? 'bg-gradient-to-r from-noor-purple to-noor-orange text-white border-transparent shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-purple-200 hover:bg-purple-50/30 shadow-2xs'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Codes Grid */}
      {filteredCodes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400">
          <div className="p-4 bg-white rounded-full shadow-xs mb-3">
            <Lock className="h-10 w-10 text-slate-300" />
          </div>
          <p className="text-base font-bold text-slate-700">
            {isAr ? 'لا توجد أرقام اعتماد مطابقة' : 'No approval codes found'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {isAr ? 'يمكنك توليد رقم اعتماد جديد بالضغط على الزر أعلاه' : 'Generate a new code to get started'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          <AnimatePresence>
            {filteredCodes.map((code, idx) => {
              const statusCfg = getCodeStatus(code);
              const actionCfg = getActionBadge(code.action_type);
              const isRevealed = showCodes[code.id];
              const isCopied = copiedId === code.id;
              const usagePercent = Math.min(100, Math.round((code.used_count / (code.max_uses || 1)) * 100));

              return (
                <motion.div
                  key={code.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ delay: idx * 0.03 }}
                  className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-purple-200 transition-all duration-200 p-5 flex flex-col justify-between space-y-4"
                >
                  {/* Card Header */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className={`inline-flex items-center gap-1.5 text-2xs px-2.5 py-0.5 rounded-full border font-bold ${statusCfg.color}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.status === 'active' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
                        {statusCfg.label}
                      </span>

                      <span className={`text-2xs px-2.5 py-0.5 rounded-full border font-bold ${actionCfg.bg}`}>
                        {actionCfg.label}
                      </span>
                    </div>

                    {/* Code Display Box */}
                    <div className="p-3 bg-gradient-to-r from-slate-900 to-slate-800 rounded-xl text-white flex items-center justify-between shadow-inner">
                      <div className="font-mono text-base font-black tracking-widest pl-1">
                        {isRevealed ? code.code : '••••••••'}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => toggleShowCode(code.id)}
                          className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                          title={isRevealed ? 'إخفاء' : 'إظهار'}
                        >
                          {isRevealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button
                          onClick={() => copyToClipboard(code.id, code.code)}
                          className={`p-1.5 rounded-lg transition-all ${
                            isCopied ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white hover:bg-slate-800'
                          }`}
                          title="نسخ الرقم"
                        >
                          {isCopied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Usage Progress Bar */}
                    <div className="mt-3 space-y-1">
                      <div className="flex items-center justify-between text-2xs font-bold text-slate-500">
                        <span>{isAr ? 'مرات الاستخدام' : 'Usage'}</span>
                        <span className="text-slate-700 font-black">
                          {code.used_count} / {code.max_uses}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 rounded-full ${
                            usagePercent >= 100
                              ? 'bg-amber-500'
                              : 'bg-gradient-to-r from-noor-purple to-noor-orange'
                          }`}
                          style={{ width: `${usagePercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Metadata */}
                  <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                    <div className="flex items-center justify-between text-slate-600">
                      <span className="text-2xs text-slate-400 font-medium flex items-center gap-1">
                        <Shield className="h-3 w-3 text-noor-purple" />
                        {isAr ? 'المشرف المانح:' : 'Supervisor:'}
                      </span>
                      <span className="font-bold text-slate-800 truncate max-w-[150px]">
                        {getSupervisorName(code.supervisor_id)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-600">
                      <span className="text-2xs text-slate-400 font-medium flex items-center gap-1">
                        <UserCheck className="h-3 w-3 text-blue-500" />
                        {isAr ? 'المفوّض له:' : 'Authorized:'}
                      </span>
                      <span className="font-bold text-slate-800 truncate max-w-[150px]">
                        {getAuthorizedUserName(code.authorized_user_id)}
                      </span>
                    </div>

                    {code.expires_at && (
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="text-2xs text-slate-400 font-medium flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-amber-500" />
                          {isAr ? 'ينتهي في:' : 'Expires:'}
                        </span>
                        <span className="font-bold text-slate-700 text-2xs" dir="ltr">
                          {new Date(code.expires_at).toLocaleString(isAr ? 'ar-SA' : 'en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </div>
                    )}

                    {code.description && (
                      <div className="mt-2 p-2 rounded-xl bg-amber-50/70 border border-amber-200/60 text-2xs text-amber-800 font-medium">
                        <span className="font-bold ml-1">{isAr ? 'الغرض:' : 'Note:'}</span>
                        {code.description}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};

export default ApprovalCodeManager;
