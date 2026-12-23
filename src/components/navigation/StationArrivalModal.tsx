/**
 * نافذة التفاعل عند الوصول للمحطة (Geofence Arrival Modal)
 * تتيح تقييم تجربة المحطة أو الإبلاغ الفوري عن مشكلة وتعبئة بيانات الزيارة تلقائياً
 */

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  Star,
  AlertTriangle,
  CheckCircle2,
  Phone,
  MessageCircle,
  MapPin,
  Calendar,
  Clock,
  Send,
  Camera,
  X,
  ShieldCheck,
  Fuel,
  ThumbsUp,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { GasStation } from '@/types/station';
import { navigationGeofenceService } from '@/services/navigationGeofenceService';
import { useLanguage } from '@/i18n/LanguageContext';

interface StationArrivalModalProps {
  open: boolean;
  onClose: () => void;
  station: GasStation | null;
  isVerifiedArrival?: boolean;
  distanceMeters?: number | null;
  initialMode?: 'rating' | 'issue_report';
}

const ISSUE_CATEGORIES = [
  { id: 'fuel_shortage', labelAr: 'نفاذ نوع وقود (91 / 95 / ديزل)', labelEn: 'Fuel Shortage' },
  { id: 'pump_fault', labelAr: 'عطل في مضخة التعبئة أو العداد', labelEn: 'Pump Malfunction' },
  { id: 'payment_issue', labelAr: 'تعطل الدفع الإلكتروني (مدى / شبكة)', labelEn: 'Payment Machine Issue' },
  { id: 'cleanliness', labelAr: 'ملاحظة على النظافة أو المرافق', labelEn: 'Cleanliness Issue' },
  { id: 'pricing_bill', labelAr: 'اختلاف في السعر أو الفاتورة', labelEn: 'Pricing / Invoice Dispute' },
  { id: 'congestion', labelAr: 'ازدحام شديد وسوء تنظيم المسارات', labelEn: 'Severe Congestion' },
  { id: 'other', labelAr: 'ملاحظة أو مشكلة أخرى', labelEn: 'Other Problem' },
];

const RATING_TAGS = [
  'نظافة المحطة',
  'سرعة التعبئة',
  'توفر جميع أنواع الوقود',
  'سلوك العاملين ممتاز',
  'المصلى ودورات المياه نظيفة',
  'توفر الدفع الإلكتروني',
];

export const StationArrivalModal: React.FC<StationArrivalModalProps> = ({
  open,
  onClose,
  station,
  isVerifiedArrival = true,
  distanceMeters = null,
  initialMode = 'rating',
}) => {
  const { language } = useLanguage();
  const { toast } = useToast();
  const isAr = language === 'ar';

  const [mode, setMode] = useState<'rating' | 'issue_report'>(initialMode);
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([ISSUE_CATEGORIES[0].labelAr]);
  const [details, setDetails] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [ticketResult, setTicketResult] = useState<{ ticketNumber: string } | null>(null);
  const [showNoticeDetails, setShowNoticeDetails] = useState(false);

  // استرجاع بيانات العميل المحفوظة عند الفتح
  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setTicketResult(null);
      const saved = navigationGeofenceService.getCustomerContact();
      if (saved.name) setCustomerName(saved.name);
      if (saved.phone) setCustomerPhone(saved.phone);
    }
  }, [open, initialMode]);

  if (!station) return null;

  const dateText = new Date().toLocaleDateString(isAr ? 'ar-SA' : 'en-US');
  const timeText = new Date().toLocaleTimeString(isAr ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  const coordsText = `${station.latitude.toFixed(5)}, ${station.longitude.toFixed(5)}`;

  // نص المعاينة التلقائي المعتمد
  const prefilledNotice =
    mode === 'rating'
      ? `«أفيدكم بأنني زرت محطة [${station.name}] بتاريخ [${dateText}] في تمام الساعة [${timeText}]، والموقع الجغرافي للمحطة هو [${coordsText}]. وأرغب في تقييم المحطة.»`
      : `«أفيدكم بأنني زرت محطة [${station.name}] بتاريخ [${dateText}] في تمام الساعة [${timeText}]، والموقع الجغرافي للمحطة هو [${coordsText}]. وأرغب في الإبلاغ عن مشكلة: [${selectedCategories.join('، ')}].»`;

  const toggleCategory = (catLabel: string) => {
    setSelectedCategories((prev) => {
      if (prev.includes(catLabel)) {
        const filtered = prev.filter((c) => c !== catLabel);
        return filtered.length > 0 ? filtered : [catLabel];
      } else {
        return [...prev, catLabel];
      }
    });
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 4 * 1024 * 1024) {
        toast({
          title: isAr ? 'حجم الصورة كبير' : 'Photo too large',
          description: isAr ? 'يرجى اختيار صورة بحجم أقل من 4 ميجابايت' : 'Maximum file size is 4MB',
          variant: 'destructive',
        });
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setPhotoPreview(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!customerPhone.trim()) {
      toast({
        title: isAr ? 'رقم الجوال مطلوب' : 'Phone number required',
        description: isAr ? 'يرجى إدخال رقم الجوال لمتابعة البلاغ وتوثيقه' : 'Please provide a contact phone number',
        variant: 'destructive',
      });
      return;
    }

    // فحص منع التكرار
    if (navigationGeofenceService.hasRecentSubmission(String(station.id), 20)) {
      toast({
        title: isAr ? 'تنبيه: تم إرسال تقييم أو بلاغ مؤخراً' : 'Duplicate Submission',
        description: isAr
          ? 'تم تسجيل زيارة أو بلاغ لنفس المحطة خلال الـ 20 دقيقة الماضية.'
          : 'A report has already been logged recently for this station.',
      });
    }

    setLoading(true);

    const fullDetails = [
      selectedTags.length > 0 ? `النقاط الإيجابية / المحددة: ${selectedTags.join(', ')}` : '',
      details.trim() ? `التفاصيل الإضافية: ${details.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const res = await navigationGeofenceService.submitEvaluationOrIssue({
      station,
      customerName: customerName.trim() || (isAr ? 'عميل محطات نور' : 'Client'),
      customerPhone: customerPhone.trim(),
      type: mode,
      rating: mode === 'rating' ? rating : undefined,
      category: mode === 'issue_report' ? selectedCategories.join('، ') : undefined,
      details: fullDetails || (isAr ? 'تمت الزيارة والتقييم بنجاح' : 'Visit completed'),
      isVerifiedGeofence: isVerifiedArrival,
      distanceMeters,
      photoUrl: photoPreview,
    });

    setLoading(false);

    if (res.success) {
      setTicketResult({ ticketNumber: res.ticketNumber });
      toast({
        title: isAr ? 'تم استلام وتوثيق طلبك بنجاح' : 'Submission Received',
        description: `${isAr ? 'رقم المرجع' : 'Reference'}: ${res.ticketNumber}`,
      });
    } else {
      toast({
        title: isAr ? 'حدث خطأ في الإرسال' : 'Error submitting',
        description: res.error,
        variant: 'destructive',
      });
    }
  };

  // رابط واتساب الدعم الفني المباشر
  const supportWhatsAppUrl = `https://wa.me/966500702080?text=${encodeURIComponent(
    `السلام عليكم، أتواصل مع خدمة العملاء بخصوص محطة [${station.name}] (${station.city || ''}).\n${mode === 'issue_report' ? `المشكلات المحددة: ${selectedCategories.join('، ')}\n` : ''}${details ? `الملاحظة: ${details}\n` : ''}${customerPhone ? `رقم الجوال: ${customerPhone}` : ''}`
  )}`;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent
        className="w-[92%] sm:w-[90%] md:w-[92%] max-w-md md:max-w-5xl lg:max-w-[1160px] max-h-[85dvh] sm:max-h-[85vh] md:max-h-[92vh] md:min-h-[680px] p-0 !gap-0 flex flex-col rounded-2xl border border-slate-200/80 shadow-2xl overflow-hidden fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[99999] [&>button:last-child]:hidden"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {/* Header Hero (Pinned Top) */}
        <div className="shrink-0 bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900 text-white px-4 pt-3 pb-2 sm:px-5 sm:pt-3.5 sm:pb-2.5 md:px-8 md:py-5 relative overflow-hidden z-10">
          <div className="absolute top-0 right-0 w-48 h-48 bg-noor-purple/20 rounded-full blur-2xl pointer-events-none"></div>

          <div className="relative z-10 space-y-1">
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border backdrop-blur-md ${
                  isVerifiedArrival
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                    : 'bg-amber-500/20 text-amber-300 border-amber-400/30'
                }`}
              >
                <ShieldCheck className="h-3 w-3" />
                {isVerifiedArrival
                  ? isAr
                    ? 'وصول موثق جغرافياً (GPS Geofence)'
                    : 'GPS Verified Arrival'
                  : isAr
                  ? 'تسجيل موقع يدوي'
                  : 'Manual Check-in'}
              </span>

              <button
                onClick={onClose}
                className="p-1.5 -mr-1 rounded-full text-slate-300 hover:text-white hover:bg-white/15 transition-colors"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <DialogTitle className="text-lg sm:text-xl font-black text-white flex items-center gap-2 pt-0.5">
              <Fuel className="h-5 w-5 text-noor-orange shrink-0" />
              <span className="truncate">{station.name}</span>
            </DialogTitle>

            {/* Quick Metadata Bar */}
            <div className="flex flex-wrap items-center gap-2.5 text-[10px] text-slate-300 font-mono">
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3 text-purple-400" />
                {coordsText}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3 text-purple-400" />
                {dateText}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3 text-purple-400" />
                {timeText}
              </span>
            </div>
          </div>
        </div>

        {/* Content Body (Scrollable inside, pinned between header and bottom) */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-2.5 pb-4 sm:px-5 sm:pt-3 sm:pb-5 md:px-8 md:py-8 space-y-3.5 bg-white">
          {ticketResult ? (
            /* Success confirmation card */
            <div className="text-center py-6 space-y-3">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div>
                <h4 className="text-lg font-black text-slate-900">
                  {isAr ? 'تم توثيق الزيارة وحفظ البلاغ بنجاح!' : 'Report Logged Successfully!'}
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  {isAr
                    ? 'نشكرك على مساهمتك في رفع كفاءة وجودة خدمات محطات الوقود بالمملكة.'
                    : 'Thank you for helping us maintain top-tier service quality.'}
                </p>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 inline-block text-center font-mono">
                <p className="text-[10px] text-slate-400 font-bold uppercase">{isAr ? 'رقم التذكرة المرجعي' : 'Ticket ID'}</p>
                <p className="text-lg font-black text-noor-purple mt-0.5">{ticketResult.ticketNumber}</p>
              </div>

              <div className="pt-2 flex justify-center gap-2">
                <Button onClick={onClose} className="bg-slate-900 hover:bg-slate-800 text-white font-bold h-9 px-5 rounded-xl text-xs">
                  {isAr ? 'إغلاق' : 'Close'}
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5 md:space-y-0 md:grid md:grid-cols-2 md:gap-7 md:items-stretch">
              <div className="space-y-3.5 md:space-y-5">
              {/* Mode Switcher Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setMode('rating')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    mode === 'rating'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${mode === 'rating' ? 'text-amber-500 fill-amber-500' : ''}`} />
                  <span>{isAr ? 'تقييم المحطة' : 'Rate Station'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('issue_report')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    mode === 'issue_report'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>{isAr ? 'الإبلاغ عن مشكلة' : 'Report Issue'}</span>
                </button>
              </div>

              {/* Prefilled Statement Note (Collapsible to save screen space) */}
              <div className="p-2.5 bg-purple-50/70 rounded-xl border border-purple-100 text-xs text-purple-900 leading-relaxed font-medium">
                <div
                  className="flex items-center justify-between cursor-pointer select-none"
                  onClick={() => setShowNoticeDetails(prev => !prev)}
                >
                  <span className="font-bold text-noor-purple flex items-center gap-1.5 text-xs">
                    <Sparkles className="h-3.5 w-3.5 text-noor-orange" />
                    <span>{isAr ? 'نص البلاغ التوثيقي المعتمد' : 'Official Verified Notice'}</span>
                  </span>
                  <span className="text-[11px] text-purple-700 underline font-semibold">
                    {showNoticeDetails ? (isAr ? 'إخفاء' : 'Hide') : (isAr ? 'معاينة النص' : 'Preview')}
                  </span>
                </div>
                {showNoticeDetails && (
                  <motion.p
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mt-2 text-[11px] text-slate-700 italic border-t border-purple-200/60 pt-2 leading-relaxed"
                  >
                    {prefilledNotice}
                  </motion.p>
                )}
              </div>

              {/* Rating Mode Options */}
              {mode === 'rating' && (
                <div className="space-y-3">
                  {/* Star Rating */}
                  <div className="text-center py-2.5 px-3 bg-amber-50/40 rounded-xl border border-amber-100">
                    <Label className="text-xs font-bold text-slate-700 block mb-1.5">
                      {isAr ? 'ما مدى رضاك عن زيارتك للمحطة؟' : 'How was your experience?'}
                    </Label>
                    <div className="flex items-center justify-center gap-2">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const isFilled = star <= (hoverRating || rating);
                        return (
                          <button
                            key={star}
                            type="button"
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(null)}
                            onClick={() => setRating(star)}
                            className="p-1 transition-transform hover:scale-125 focus:outline-none"
                          >
                            <Star
                              className={`h-6 w-6 transition-colors ${
                                isFilled ? 'text-amber-500 fill-amber-500' : 'text-slate-300'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-[11px] font-bold text-amber-700 mt-1 inline-block">
                      {rating === 5 && (isAr ? 'ممتاز جداً 🌟' : 'Excellent')}
                      {rating === 4 && (isAr ? 'جيد جداً 👍' : 'Very Good')}
                      {rating === 3 && (isAr ? 'متوسط ⚖️' : 'Average')}
                      {rating === 2 && (isAr ? 'يحتاج تحسين ⚠️' : 'Poor')}
                      {rating === 1 && (isAr ? 'تجربة سيئة ❌' : 'Very Poor')}
                    </span>
                  </div>

                  {/* Positive Criteria Chips */}
                  <div>
                    <Label className="text-[11px] font-bold text-slate-500 block mb-1.5">
                      {isAr ? 'أبرز مميزات الزيارة (اختياري):' : 'Highlights (Optional):'}
                    </Label>
                    <div className="flex flex-wrap gap-1.5">
                      {RATING_TAGS.map((tag) => {
                        const active = selectedTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTag(tag)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold border transition-all ${
                              active
                                ? 'bg-gradient-to-r from-noor-purple to-noor-orange text-white border-transparent'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Issue Report Mode Options */}
              {mode === 'issue_report' && (
                <div className="space-y-3">
                  <div>
                    <Label className="text-xs font-bold text-slate-700 block mb-1.5">
                      {isAr ? 'حدد نوع المشكلة التي واجهتها (يمكن اختيار أكثر من خيار):' : 'Select Problem Category (Multiple choices allowed):'}
                    </Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {ISSUE_CATEGORIES.map((cat) => {
                        const isSelected = selectedCategories.includes(cat.labelAr);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => toggleCategory(cat.labelAr)}
                            className={`p-1.5 sm:p-2 rounded-lg border text-[10px] sm:text-[11px] font-bold text-right transition-all flex items-center justify-between gap-1 leading-tight min-h-[38px] ${
                              isSelected
                                ? 'bg-rose-50 border-rose-300 text-rose-800 shadow-2xs ring-1 ring-rose-200'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="truncate">{isAr ? cat.labelAr : cat.labelEn}</span>
                            {isSelected ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-rose-600 shrink-0 mr-1" />
                            ) : (
                              <div className="h-3 w-3 rounded-full border border-slate-300 shrink-0 mr-1" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Photo Attachment (Optional) */}
                  <div>
                    <Label className="text-[11px] font-bold text-slate-500 block mb-1">
                      {isAr ? 'إرفاق صورة للمشكلة (اختياري):' : 'Attach Photo (Optional):'}
                    </Label>
                    <div className="flex items-center gap-2.5">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold text-slate-700 border border-slate-200">
                        <Camera className="h-3.5 w-3.5 text-slate-500" />
                        <span>{isAr ? 'التقاط أو رفع صورة' : 'Choose Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={handlePhotoUpload}
                          className="hidden"
                        />
                      </label>

                      {photoPreview && (
                        <div className="relative">
                          <img
                            src={photoPreview}
                            alt="Preview"
                            className="w-8 h-8 object-cover rounded-lg border border-slate-300"
                          />
                          <button
                            type="button"
                            onClick={() => setPhotoPreview(null)}
                            className="absolute -top-1 -right-1 bg-rose-600 text-white rounded-full p-0.5"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
              </div>

              <div className="space-y-3.5 md:space-y-5 md:bg-slate-50/70 md:p-6 md:rounded-2xl md:border md:border-slate-200/80 md:flex md:flex-col md:justify-between">
              {/* Extra Details Textarea */}
              <div className="space-y-1.5">
                <Label htmlFor="details" className="text-[11px] md:text-xs font-bold text-slate-700">
                  {mode === 'rating'
                    ? isAr ? 'ملاحظات إضافية على الزيارة (اختياري):' : 'Additional Notes:'
                    : isAr ? 'شرح تفاصيل المشكلة بدقة:' : 'Detailed Description:'}
                </Label>
                <Textarea
                  id="details"
                  rows={2}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder={
                    mode === 'rating'
                      ? isAr
                        ? 'اكتب أي اقتراح أو تجربة إضافية تود مشاركتها...'
                        : 'Share your feedback...'
                      : isAr
                      ? 'يرجى توضيح رقم المضخة أو الملاحظة بالتفصيل لمساعدتنا في معالجتها فوراً...'
                      : 'Describe the issue in detail...'
                  }
                  className="rounded-xl border-slate-200 text-xs md:text-sm min-h-[50px] md:min-h-[165px] resize-none"
                />
              </div>

              {/* Customer Contact Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
                <div className="space-y-1">
                  <Label htmlFor="custName" className="text-[11px] font-bold text-slate-600">
                    {isAr ? 'اسمك الكريم:' : 'Your Name:'}
                  </Label>
                  <Input
                    id="custName"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={isAr ? 'الاسم' : 'Name'}
                    className="h-8.5 rounded-lg border-slate-200 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="custPhone" className="text-[11px] font-bold text-slate-600">
                    {isAr ? 'رقم الجوال للمتابعة:' : 'Mobile Phone:'} *
                  </Label>
                  <Input
                    id="custPhone"
                    type="tel"
                    dir="ltr"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="05XXXXXXXX"
                    className="h-8.5 rounded-lg border-slate-200 text-xs font-mono"
                    required
                  />
                </div>
              </div>

              {/* Direct Customer Support Actions (When in Issue Report mode) */}
              {mode === 'issue_report' && (
                <div className="p-2.5 bg-gradient-to-r from-amber-50/70 via-orange-50/40 to-purple-50/60 rounded-xl border border-amber-200/80 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-black text-slate-800 flex items-center gap-1.5">
                      <Phone className="h-3 w-3 text-noor-purple" />
                      <span>{isAr ? 'خيارات التواصل المباشر مع خدمة العملاء:' : 'Direct Customer Support Options:'}</span>
                    </p>
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-100/80 px-1.5 py-0.5 rounded">24/7</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href="tel:8003033313"
                      className="flex items-center justify-center gap-1.5 py-1.5 px-2 bg-white hover:bg-emerald-50 text-slate-900 text-xs font-black rounded-lg border border-slate-300 shadow-2xs transition-all hover:scale-[1.02]"
                      dir="ltr"
                      title="اتصال هاتفي مجاني"
                    >
                      <Phone className="h-3.5 w-3.5 text-emerald-600" />
                      <span>8003033313</span>
                    </a>

                    <a
                      href={supportWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1.5 py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-lg shadow-2xs transition-all hover:scale-[1.02]"
                      title="إرسال عبر واتساب"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>[إرسال عبر واتساب]</span>
                    </a>
                  </div>
                </div>
              )}

              {/* Submit Buttons */}
              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  disabled={loading}
                  className="w-1/3 h-9.5 md:h-11 rounded-xl font-bold text-xs md:text-sm"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </Button>

                <Button
                  type="submit"
                  disabled={loading}
                  className={`w-2/3 h-9.5 md:h-11 rounded-xl font-bold text-xs md:text-sm text-white shadow-md transition-all ${
                    mode === 'issue_report'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-gradient-to-r from-noor-purple to-noor-orange hover:opacity-95'
                  }`}
                >
                  <Send className="h-3.5 w-3.5 ml-1 mr-1" />
                  {loading
                    ? isAr ? 'جاري الإرسال...' : 'Submitting...'
                    : mode === 'issue_report'
                    ? isAr ? 'إرسال البلاغ وتوثيقه' : 'Submit Issue'
                    : isAr ? 'إرسال التقييم الموثق' : 'Submit Rating'}
                </Button>
              </div>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default StationArrivalModal;
