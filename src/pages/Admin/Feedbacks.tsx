import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import AuthGuard from '@/components/admin/AuthGuard';
import { Link } from 'react-router-dom';
import {
  Home,
  Download,
  Search,
  Filter,
  Star,
  MapPin,
  Trash2,
  AlertCircle,
  MessageSquare,
  ChevronDown,
  ShieldCheck,
  Phone,
  AlertTriangle,
  Camera,
  MessageCircle,
  Eye,
  CheckCircle2,
  Check,
  Clock,
  ExternalLink,
  X,
  FileText
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { motion, AnimatePresence } from 'framer-motion';
import LoadingSpinner from '@/components/ui/loading-spinner';
import { useLanguage } from '@/i18n/LanguageContext';
import AdminPageHeader from '@/components/admin/AdminPageHeader';

interface Feedback {
  id: string;
  customer_name: string;
  quality_rating: number;
  app_rating: number;
  suggestion?: string;
  latitude?: number;
  longitude?: number;
  city?: string;
  region?: string;
  country?: string;
  ip_address?: string;
  device_info?: any;
  user_agent?: string;
  environment?: string;
  created_at: string;
}

interface FeedbacksAdminProps {
  isEmbedded?: boolean;
  userRole?: string | null;
  userPermissions?: string[];
}

export const STATUS_OPTIONS = [
  { value: 'new', labelAr: 'جديد / قيد المراجعة', labelEn: 'New', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { value: 'contacted', labelAr: 'تم التواصل مع العميل', labelEn: 'Contacted', color: 'bg-blue-100 text-blue-800 border-blue-300' },
  { value: 'in_progress', labelAr: 'جاري المعالجة', labelEn: 'In Progress', color: 'bg-purple-100 text-purple-800 border-purple-300' },
  { value: 'resolved', labelAr: 'تم الحل بنجاح', labelEn: 'Resolved', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { value: 'closed', labelAr: 'مغلق', labelEn: 'Closed', color: 'bg-slate-100 text-slate-700 border-slate-300' },
];

export const getStatusConfig = (status?: string) => {
  return STATUS_OPTIONS.find(s => s.value === status) || STATUS_OPTIONS[0];
};

export const formatWhatsAppNumber = (phoneStr: string | undefined): string => {
  if (!phoneStr) return '';
  let cleaned = phoneStr.replace(/\D/g, '');
  if (cleaned.startsWith('00966')) {
    cleaned = cleaned.slice(2);
  } else if (cleaned.startsWith('05')) {
    cleaned = '966' + cleaned.slice(1);
  } else if (cleaned.startsWith('5') && cleaned.length === 9) {
    cleaned = '966' + cleaned;
  } else if (!cleaned.startsWith('966') && cleaned.length === 9) {
    cleaned = '966' + cleaned;
  }
  return cleaned;
};

const FeedbacksAdmin: React.FC<FeedbacksAdminProps> = ({ isEmbedded = false, userRole, userPermissions = [] }) => {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterRating, setFilterRating] = useState<number | null>(null);
  const [filterCategory, setFilterCategory] = useState<'all' | 'issues' | 'verified_gps' | 'ratings'>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedFeedback, setSelectedFeedback] = useState<Feedback | null>(null);
  const [adminNotesInput, setAdminNotesInput] = useState<string>('');
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const { toast } = useToast();
  const { t, language } = useLanguage();

  const handleOpenDetails = (fb: Feedback) => {
    setSelectedFeedback(fb);
    const parsedDeviceInfo = typeof fb.device_info === 'string'
      ? (() => { try { return JSON.parse(fb.device_info); } catch { return {}; } })()
      : (fb.device_info || {});
    setAdminNotesInput(parsedDeviceInfo.admin_notes || '');
  };

  const handleUpdateStatus = async (
    feedbackId: string,
    newStatus: string,
    adminNotes?: string
  ) => {
    try {
      setUpdatingStatusId(feedbackId);
      const target = feedbacks.find(f => f.id === feedbackId);
      if (!target) return;

      const currentDeviceInfo = typeof target.device_info === 'string'
        ? (() => { try { return JSON.parse(target.device_info); } catch { return {}; } })()
        : (target.device_info || {});

      const updatedDeviceInfo = {
        ...currentDeviceInfo,
        status: newStatus,
        status_updated_at: new Date().toISOString(),
        admin_notes: adminNotes !== undefined ? adminNotes : (currentDeviceInfo.admin_notes || ''),
        updated_by: userRole || 'admin'
      };

      const { error } = await supabase
        .from('feedback')
        .update({
          device_info: updatedDeviceInfo
        })
        .eq('id', feedbackId);

      if (error) throw error;

      setFeedbacks(prev =>
        prev.map(f =>
          f.id === feedbackId
            ? { ...f, device_info: updatedDeviceInfo }
            : f
        )
      );

      if (selectedFeedback && selectedFeedback.id === feedbackId) {
        setSelectedFeedback({ ...selectedFeedback, device_info: updatedDeviceInfo });
      }

      toast({
        title: language === 'ar' ? 'تم تحديث حالة البلاغ' : 'Status Updated',
        description: language === 'ar'
          ? `تم تغيير الحالة إلى: ${getStatusConfig(newStatus).labelAr}`
          : `Status updated to ${getStatusConfig(newStatus).labelEn}`,
      });
    } catch (err: any) {
      console.error('Error updating status:', err);
      toast({
        title: language === 'ar' ? 'فشل التحديث' : 'Update Failed',
        description: err.message || (language === 'ar' ? 'فشل حفظ التعديلات' : 'Failed to save changes'),
        variant: 'destructive',
      });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const fetchFeedbacks = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('feedback')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setFeedbacks((data as unknown as Feedback[]) || []);
    } catch (err: any) {
      toast({
        title: t('dashboard', 'error'),
        description: t('dashboard', 'errorFetchingFeedbacks'),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeedbacks();
  }, []);

  const handleDelete = async (id: string) => {
    try {
      setDeletingId(id);
      const { error } = await supabase.from('feedback').delete().eq('id', id);
      if (error) throw error;

      setFeedbacks(f => f.filter(fb => fb.id !== id));
      toast({
        title: t('dashboard', 'deleted'),
        description: t('dashboard', 'deleteFeedbackSuccess'),
      });
    } catch (err: any) {
      toast({
        title: t('dashboard', 'error'),
        description: t('dashboard', 'errorDeletingFeedback'),
        variant: "destructive",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleExport = async () => {
    const exportData = filteredFeedbacks.map(fb => ({
      'اسم العميل': fb.customer_name,
      'رقم الجوال': fb.device_info?.customer_phone || '-',
      'المحطة': fb.device_info?.station_name || '-',
      'نوع السجل': fb.device_info?.type === 'issue_report' ? 'بلاغ مشكلة' : 'تقييم زيارة',
      'تصنيف المشكلة': fb.device_info?.category || '-',
      'رقم التذكرة': fb.device_info?.ticket_number || '-',
      'موثق GPS': fb.device_info?.is_verified_geofence ? 'نعم (Geofence)' : 'يدوي',
      'تقييم الجودة': fb.quality_rating,
      'تقييم البرنامج': fb.app_rating,
      'التفاصيل': fb.suggestion || '-',
      'المدينة': fb.city || '-',
      'التاريخ': new Date(fb.created_at).toLocaleString('ar-EG'),
    }));

    const XLSX = await import('xlsx');
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'البلاغات والتقييمات');
    XLSX.writeFile(wb, `station_reports_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const filteredFeedbacks = feedbacks.filter(fb => {
    const q = search.toLowerCase();
    const matchesSearch =
      fb.customer_name.toLowerCase().includes(q) ||
      (fb.suggestion || '').toLowerCase().includes(q) ||
      (fb.city || '').toLowerCase().includes(q) ||
      (fb.device_info?.ticket_number || '').toLowerCase().includes(q) ||
      (fb.device_info?.station_name || '').toLowerCase().includes(q) ||
      (fb.device_info?.category || '').toLowerCase().includes(q) ||
      (fb.device_info?.customer_phone || '').includes(q);

    const matchesRating = filterRating ? fb.quality_rating === filterRating : true;

    let matchesCategory = true;
    if (filterCategory === 'issues') {
      matchesCategory = fb.device_info?.type === 'issue_report';
    } else if (filterCategory === 'verified_gps') {
      matchesCategory = Boolean(fb.device_info?.is_verified_geofence);
    } else if (filterCategory === 'ratings') {
      matchesCategory = fb.device_info?.type !== 'issue_report';
    }

    return matchesSearch && matchesRating && matchesCategory;
  });

  const renderStars = (rating: number) => {
    return (
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((s) => (
          <Star
            key={s}
            size={14}
            className={s <= rating ? "fill-orange-400 text-orange-400" : "text-gray-200"}
          />
        ))}
      </div>
    );
  };

  return (
    <div className={`${isEmbedded ? 'p-0' : 'min-h-screen bg-gray-50/50 p-4 md:p-8'}`}>
      <div className="w-full max-w-none space-y-8">

        {/* Header Section */}
        {!isEmbedded && (
          <AdminPageHeader
            title={t('dashboard', 'customerFeedbacks')}
            description={t('dashboard', 'feedbacksDesc')}
            icon={MessageSquare}
            badgeText={feedbacks.length > 0 ? `${feedbacks.length} ${language === 'ar' ? 'تقييم مسجل' : 'Feedbacks'}` : undefined}
            badgeVariant="purple"
            backUrl="/admin/dashboard"
            breadcrumbs={[
              { label: t('dashboard', 'customerFeedbacks') }
            ]}
            actions={
              <div className="flex items-center gap-2">
                <Button
                  onClick={handleExport}
                  variant="outline"
                  size="sm"
                  className="gap-1.5 border-emerald-200 hover:bg-emerald-50 text-emerald-700 h-9 rounded-xl font-bold text-xs"
                >
                  <Download size={15} />
                  {t('dashboard', 'exportExcel')}
                </Button>
                <Link to="/admin/dashboard">
                  <Button
                    size="sm"
                    className="bg-gradient-to-r from-noor-purple to-noor-orange text-white hover:opacity-95 gap-1.5 shadow-sm h-9 rounded-xl font-bold text-xs"
                  >
                    <Home size={15} />
                    {t('dashboard', 'dashboard')}
                  </Button>
                </Link>
              </div>
            }
          />
        )}

        {/* Stats Bar (Summary Cards) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card
            onClick={() => setFilterCategory('all')}
            className={`cursor-pointer transition-all border-2 ${filterCategory === 'all' ? 'border-purple-500 shadow-md bg-purple-50/40' : 'bg-white/60 hover:border-purple-200'}`}
          >
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2.5 bg-purple-100 rounded-xl text-noor-purple">
                <MessageSquare size={20} />
              </div>
              <div>
                <p className="text-xs text-gray-500 font-bold">{language === 'ar' ? 'إجمالي السجلات' : 'Total Reports'}</p>
                <p className="text-xl font-black text-gray-900">{feedbacks.length}</p>
              </div>
            </CardContent>
          </Card>

          <Card
            onClick={() => setFilterCategory('issues')}
            className={`cursor-pointer transition-all border-2 ${filterCategory === 'issues' ? 'border-rose-500 shadow-md bg-rose-50/40' : 'bg-white/60 hover:border-rose-200'}`}
          >
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2.5 bg-rose-100 rounded-xl text-rose-600">
                <AlertTriangle size={20} />
              </div>
              <div>
                <p className="text-xs text-rose-600 font-bold">{language === 'ar' ? 'بلاغات المشكلات' : 'Issue Tickets'}</p>
                <p className="text-xl font-black text-rose-700">
                  {feedbacks.filter(f => f.device_info?.type === 'issue_report').length}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card
            onClick={() => setFilterCategory('verified_gps')}
            className={`cursor-pointer transition-all border-2 ${filterCategory === 'verified_gps' ? 'border-emerald-500 shadow-md bg-emerald-50/40' : 'bg-white/60 hover:border-emerald-200'}`}
          >
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2.5 bg-emerald-100 rounded-xl text-emerald-600">
                <ShieldCheck size={20} />
              </div>
              <div>
                <p className="text-xs text-emerald-600 font-bold">{language === 'ar' ? 'موثقة GPS' : 'GPS Verified'}</p>
                <p className="text-xl font-black text-emerald-700">
                  {feedbacks.filter(f => f.device_info?.is_verified_geofence).length}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card
            onClick={() => setFilterCategory('ratings')}
            className={`cursor-pointer transition-all border-2 ${filterCategory === 'ratings' ? 'border-amber-500 shadow-md bg-amber-50/40' : 'bg-white/60 hover:border-amber-200'}`}
          >
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2.5 bg-amber-100 rounded-xl text-amber-600">
                <Star size={20} />
              </div>
              <div>
                <p className="text-xs text-gray-500 font-bold">{language === 'ar' ? 'متوسط التقييم' : 'Avg Rating'}</p>
                <p className="text-xl font-black text-gray-900">
                  {feedbacks.length > 0
                    ? (feedbacks.reduce((acc, curr) => acc + curr.quality_rating, 0) / feedbacks.length).toFixed(1)
                    : "0.0"}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Card */}
        <Card className="border-none shadow-xl shadow-gray-200/50 overflow-hidden">
          <CardHeader className="bg-white border-b px-6 py-4 space-y-3">
            {/* Filter Chips */}
            <div className="flex items-center gap-2 flex-wrap pb-1">
              <Button
                size="sm"
                variant={filterCategory === 'all' ? 'default' : 'outline'}
                onClick={() => setFilterCategory('all')}
                className={`rounded-xl text-xs font-bold h-8 px-3 ${filterCategory === 'all' ? 'bg-slate-900 text-white' : ''}`}
              >
                {language === 'ar' ? `الكل (${feedbacks.length})` : `All (${feedbacks.length})`}
              </Button>

              <Button
                size="sm"
                variant={filterCategory === 'issues' ? 'default' : 'outline'}
                onClick={() => setFilterCategory('issues')}
                className={`rounded-xl text-xs font-bold h-8 px-3 gap-1.5 ${filterCategory === 'issues' ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'border-rose-200 text-rose-700 hover:bg-rose-50'}`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{language === 'ar' ? `بلاغات المشكلات (${feedbacks.filter(f => f.device_info?.type === 'issue_report').length})` : `Issues (${feedbacks.filter(f => f.device_info?.type === 'issue_report').length})`}</span>
              </Button>

              <Button
                size="sm"
                variant={filterCategory === 'verified_gps' ? 'default' : 'outline'}
                onClick={() => setFilterCategory('verified_gps')}
                className={`rounded-xl text-xs font-bold h-8 px-3 gap-1.5 ${filterCategory === 'verified_gps' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'}`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{language === 'ar' ? `زيارات موثقة GPS (${feedbacks.filter(f => f.device_info?.is_verified_geofence).length})` : `GPS Verified (${feedbacks.filter(f => f.device_info?.is_verified_geofence).length})`}</span>
              </Button>

              <Button
                size="sm"
                variant={filterCategory === 'ratings' ? 'default' : 'outline'}
                onClick={() => setFilterCategory('ratings')}
                className={`rounded-xl text-xs font-bold h-8 px-3 gap-1.5 ${filterCategory === 'ratings' ? 'bg-amber-500 hover:bg-amber-600 text-white' : 'border-amber-200 text-amber-700 hover:bg-amber-50'}`}
              >
                <Star className="h-3.5 w-3.5" />
                <span>{language === 'ar' ? `تقييمات الزوار (${feedbacks.filter(f => f.device_info?.type !== 'issue_report').length})` : `Ratings (${feedbacks.filter(f => f.device_info?.type !== 'issue_report').length})`}</span>
              </Button>
            </div>

            <div className="flex flex-col md:flex-row gap-3 items-center">
              <div className="relative flex-1 group w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-noor-purple transition-colors" size={16} />
                <Input
                  placeholder={language === 'ar' ? 'البحث باسم العميل، رقم الجوال، اسم المحطة، أو رقم التذكرة...' : 'Search by customer, phone, station, or ticket...'}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 border-gray-200 focus:ring-noor-purple focus:border-noor-purple h-9 text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="gap-2 h-9 border-gray-200 px-3 text-xs font-bold">
                      <Filter size={15} />
                      {filterRating ? t('dashboard', 'starsCount', { count: filterRating }) : t('dashboard', 'allRatings')}
                      <ChevronDown size={14} className="text-gray-400" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => setFilterRating(null)}>{t('dashboard', 'allRatings')}</DropdownMenuItem>
                    {[5, 4, 3, 2, 1].map((n) => (
                      <DropdownMenuItem key={n} onClick={() => setFilterRating(n)} className="flex items-center gap-2">
                        <Star size={14} className="fill-orange-400 text-orange-400" />
                        {t('dashboard', 'starsCount', { count: n })}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-24 space-y-4">
                <LoadingSpinner />
                <p className="text-gray-500 animate-pulse">{t('dashboard', 'fetchingFeedbacks')}</p>
              </div>
            ) : filteredFeedbacks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 space-y-4 text-center px-6">
                <div className="p-6 bg-gray-50 rounded-full text-gray-300">
                  <AlertCircle size={48} />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xl font-semibold text-gray-900">{t('dashboard', 'noFeedbacks')}</h3>
                  <p className="text-gray-500 max-w-sm mx-auto">
                    {search || filterRating
                      ? t('dashboard', 'noFeedbacksMatches')
                      : t('dashboard', 'noFeedbacksYet')}
                  </p>
                </div>
                {(search || filterRating) && (
                  <Button
                    variant="link"
                    onClick={() => { setSearch(''); setFilterRating(null); }}
                    className="text-noor-purple"
                  >
                    {t('dashboard', 'resetFilters')}
                  </Button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-gray-50/80">
                    <TableRow>
                      <TableHead className={`w-[200px] ${language === 'ar' ? 'text-right' : 'text-left'} font-bold text-gray-700`}>
                        {language === 'ar' ? 'العميل والمحطة' : 'Customer & Station'}
                      </TableHead>
                      <TableHead className="text-center font-bold text-gray-700">{t('dashboard', 'quality')}</TableHead>
                      <TableHead className="text-center font-bold text-gray-700">{t('dashboard', 'app')}</TableHead>
                      <TableHead className={`${language === 'ar' ? 'text-right' : 'text-left'} font-bold text-gray-700`}>{t('dashboard', 'suggestion')}</TableHead>
                      <TableHead className="text-center font-bold text-gray-700">{language === 'ar' ? 'حالة البلاغ' : 'Status'}</TableHead>
                      <TableHead className="text-center font-bold text-gray-700">{language === 'ar' ? 'البيئة' : 'Environment'}</TableHead>
                      <TableHead className="text-center font-bold text-gray-700">{language === 'ar' ? 'الموقع' : 'Location'}</TableHead>
                      <TableHead className={`${language === 'ar' ? 'text-right' : 'text-left'} font-bold text-gray-700`}>{language === 'ar' ? 'التاريخ' : 'Date'}</TableHead>
                      <TableHead className="text-center font-bold text-gray-700 min-w-[130px]">{language === 'ar' ? 'الإجراءات' : 'Actions'}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <AnimatePresence>
                      {filteredFeedbacks.map((fb, idx) => {
                        const parsedDeviceInfo = typeof fb.device_info === 'string'
                          ? (() => { try { return JSON.parse(fb.device_info); } catch { return {}; } })()
                          : (fb.device_info || {});
                        const currentStatus = parsedDeviceInfo.status || 'new';
                        const statusConfig = getStatusConfig(currentStatus);

                        return (
                          <motion.tr
                            key={fb.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.05 }}
                            className="group border-b hover:bg-purple-50/30 transition-colors"
                          >
                            <TableCell className="font-semibold text-gray-900">
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span>{fb.customer_name}</span>
                                  {parsedDeviceInfo.ticket_number && (
                                    <span className="text-[10px] bg-purple-100 text-purple-800 font-bold px-1.5 py-0.5 rounded-full border border-purple-200">
                                      {parsedDeviceInfo.ticket_number}
                                    </span>
                                  )}
                                  {parsedDeviceInfo.is_verified_geofence && (
                                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-0.5" title="تم التحقق من الوصول الجغرافي الفعلي للمحطة (GPS Geofence)">
                                      <ShieldCheck className="h-3 w-3 inline text-emerald-600" />
                                      <span>موثق GPS</span>
                                    </span>
                                  )}
                                </div>
                                {parsedDeviceInfo.station_name && (
                                  <span className="text-[11px] text-purple-700 font-medium">
                                    محطة: {parsedDeviceInfo.station_name}
                                  </span>
                                )}
                                {parsedDeviceInfo.customer_phone && (
                                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                    <a
                                      href={`tel:${parsedDeviceInfo.customer_phone}`}
                                      className="inline-flex items-center gap-1 text-[10px] bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold px-2 py-0.5 rounded-lg border border-blue-200"
                                      dir="ltr"
                                      title="اتصال هاتفي بالعميل"
                                    >
                                      <Phone className="h-3 w-3 shrink-0 text-blue-600" />
                                      <span>{parsedDeviceInfo.customer_phone}</span>
                                    </a>

                                    <a
                                      href={`https://wa.me/${formatWhatsAppNumber(parsedDeviceInfo.customer_phone)}?text=${encodeURIComponent(
                                        `السلام عليكم أخي ${fb.customer_name}، نتواصل معك بخصوص ${parsedDeviceInfo.type === 'issue_report' ? `بلاغكم رقم (${parsedDeviceInfo.ticket_number || ''}) عن محطة ${parsedDeviceInfo.station_name || ''}` : `تقييمكم لمحطة ${parsedDeviceInfo.station_name || ''}`}.`
                                      )}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[10px] bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold px-2 py-0.5 rounded-lg border border-emerald-200"
                                      title={`محادثة واتساب مباشرة على رقم ${formatWhatsAppNumber(parsedDeviceInfo.customer_phone)}`}
                                    >
                                      <MessageCircle className="h-3 w-3 text-emerald-600" />
                                      <span>واتساب</span>
                                    </a>
                                  </div>
                                )}
                                {fb.ip_address && !parsedDeviceInfo.customer_phone && (
                                  <span className="text-[10px] text-gray-400 font-mono">{fb.ip_address}</span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex justify-center">
                                {renderStars(fb.quality_rating)}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex justify-center">
                                {renderStars(fb.app_rating)}
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[260px]">
                              <div className="space-y-1">
                                {parsedDeviceInfo.type === 'issue_report' && (
                                  <div className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-md">
                                    <AlertTriangle className="h-3 w-3 text-amber-600 shrink-0" />
                                    <span>بلاغ: {parsedDeviceInfo.category || 'مشكلة فنية'}</span>
                                  </div>
                                )}
                                {fb.suggestion ? (
                                  <p className="text-gray-600 line-clamp-2 text-xs leading-relaxed whitespace-pre-line">
                                    {fb.suggestion}
                                  </p>
                                ) : (
                                  <span className="text-gray-300 italic text-xs">{t('dashboard', 'noSuggestionText')}</span>
                                )}
                                {parsedDeviceInfo.photo_url && (
                                  <a
                                    href={parsedDeviceInfo.photo_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-800 font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-200 mt-1"
                                  >
                                    <Camera className="h-3 w-3" />
                                    <span>عرض الصورة</span>
                                  </a>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-center">
                              <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-1 rounded-full border shadow-2xs ${statusConfig.color}`}>
                                {currentStatus === 'resolved' && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                                {currentStatus === 'contacted' && <Phone className="h-3 w-3 text-blue-600" />}
                                {currentStatus === 'in_progress' && <Clock className="h-3 w-3 text-purple-600" />}
                                {currentStatus === 'new' && <AlertTriangle className="h-3 w-3 text-amber-600" />}
                                <span>{language === 'ar' ? statusConfig.labelAr : statusConfig.labelEn}</span>
                              </span>
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge
                                variant="secondary"
                                className={fb.environment === 'production'
                                  ? "bg-green-100 text-green-700 border-none px-2 font-normal"
                                  : "bg-amber-100 text-amber-700 border-none px-2 font-normal"}
                              >
                                {fb.environment === 'production' ? (language === 'ar' ? 'إنتاج' : 'Prod') : (language === 'ar' ? 'تطوير' : 'Dev')}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center">
                              <div className="flex flex-col items-center gap-1">
                                <div className="flex items-center gap-1">
                                  {fb.latitude && fb.longitude ? (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      asChild
                                      className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                    >
                                      <a href={`https://maps.google.com/?q=${fb.latitude},${fb.longitude}`} target="_blank" rel="noreferrer">
                                        <MapPin size={14} />
                                      </a>
                                    </Button>
                                  ) : (
                                    <span className="text-gray-200">
                                      <MapPin size={14} />
                                    </span>
                                  )}
                                  <span className="text-[11px] font-medium text-gray-700">
                                    {fb.city || (fb.latitude ? t('dashboard', 'coordinates') : t('dashboard', 'unknown'))}
                                  </span>
                                </div>
                                {fb.country && (
                                  <span className="text-[9px] text-gray-400 bg-gray-100 px-1 rounded">
                                    {fb.country} {parsedDeviceInfo.method === 'gps' ? '🎯' : '🌐'}
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-xs text-gray-500 font-medium whitespace-nowrap">
                              {new Date(fb.created_at).toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-US', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric'
                              })}
                            </TableCell>
                            <TableCell className="text-center">
                              <div className="flex items-center justify-center gap-1">
                                {/* زر عرض تفاصيل البلاغ والمعالجة */}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleOpenDetails(fb)}
                                  className="h-7 px-2 gap-1 text-[11px] font-bold bg-white text-noor-purple border-purple-200 hover:bg-purple-50 hover:border-noor-purple shadow-2xs rounded-lg"
                                  title="عرض البلاغ كامل واتخاذ الإجراءات"
                                >
                                  <Eye className="h-3 w-3 text-noor-purple" />
                                  <span>{language === 'ar' ? 'عرض' : 'View'}</span>
                                </Button>

                                {/* قائمة سريعة لتغيير الحالة بنقرة واحدة */}
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 w-7 p-0 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                                      title="تغيير الحالة سريعاً"
                                      disabled={updatingStatusId === fb.id}
                                    >
                                      {updatingStatusId === fb.id ? (
                                        <div className="animate-spin border-2 border-noor-purple border-t-transparent rounded-full h-3 w-3" />
                                      ) : (
                                        <ChevronDown className="h-3.5 w-3.5" />
                                      )}
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-52 p-1.5 z-[99999] bg-white shadow-xl rounded-xl border">
                                    <div className="px-2 py-1 text-[10px] font-bold text-slate-400 border-b mb-1">
                                      {language === 'ar' ? 'تحديث حالة البلاغ فوراً:' : 'Quick Status Change:'}
                                    </div>
                                    {STATUS_OPTIONS.map((opt) => (
                                      <DropdownMenuItem
                                        key={opt.value}
                                        onClick={() => handleUpdateStatus(fb.id, opt.value)}
                                        className="flex items-center justify-between text-xs font-bold py-1.5 px-2 rounded-lg cursor-pointer hover:bg-purple-50"
                                      >
                                        <span className="flex items-center gap-1.5">
                                          <span className={`w-2 h-2 rounded-full ${
                                            opt.value === 'resolved' ? 'bg-emerald-500' :
                                            opt.value === 'contacted' ? 'bg-blue-500' :
                                            opt.value === 'in_progress' ? 'bg-purple-500' :
                                            opt.value === 'closed' ? 'bg-gray-400' : 'bg-amber-500'
                                          }`} />
                                          {language === 'ar' ? opt.labelAr : opt.labelEn}
                                        </span>
                                        {currentStatus === opt.value && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                                      </DropdownMenuItem>
                                    ))}
                                  </DropdownMenuContent>
                                </DropdownMenu>

                                {/* زر الحذف */}
                                {(userRole === 'owner' || userPermissions.includes('delete_feedback')) && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleDelete(fb.id)}
                                    disabled={deletingId === fb.id}
                                    className="h-7 w-7 p-0 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="حذف السجل"
                                  >
                                    {deletingId === fb.id ? (
                                      <div className="animate-spin border-2 border-red-600 border-t-transparent rounded-full h-3 w-3" />
                                    ) : (
                                      <Trash2 size={14} />
                                    )}
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </motion.tr>
                        );
                      })}
                    </AnimatePresence>
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Dialog: عرض تفاصيل البلاغ الشاملة واتخاذ الإجراءات */}
        <Dialog open={!!selectedFeedback} onOpenChange={(open) => !open && setSelectedFeedback(null)}>
          <DialogContent
            className="max-w-2xl w-[94%] sm:w-full max-h-[90vh] overflow-y-auto p-0 rounded-2xl border-0 shadow-2xl z-[99999] fixed !left-1/2 !top-1/2 !-translate-x-1/2 !-translate-y-1/2"
            dir={language === 'ar' ? 'rtl' : 'ltr'}
          >
            {selectedFeedback && (() => {
              const parsedDeviceInfo = typeof selectedFeedback.device_info === 'string'
                ? (() => { try { return JSON.parse(selectedFeedback.device_info); } catch { return {}; } })()
                : (selectedFeedback.device_info || {});
              const currentStatus = parsedDeviceInfo.status || 'new';
              const statusConfig = getStatusConfig(currentStatus);
              const isIssue = parsedDeviceInfo.type === 'issue_report';

              return (
                <div>
                  {/* Header Hero */}
                  <div className="bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900 text-white p-5 rounded-t-2xl relative overflow-hidden">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs bg-white/10 backdrop-blur-md px-2.5 py-1 rounded-full font-mono text-purple-200 border border-white/10">
                          {parsedDeviceInfo.ticket_number || `ID: ${selectedFeedback.id.slice(0, 8)}`}
                        </span>
                        {parsedDeviceInfo.is_verified_geofence && (
                          <span className="text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-1 rounded-full font-bold flex items-center gap-1">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>موثق جغرافياً (GPS Geofence)</span>
                          </span>
                        )}
                      </div>
                      <span className={`text-xs font-black px-3 py-1 rounded-full border ${statusConfig.color}`}>
                        {language === 'ar' ? statusConfig.labelAr : statusConfig.labelEn}
                      </span>
                    </div>

                    <h3 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                      <FileText className="h-5 w-5 text-noor-orange shrink-0" />
                      <span>
                        {isIssue
                          ? `بلاغ مشكلة: ${parsedDeviceInfo.category || 'مشكلة عامة'}`
                          : 'تقييم زيارة العميل للمحطة'}
                      </span>
                    </h3>
                    <p className="text-xs text-purple-200 mt-1">
                      محطة: <strong className="text-white">{parsedDeviceInfo.station_name || 'غير محددة'}</strong> {selectedFeedback.city ? `(${selectedFeedback.city})` : ''}
                    </p>
                  </div>

                  <div className="p-5 space-y-4 bg-white">
                    {/* Customer & Location Info Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                      <div className="space-y-1.5">
                        <div className="text-slate-500 font-bold">معلومات العميل:</div>
                        <div className="font-black text-slate-900 text-sm">{selectedFeedback.customer_name}</div>
                        {parsedDeviceInfo.customer_phone ? (
                          <div className="flex items-center gap-2 pt-1 flex-wrap">
                            <a
                              href={`tel:${parsedDeviceInfo.customer_phone}`}
                              className="inline-flex items-center gap-1 bg-white hover:bg-blue-50 text-blue-700 font-bold px-2.5 py-1 rounded-lg border border-blue-200 shadow-2xs"
                              dir="ltr"
                              title="اتصال هاتفي"
                            >
                              <Phone className="h-3.5 w-3.5 text-blue-600" />
                              <span>{parsedDeviceInfo.customer_phone}</span>
                            </a>

                            <a
                              href={`https://wa.me/${formatWhatsAppNumber(parsedDeviceInfo.customer_phone)}?text=${encodeURIComponent(
                                `السلام عليكم أخي ${selectedFeedback.customer_name}، نتواصل معك من إدارة محطات نور بخصوص ${isIssue ? `بلاغكم رقم (${parsedDeviceInfo.ticket_number || ''}) عن محطة ${parsedDeviceInfo.station_name || ''}` : `تقييمكم لمحطة ${parsedDeviceInfo.station_name || ''}`}.`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1 rounded-lg shadow-2xs"
                              title={`إرسال رسالة واتساب على رقم ${formatWhatsAppNumber(parsedDeviceInfo.customer_phone)}`}
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>واتساب ({formatWhatsAppNumber(parsedDeviceInfo.customer_phone)})</span>
                            </a>
                          </div>
                        ) : (
                          <span className="text-slate-400">لا يوجد رقم هاتف</span>
                        )}
                      </div>

                      <div className="space-y-1.5 border-t sm:border-t-0 sm:border-r border-slate-200 sm:pr-3 pt-2 sm:pt-0">
                        <div className="text-slate-500 font-bold">التاريخ والتوقيت:</div>
                        <div className="text-slate-800 font-medium">
                          {new Date(selectedFeedback.created_at).toLocaleString('ar-SA', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </div>

                        {(parsedDeviceInfo.customer_latitude ?? selectedFeedback.latitude) && (parsedDeviceInfo.customer_longitude ?? selectedFeedback.longitude) && (
                          <div className="pt-1">
                            <a
                              href={`https://maps.google.com/?q=${parsedDeviceInfo.customer_latitude ?? selectedFeedback.latitude},${parsedDeviceInfo.customer_longitude ?? selectedFeedback.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline font-bold"
                            >
                              <MapPin className="h-3.5 w-3.5 text-rose-500" />
                              <span>فتح موقع البلاغ على خرائط Google</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Ratings Summary */}
                    <div className="flex items-center justify-around py-1.5 px-3 bg-amber-50/50 rounded-lg border border-amber-200/60">
                      <div className="text-center">
                        <div className="text-[10px] font-bold text-slate-500 mb-0.5">تقييم الجودة والخدمة</div>
                        <div className="flex justify-center">{renderStars(selectedFeedback.quality_rating)}</div>
                      </div>
                      <div className="h-6 w-px bg-amber-200"></div>
                      <div className="text-center">
                        <div className="text-[10px] font-bold text-slate-500 mb-0.5">تقييم التطبيق</div>
                        <div className="flex justify-center">{renderStars(selectedFeedback.app_rating)}</div>
                      </div>
                    </div>

                    {/* Suggestion / Problem Full Text */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-slate-700">نص البلاغ والملاحظة المقدمة:</label>
                      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-800 leading-relaxed whitespace-pre-wrap font-medium">
                        {selectedFeedback.suggestion || 'لا توجد تفاصيل إضافية مكتوبة.'}
                      </div>
                    </div>

                    {/* Attached Photo */}
                    {parsedDeviceInfo.photo_url && (
                      <div className="space-y-1.5">
                        <label className="text-xs font-black text-slate-700">صورة المشكلة المرفقة:</label>
                        <div className="relative rounded-xl overflow-hidden border border-slate-200 group max-h-64 bg-slate-100 flex items-center justify-center">
                          <img
                            src={parsedDeviceInfo.photo_url}
                            alt="صورة المشكلة"
                            className="max-h-64 object-contain"
                          />
                          <a
                            href={parsedDeviceInfo.photo_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="absolute inset-0 bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity gap-2 text-xs font-bold"
                          >
                            <ExternalLink className="h-4 w-4" />
                            <span>عرض الصورة بالحجم الكامل</span>
                          </a>
                        </div>
                      </div>
                    )}

                    {/* Action & Resolution Management Panel */}
                    <div className="p-4 bg-gradient-to-br from-purple-50/70 via-white to-orange-50/40 rounded-xl border-2 border-purple-200/80 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-noor-purple" />
                          <span>إجراءات معالجة البلاغ وتغيير الحالة:</span>
                        </h4>
                        {parsedDeviceInfo.status_updated_at && (
                          <span className="text-[10px] text-slate-500 font-mono">
                            آخر إجراء: {new Date(parsedDeviceInfo.status_updated_at).toLocaleDateString('ar-SA')}
                          </span>
                        )}
                      </div>

                      {/* Status Selection Buttons */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1">
                        {STATUS_OPTIONS.map((opt) => {
                          const isCurrent = currentStatus === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleUpdateStatus(selectedFeedback.id, opt.value, adminNotesInput)}
                              className={`py-1 px-1 rounded-lg text-[11px] font-bold border transition-all text-center ${
                                isCurrent
                                  ? `${opt.color} ring-2 ring-noor-purple/40 shadow-xs`
                                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                              }`}
                            >
                              {opt.labelAr}
                            </button>
                          );
                        })}
                      </div>

                      {/* Admin Resolution Notes */}
                      <div className="space-y-1">
                        <label htmlFor="adminNotes" className="text-[11px] font-bold text-slate-600 block">
                          ملاحظات الإدارة وفريق المتابعة (سجل الإجراءات المتخذة):
                        </label>
                        <Textarea
                          id="adminNotes"
                          rows={2}
                          value={adminNotesInput}
                          onChange={(e) => setAdminNotesInput(e.target.value)}
                          placeholder="اكتب هنا الإجراء المتخذ، مثلاً: تم التواصل مع العميل وتوجيه فريق الصيانة للمحطة لمعالجة المشكلة..."
                          className="rounded-xl border-slate-200 text-xs bg-white min-h-[60px]"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <Button
                          type="button"
                          onClick={() => handleUpdateStatus(selectedFeedback.id, currentStatus, adminNotesInput)}
                          disabled={updatingStatusId === selectedFeedback.id}
                          className="bg-gradient-to-r from-noor-purple to-noor-orange text-white font-black text-xs h-9 px-4 rounded-xl shadow-xs hover:opacity-95"
                        >
                          {updatingStatusId === selectedFeedback.id ? (
                            <div className="flex items-center gap-1.5">
                              <div className="animate-spin border-2 border-white border-t-transparent rounded-full h-3.5 w-3.5" />
                              <span>جاري الحفظ...</span>
                            </div>
                          ) : (
                            <span>حفظ الملاحظات وتأكيد التحديث</span>
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default FeedbacksAdmin;
