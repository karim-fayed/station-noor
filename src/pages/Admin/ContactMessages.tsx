import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mail,
  Search,
  RefreshCw,
  Loader2,
  MessageSquare,
  CheckCircle,
  Archive,
  Trash2,
  ChevronDown,
  ChevronUp,
  Phone,
  Clock,
  User,
  X,
  Send,
  Inbox
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/i18n/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import AdminPageHeader from "@/components/admin/AdminPageHeader";

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: 'new' | 'read' | 'replied' | 'archived';
  created_at: string;
  updated_at: string;
}

interface ContactMessagesProps {
  isEmbedded?: boolean;
  userRole?: string | null;
  userPermissions?: string[];
}

const STATUS_CONFIG = {
  new: {
    labelAr: 'جديدة',
    labelEn: 'New',
    color: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-500',
    activeBg: 'from-blue-600 to-indigo-600 text-white',
  },
  read: {
    labelAr: 'مقروءة',
    labelEn: 'Read',
    color: 'bg-slate-50 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
    activeBg: 'from-slate-600 to-slate-700 text-white',
  },
  replied: {
    labelAr: 'تم الرد',
    labelEn: 'Replied',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
    activeBg: 'from-emerald-600 to-teal-600 text-white',
  },
  archived: {
    labelAr: 'مؤرشفة',
    labelEn: 'Archived',
    color: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
    activeBg: 'from-amber-600 to-orange-600 text-white',
  },
};

const ContactMessages = ({ isEmbedded = false, userRole, userPermissions = [] }: ContactMessagesProps) => {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'new' | 'read' | 'replied' | 'archived'>('all');
  const isAr = language === 'ar';

  const fetchMessages = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('contact_messages')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setMessages(data || []);
    } catch (err) {
      console.error('Error fetching messages:', err);
      toast({
        title: isAr ? 'خطأ في تحميل الرسائل' : 'Error loading messages',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [isAr, toast]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  const updateStatus = async (id: string, status: ContactMessage['status']) => {
    try {
      const { error } = await supabase
        .from('contact_messages')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
      toast({
        title: isAr ? 'تم تحديث حالة الرسالة' : 'Status updated',
      });
    } catch {
      toast({
        title: isAr ? 'فشل التحديث' : 'Update failed',
        variant: 'destructive',
      });
    }
  };

  const deleteMessage = async (id: string) => {
    try {
      const { error } = await supabase.from('contact_messages').delete().eq('id', id);
      if (error) throw error;
      setMessages((prev) => prev.filter((m) => m.id !== id));
      toast({
        title: isAr ? 'تم حذف الرسالة بنجاح' : 'Message deleted successfully',
      });
    } catch {
      toast({
        title: isAr ? 'فشل حذف الرسالة' : 'Delete failed',
        variant: 'destructive',
      });
    }
  };

  const handleExpand = (msg: ContactMessage) => {
    if (expandedId !== msg.id) {
      setExpandedId(msg.id);
      if (msg.status === 'new') updateStatus(msg.id, 'read');
    } else {
      setExpandedId(null);
    }
  };

  const filtered = messages.filter((m) => {
    const term = searchTerm.toLowerCase();
    const matchSearch =
      !term ||
      m.name?.toLowerCase().includes(term) ||
      m.email?.toLowerCase().includes(term) ||
      m.phone?.toLowerCase().includes(term) ||
      m.message?.toLowerCase().includes(term);
    const matchStatus = filterStatus === 'all' || m.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const counts = {
    all: messages.length,
    new: messages.filter((m) => m.status === 'new').length,
    read: messages.filter((m) => m.status === 'read').length,
    replied: messages.filter((m) => m.status === 'replied').length,
    archived: messages.filter((m) => m.status === 'archived').length,
  };

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div
      className={`${isEmbedded ? 'space-y-6' : 'min-h-screen bg-gradient-to-br from-white via-purple-50/30 to-orange-50/20 p-4 md:p-8 space-y-6'}`}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Top Header */}
      {!isEmbedded ? (
        <AdminPageHeader
          title={isAr ? 'مركز رسائل التواصل والاستفسارات' : 'Contact Messages Center'}
          description={
            isAr
              ? `متابعة واستعراض استفسارات ورسائل العملاء (${counts.all} رسالة إجمالاً)`
              : `Review and respond to client inquiries (${counts.all} total messages)`
          }
          icon={Mail}
          badgeText={counts.new > 0 ? `${counts.new} ${isAr ? 'رسائل جديدة' : 'New'}` : undefined}
          badgeVariant="purple"
          backUrl="/admin/dashboard"
          breadcrumbs={[{ label: isAr ? 'رسائل التواصل' : 'Contact Messages' }]}
          actions={
            <Button
              onClick={fetchMessages}
              variant="outline"
              size="sm"
              className="flex items-center gap-2 border-purple-200 text-noor-purple hover:bg-purple-50 rounded-xl h-10 px-4 text-xs font-bold shadow-xs"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              {isAr ? 'تحديث' : 'Refresh'}
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-2 border-b border-slate-100">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2.5">
              <span className="p-2 bg-gradient-to-br from-noor-purple/10 to-noor-orange/10 text-noor-purple rounded-xl border border-purple-100">
                <Mail className="h-5 w-5" />
              </span>
              {isAr ? 'مركز رسائل التواصل' : 'Contact Messages Center'}
              {counts.new > 0 && (
                <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full bg-blue-600 text-white text-xs font-bold animate-pulse shadow-xs">
                  {counts.new} {isAr ? 'جديدة' : 'New'}
                </span>
              )}
            </h2>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">
              {isAr
                ? 'إدارة واستعراض استفسارات الزوار والرد عليها مباشرة'
                : 'Manage customer inquiries and reply directly'}
            </p>
          </div>
          <Button
            onClick={fetchMessages}
            variant="outline"
            size="sm"
            className="flex items-center gap-1.5 border-purple-200 text-noor-purple hover:bg-purple-50 rounded-xl text-xs font-bold h-9 px-3.5 shadow-2xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            {isAr ? 'تحديث' : 'Refresh'}
          </Button>
        </div>
      )}

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div
          onClick={() => setFilterStatus('all')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'all'
              ? 'bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-md border-slate-900'
              : 'bg-white hover:bg-slate-50/80 border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span
              className={`text-2xs font-bold ${filterStatus === 'all' ? 'text-slate-300' : 'text-slate-500'}`}
            >
              {isAr ? 'إجمالي الرسائل' : 'All Messages'}
            </span>
            <Inbox
              className={`h-4 w-4 ${filterStatus === 'all' ? 'text-slate-300' : 'text-slate-400'}`}
            />
          </div>
          <p
            className={`text-2xl font-black ${filterStatus === 'all' ? 'text-white' : 'text-slate-800'}`}
          >
            {counts.all}
          </p>
        </div>

        <div
          onClick={() => setFilterStatus('new')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'new'
              ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md border-blue-600'
              : 'bg-white hover:bg-blue-50/40 border-blue-100 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span
              className={`text-2xs font-bold ${filterStatus === 'new' ? 'text-blue-100' : 'text-blue-600'}`}
            >
              {isAr ? 'رسائل جديدة' : 'New Messages'}
            </span>
            <span className="relative flex h-2 w-2">
              {counts.new > 0 && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              )}
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
            </span>
          </div>
          <p
            className={`text-2xl font-black ${filterStatus === 'new' ? 'text-white' : 'text-blue-700'}`}
          >
            {counts.new}
          </p>
        </div>

        <div
          onClick={() => setFilterStatus('replied')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'replied'
              ? 'bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-md border-emerald-600'
              : 'bg-white hover:bg-emerald-50/40 border-emerald-100 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span
              className={`text-2xs font-bold ${filterStatus === 'replied' ? 'text-emerald-100' : 'text-emerald-600'}`}
            >
              {isAr ? 'تم الرد' : 'Replied'}
            </span>
            <CheckCircle
              className={`h-4 w-4 ${filterStatus === 'replied' ? 'text-emerald-200' : 'text-emerald-500'}`}
            />
          </div>
          <p
            className={`text-2xl font-black ${filterStatus === 'replied' ? 'text-white' : 'text-emerald-700'}`}
          >
            {counts.replied}
          </p>
        </div>

        <div
          onClick={() => setFilterStatus('archived')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'archived'
              ? 'bg-gradient-to-br from-amber-600 to-orange-600 text-white shadow-md border-amber-600'
              : 'bg-white hover:bg-amber-50/40 border-amber-100 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span
              className={`text-2xs font-bold ${filterStatus === 'archived' ? 'text-amber-100' : 'text-amber-600'}`}
            >
              {isAr ? 'المؤرشفة' : 'Archived'}
            </span>
            <Archive
              className={`h-4 w-4 ${filterStatus === 'archived' ? 'text-amber-200' : 'text-amber-500'}`}
            />
          </div>
          <p
            className={`text-2xl font-black ${filterStatus === 'archived' ? 'text-white' : 'text-amber-700'}`}
          >
            {counts.archived}
          </p>
        </div>
      </div>

      {/* Toolbar: Search and Filter Chips */}
      <div className="bg-slate-50/70 p-3 sm:p-4 rounded-2xl border border-slate-200/80 flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative w-full md:w-96">
          <Search
            className={`absolute ${
              isAr ? 'right-3.5' : 'left-3.5'
            } top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400`}
          />
          <Input
            placeholder={
              isAr ? 'بحث بالاسم، البريد الإلكتروني، أو نص الرسالة...' : 'Search messages...'
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`${
              isAr ? 'pr-10 pl-9' : 'pl-10 pr-9'
            } h-10 rounded-xl border-slate-200 bg-white focus:border-noor-purple focus:ring-2 focus:ring-noor-purple/20 text-xs sm:text-sm font-medium shadow-2xs`}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className={`absolute ${
                isAr ? 'left-3' : 'right-3'
              } top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
          {(['all', 'new', 'read', 'replied', 'archived'] as const).map((s) => {
            const isActive = filterStatus === s;
            const label =
              s === 'all'
                ? isAr
                  ? 'الكل'
                  : 'All'
                : isAr
                ? STATUS_CONFIG[s].labelAr
                : STATUS_CONFIG[s].labelEn;
            return (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                  isActive
                    ? 'bg-gradient-to-r from-noor-purple to-noor-orange text-white border-transparent shadow-xs scale-102'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-purple-200 hover:bg-purple-50/30 shadow-2xs'
                }`}
              >
                <span>{label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {counts[s]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Messages Stream */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-noor-purple">
          <Loader2 className="h-10 w-10 animate-spin mb-3 text-noor-purple" />
          <p className="text-sm font-bold text-slate-600">
            {isAr ? 'جاري تحميل الرسائل...' : 'Loading messages...'}
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400">
          <div className="p-4 bg-white rounded-full shadow-xs mb-3">
            <MessageSquare className="h-10 w-10 text-slate-300" />
          </div>
          <p className="text-base font-bold text-slate-700">
            {isAr ? 'لا توجد رسائل مطابقة' : 'No messages found'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {searchTerm
              ? isAr
                ? 'جرب البحث بكلمات أخرى أو تغيير الفلتر'
                : 'Try different search terms'
              : isAr
              ? 'لم يتم استلام أي رسائل في هذا القسم حتى الآن'
              : 'No inquiries in this folder'}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          <AnimatePresence>
            {filtered.map((msg, idx) => {
              const cfg = STATUS_CONFIG[msg.status];
              const isExpanded = expandedId === msg.id;
              const isNew = msg.status === 'new';

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ delay: idx * 0.03 }}
                  className={`rounded-2xl border transition-all duration-200 overflow-hidden bg-white ${
                    isNew
                      ? 'border-blue-200 shadow-sm shadow-blue-50 ring-1 ring-blue-100'
                      : 'border-slate-200/80 shadow-2xs hover:border-purple-200'
                  }`}
                >
                  {/* Card Header Preview */}
                  <div
                    onClick={() => handleExpand(msg)}
                    className="p-4 sm:p-5 flex items-start gap-3 sm:gap-4 cursor-pointer hover:bg-slate-50/60 transition-colors"
                  >
                    {/* User Avatar */}
                    <div
                      className={`flex-shrink-0 w-11 h-11 rounded-2xl flex items-center justify-center font-black text-white text-base shadow-xs ${
                        isNew
                          ? 'bg-gradient-to-br from-noor-purple to-noor-orange ring-2 ring-purple-100'
                          : 'bg-gradient-to-br from-slate-400 to-slate-500'
                      }`}
                    >
                      {msg.name?.charAt(0)?.toUpperCase() || 'U'}
                    </div>

                    {/* Middle Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-slate-900 text-sm sm:text-base truncate">
                            {msg.name}
                          </h4>
                          <span
                            className={`inline-flex items-center gap-1.5 text-2xs px-2.5 py-0.5 rounded-full border font-bold ${cfg.color}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`}></span>
                            {isAr ? cfg.labelAr : cfg.labelEn}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 text-2xs text-slate-400 font-medium">
                          <Clock className="h-3 w-3" />
                          <span>{formatDate(msg.created_at)}</span>
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-600 line-clamp-1 font-normal">
                        {msg.message}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 sm:gap-4 mt-2 text-2xs text-slate-400 font-medium">
                        <span className="flex items-center gap-1 text-slate-500">
                          <Mail className="h-3 w-3 text-slate-400" />
                          {msg.email}
                        </span>
                        {msg.phone && (
                          <span className="flex items-center gap-1 text-slate-500" dir="ltr">
                            <Phone className="h-3 w-3 text-slate-400" />
                            {msg.phone}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Expand Arrow */}
                    <div className="flex-shrink-0 pt-1 text-slate-400">
                      {isExpanded ? (
                        <div className="p-1 rounded-lg bg-slate-100 text-slate-700">
                          <ChevronUp className="h-4 w-4" />
                        </div>
                      ) : (
                        <div className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                          <ChevronDown className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Expanded Body Details */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="border-t border-slate-100 bg-gradient-to-b from-slate-50/50 to-white"
                      >
                        <div className="p-4 sm:p-6 space-y-4">
                          {/* Sender Contact Badges */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div className="flex items-center gap-2.5 bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                              <User className="h-4 w-4 text-noor-purple" />
                              <div className="min-w-0">
                                <p className="text-2xs text-slate-400 font-bold">
                                  {isAr ? 'المرسل' : 'Sender'}
                                </p>
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {msg.name}
                                </p>
                              </div>
                            </div>

                            <a
                              href={`mailto:${msg.email}`}
                              className="flex items-center gap-2.5 bg-white p-3 rounded-xl border border-slate-200/80 hover:border-blue-300 transition-all shadow-2xs group"
                            >
                              <Mail className="h-4 w-4 text-blue-500 group-hover:scale-110 transition-transform" />
                              <div className="min-w-0">
                                <p className="text-2xs text-slate-400 font-bold">
                                  {isAr ? 'البريد الإلكتروني' : 'Email'}
                                </p>
                                <p className="text-xs font-bold text-blue-600 truncate underline">
                                  {msg.email}
                                </p>
                              </div>
                            </a>

                            <a
                              href={`tel:${msg.phone}`}
                              className="flex items-center gap-2.5 bg-white p-3 rounded-xl border border-slate-200/80 hover:border-emerald-300 transition-all shadow-2xs group"
                            >
                              <Phone className="h-4 w-4 text-emerald-500 group-hover:scale-110 transition-transform" />
                              <div className="min-w-0">
                                <p className="text-2xs text-slate-400 font-bold">
                                  {isAr ? 'رقم الهاتف' : 'Phone'}
                                </p>
                                <p
                                  className="text-xs font-bold text-emerald-600 truncate"
                                  dir="ltr"
                                >
                                  {msg.phone || 'N/A'}
                                </p>
                              </div>
                            </a>
                          </div>

                          {/* Message Full Text Box */}
                          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs relative">
                            <span className="text-2xs font-bold text-slate-400 uppercase tracking-wider block mb-2">
                              {isAr ? 'نص الرسالة والاستفسار' : 'Message Content'}
                            </span>
                            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap font-medium">
                              {msg.message}
                            </p>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
                            <div className="flex flex-wrap items-center gap-2">
                              {/* Reply via email */}
                              <a
                                href={`mailto:${msg.email}?subject=${encodeURIComponent(
                                  isAr
                                    ? `رد على استفسارك - تطبيق محطات نور`
                                    : `Reply to your inquiry - Noor Stations`
                                )}`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl shadow-xs hover:opacity-95 transition-all"
                              >
                                <Send className="h-3.5 w-3.5" />
                                {isAr ? 'الرد عبر البريد' : 'Reply via Email'}
                              </a>

                              {/* Mark replied */}
                              {msg.status !== 'replied' && (
                                <button
                                  onClick={() => updateStatus(msg.id, 'replied')}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-all"
                                >
                                  <CheckCircle className="h-3.5 w-3.5" />
                                  {isAr ? 'تعليم كتم الرد' : 'Mark Replied'}
                                </button>
                              )}

                              {/* Archive */}
                              {msg.status !== 'archived' && (
                                <button
                                  onClick={() => updateStatus(msg.id, 'archived')}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 rounded-xl transition-all"
                                >
                                  <Archive className="h-3.5 w-3.5" />
                                  {isAr ? 'أرشفة الرسالة' : 'Archive'}
                                </button>
                              )}
                            </div>

                            {/* Delete (Owner only) */}
                            {userRole === 'owner' && (
                              <button
                                onClick={() => deleteMessage(msg.id)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 rounded-xl transition-all"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                {isAr ? 'حذف الرسالة' : 'Delete'}
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};

export default ContactMessages;
