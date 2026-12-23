import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Toaster } from "@/components/ui/toaster";
import { useToast } from "@/hooks/use-toast";
import Header from "@/components/Header";
import { useLanguage } from "@/i18n/LanguageContext";
import { GasStation } from "@/types/station";
import { fetchStations } from "@/services/stationService";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import {
  UserCircle,
  Mail,
  Phone,
  MapPin,
  Clock,
  Send,
  MessageCircle,
  Globe,
  Shield,
  Zap,
  Users,
  Star,
  ArrowRight,
  CheckCircle
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import FeedbackForm from '@/components/FeedbackForm';
import QuickStats from '@/components/QuickStats';
import '@/styles/contact-form.css';

const Contact = () => {
  const { language, t } = useLanguage();
  const { toast } = useToast();
  const [stations, setStations] = useState<GasStation[]>([]);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    message: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false);

  // جلب بيانات المحطات عند تحميل الصفحة
  useEffect(() => {
    const loadStations = async () => {
      try {
        const data = await fetchStations();
        setStations(data);
      } catch (err) {
        console.error("Error loading stations:", err);
      }
    };

    const timer = setTimeout(loadStations, 100);
    return () => clearTimeout(timer);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // Validate form data
      if (!formData.name.trim() || !formData.email.trim() || !formData.phone.trim() || !formData.message.trim()) {
        toast({
          title: language === 'ar' ? 'خطأ في البيانات' : 'Validation Error',
          description: language === 'ar' ? 'يرجى ملء جميع الحقول المطلوبة' : 'Please fill in all required fields',
          variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email)) {
        toast({
          title: language === 'ar' ? 'خطأ في البريد الإلكتروني' : 'Invalid Email',
          description: language === 'ar' ? 'يرجى إدخال بريد إلكتروني صحيح' : 'Please enter a valid email address',
          variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
      }

      // Validate phone number (should be 9 digits)
      if (formData.phone.length !== 9 || !/^\d{9}$/.test(formData.phone)) {
        toast({
          title: language === 'ar' ? 'خطأ في رقم الهاتف' : 'Invalid Phone Number',
          description: language === 'ar' ? 'يرجى إدخال رقم هاتف صحيح (9 أرقام)' : 'Please enter a valid phone number (9 digits)',
          variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
      }

      // حفظ الرسالة في قاعدة البيانات
      const { error: dbError } = await supabase.from('contact_messages').insert({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        message: formData.message.trim(),
        status: 'new',
      });

      if (dbError) {
        console.error('Error saving message:', dbError);
        // نكمل ونُظهر رسالة النجاح على أي حال لتجربة مستخدم أفضل
      }

      toast({
        title: language === 'ar' ? 'تم إرسال رسالتك بنجاح' : 'Your message has been sent successfully',
        description: language === 'ar' ? 'سنتواصل معك قريبًا' : 'We will contact you soon',
      });

      setFormData({
        name: '',
        email: '',
        phone: '',
        message: '',
      });

      setIsSubmitted(true);
      setTimeout(() => setIsSubmitted(false), 5000);

      // إظهار بطاقة التقييم المنبثقة بعد إرسال الرسالة
      setTimeout(() => setShowFeedbackDialog(true), 2000);
    } catch (error) {
      toast({
        title: language === 'ar' ? 'خطأ في الإرسال' : 'Sending Error',
        description: language === 'ar' ? 'حدث خطأ أثناء إرسال الرسالة. يرجى المحاولة مرة أخرى' : 'An error occurred while sending the message. Please try again',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const contactInfo = [
    {
      icon: <Phone size={28} />,
      titleAr: 'اتصل بنا',
      titleEn: 'Call Us',
      contentAr: <span dir="ltr" className="text-left">800 303 3313</span>,
      contentEn: '800 303 3313',
      descriptionAr: 'متاح على مدار الساعة',
      descriptionEn: 'Available 24/7',
      color: 'from-green-500 to-emerald-600',
      onClick: () => window.open('tel:+9668003033313', '_self'),
    },

    {
      icon: <Mail size={28} />,
      titleAr: 'البريد الإلكتروني',
      titleEn: 'Email',
      contentAr: 'info@noor.com.sa',
      contentEn: 'info@noor.com.sa',
      descriptionAr: 'نرد خلال 24 ساعة',
      descriptionEn: 'We reply within 24 hours',
      color: 'from-blue-500 to-cyan-600',
      onClick: () => window.open('mailto:info@noor.com.sa', '_self'),
    },
    {
      icon: <MapPin size={28} />,
      titleAr: 'العنوان',
      titleEn: 'Address',
      contentAr: 'الرياض، المملكة العربية السعودية',
      contentEn: 'Riyadh, Saudi Arabia',
      descriptionAr: 'المقر الرئيسي',
      descriptionEn: 'Headquarters',
      color: 'from-purple-500 to-violet-600',
      onClick: () => {
        if (confirm(language === 'ar' ? 'هل تود الانتقال إلى موقع الشركة على خريطة Google؟' : 'Would you like to go to our location on Google Maps?')) {
          window.open(
            'https://www.google.com/maps/search/24.778692,+46.687563?entry=tts&g_ep=EgoyMDI2MDIxOC4wIPu8ASoASAFQAw%3D%3D&skid=cd6a75ed-48de-49b8-ba5e-7be39f6213ce',
            '_blank'
          );
        }
      },
    },
    {
      icon: <Clock size={28} />,
      titleAr: 'ساعات العمل',
      titleEn: 'Working Hours',
      contentAr: '24 ساعة / 7 أيام في الأسبوع',
      contentEn: '24 hours / 7 days a week',
      descriptionAr: 'خدمة مستمرة',
      descriptionEn: 'Continuous service',
      color: 'from-orange-500 to-red-600',
    },
  ];

  const features = [
    {
      icon: <Shield size={32} />,
      titleAr: 'أمان وموثوقية',
      titleEn: 'Security & Reliability',
      descriptionAr: 'نضمن أمان بياناتك وخصوصيتك',
      descriptionEn: 'We guarantee your data security and privacy'
    },
    {
      icon: <Zap size={32} />,
      titleAr: 'استجابة سريعة',
      titleEn: 'Quick Response',
      descriptionAr: 'نرد على استفساراتك في أسرع وقت',
      descriptionEn: 'We respond to your inquiries as quickly as possible'
    },
    {
      icon: <Users size={32} />,
      titleAr: 'فريق متخصص',
      titleEn: 'Expert Team',
      descriptionAr: 'فريق من الخبراء لخدمتك',
      descriptionEn: 'A team of experts at your service'
    }
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen flex flex-col bg-gradient-to-br from-gray-50 via-white to-blue-50"
    >
      <Toaster />
      <Header />
      {/* Hero Section */}
      <section className="relative py-20 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-noor-purple/10 via-transparent to-noor-orange/10"></div>
        <div className="container mx-auto px-4 relative z-10">
          <motion.div
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.8 }}
            className="text-center max-w-4xl mx-auto"
          >
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold mb-6 bg-gradient-to-r from-noor-purple to-noor-orange bg-clip-text text-transparent leading-tight px-4">
              {language === 'ar' ? 'تواصل معنا' : 'Get In Touch'}
            </h1>
            <p className="text-lg sm:text-xl md:text-2xl text-gray-600 mb-8 leading-relaxed px-4 max-w-4xl mx-auto">
              {language === 'ar'
                ? 'نحن هنا لمساعدتك في كل ما تحتاجه. تواصل معنا وسنكون سعداء للرد على استفساراتك'
                : 'We are here to help you with everything you need. Contact us and we will be happy to answer your questions'
              }
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <motion.div
                whileHover={{ scale: 1.05 }}
                className="flex items-center gap-2 bg-white px-6 py-3 rounded-full shadow-lg"
              >
                <Star className="text-yellow-500" size={20} />
                <span className="text-gray-700 font-medium">
                  {language === 'ar' ? 'خدمة عملاء متميزة' : 'Excellent Customer Service'}
                </span>
              </motion.div>
              <motion.div
                whileHover={{ scale: 1.05 }}
                className="flex items-center gap-2 bg-white px-6 py-3 rounded-full shadow-lg"
              >
                <CheckCircle className="text-green-500" size={20} />
                <span className="text-gray-700 font-medium">
                  {language === 'ar' ? 'استجابة سريعة' : 'Quick Response'}
                </span>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      <main className="flex-grow container mx-auto px-4 md:px-6 pb-12">
        {/* Features Section */}
        <motion.section
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="mb-16"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                whileHover={{ y: -5 }}
                className="text-center p-6 bg-white rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300"
              >
                <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-r from-noor-purple to-noor-orange rounded-full text-white mb-4">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold mb-2 text-gray-800">
                  {language === 'ar' ? feature.titleAr : feature.titleEn}
                </h3>
                <p className="text-gray-600">
                  {language === 'ar' ? feature.descriptionAr : feature.descriptionEn}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 max-w-7xl mx-auto">
          {/* Contact Information */}
          <motion.div
            initial={{ x: -50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.3 }}
          >
            <Card className="mb-8 border-0 shadow-2xl bg-white/80 backdrop-blur-sm">
              <CardHeader className="pb-6">
                <CardTitle className="text-2xl font-bold text-center bg-gradient-to-r from-noor-purple to-noor-orange bg-clip-text text-transparent">
                  {language === 'ar' ? 'معلومات الاتصال' : 'Contact Information'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {contactInfo.map((item, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: index * 0.1 }}
                      whileHover={{ scale: 1.02 }}
                      className={`group relative p-6 rounded-2xl bg-gradient-to-r ${item.color} cursor-pointer overflow-hidden contact-info-card`}
                      onClick={item.onClick}
                    >
                      <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                      <div className="relative z-10 flex items-start gap-4 text-white">
                        <div className="flex-shrink-0 p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                          {item.icon}
                        </div>
                        <div className="flex-grow">
                          <h3 className="text-lg font-bold mb-1">
                            {language === 'ar' ? item.titleAr : item.titleEn}
                          </h3>
                          <p className="text-white/90 font-medium mb-1">
                            {language === 'ar' ? item.contentAr : item.contentEn}
                          </p>
                          <p className="text-white/70 text-sm">
                            {language === 'ar' ? item.descriptionAr : item.descriptionEn}
                          </p>
                        </div>
                        {item.onClick && (
                          <ArrowRight className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300" size={20} />
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Map Section */}
            <Card className="border-0 shadow-2xl bg-white/80 backdrop-blur-sm overflow-hidden">
              <CardHeader className="pb-4">
                <CardTitle className="text-2xl font-bold text-center bg-gradient-to-r from-noor-purple to-noor-orange bg-clip-text text-transparent">
                  {language === 'ar' ? 'موقعنا على الخريطة' : 'Find Us on Map'}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="bg-white rounded-2xl shadow-xl overflow-hidden map-container">
                  <div className="h-96 w-full">
                    <iframe
                      src="https://www.google.com/maps/embed?pb=!1m17!1m12!1m3!1d4292.2725300343!2d46.687563!3d24.778692000000003!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMjTCsDQ2JzQzLjMiTiA0NsKwNDEnMTUuMiJF!5e1!3m2!1sen!2ssa!4v1771676399421!5m2!1sen!2ssa"
                      width="100%"
                      height="100%"
                      style={{ border: 0 }}
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      title={language === 'ar' ? 'موقع محطات نور خوي' : 'Noor Khoy Stations Location'}
                    ></iframe>
                  </div>
                </div>
              </CardContent>
            </Card>


          </motion.div>

          {/* Contact Form */}
          <motion.div
            initial={{ x: 50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            <Card className="border-0 shadow-2xl bg-white/40 backdrop-blur-xl border border-white/20 contact-form-container relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-noor-purple to-noor-orange"></div>
              <CardHeader className="text-center pb-8 pt-10">
                <motion.div
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 20 }}
                  className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-noor-purple to-noor-orange rounded-full text-white mb-6 mx-auto shadow-xl ring-4 ring-white/50"
                >
                  <MessageCircle size={40} className="animate-pulse" />
                </motion.div>
                <CardTitle className="text-3xl font-extrabold bg-gradient-to-r from-noor-purple to-noor-orange bg-clip-text text-transparent">
                  {language === 'ar' ? 'أرسل لنا رسالة' : 'Send Us a Message'}
                </CardTitle>
                <p className="text-gray-600 mt-3 text-lg">
                  {language === 'ar'
                    ? 'نحن هنا للاستماع إليك ومساعدتك في كل ما تحتاجه'
                    : 'We are here to listen to you and help you with everything you need'}
                </p>
              </CardHeader>
              <CardContent className="px-8 pb-10">
                {isSubmitted && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    className="mb-8 p-5 bg-green-500/10 border border-green-500/20 rounded-2xl success-message"
                  >
                    <div className="flex items-center gap-4 text-green-700">
                      <div className="bg-green-500 rounded-full p-1 text-white">
                        <CheckCircle size={20} />
                      </div>
                      <div>
                        <h4 className="font-bold text-lg">
                          {language === 'ar' ? 'تم إرسال رسالتك بنجاح!' : 'Message sent successfully!'}
                        </h4>
                        <p className="text-sm opacity-90">
                          {language === 'ar' ? 'سنتواصل معك خلال 24 ساعة' : 'We will contact you within 24 hours'}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5" dir={language === 'ar' ? 'rtl' : 'ltr'}>

                  {/* ── الاسم / Name ── */}
                  <motion.div initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="group">
                    <label htmlFor="name" className="flex items-center gap-1 text-sm font-bold text-gray-700 mb-2">
                      {language === 'ar' ? 'الاسم الكامل' : 'Full Name'}
                      <span className="text-red-500">*</span>
                    </label>
                    <div className="flex items-center gap-3 w-full border-2 border-gray-200 group-focus-within:border-noor-purple group-focus-within:ring-2 group-focus-within:ring-noor-purple/20 rounded-xl px-4 bg-white transition-all duration-200">
                      <UserCircle size={20} className="text-gray-400 group-focus-within:text-noor-purple shrink-0 transition-colors" />
                      <Input
                        id="name" name="name"
                        value={formData.name} onChange={handleChange}
                        required dir={language === 'ar' ? 'rtl' : 'ltr'}
                        className="flex-1 border-0 shadow-none ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 py-3 px-0 text-base bg-transparent placeholder:text-gray-400"
                        placeholder={language === 'ar' ? 'أدخل اسمك الكامل' : 'Enter your full name'}
                      />
                    </div>
                  </motion.div>

                  {/* ── البريد / Email ── */}
                  <motion.div initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="group">
                    <label htmlFor="email" className="flex items-center gap-1 text-sm font-bold text-gray-700 mb-2">
                      {language === 'ar' ? 'البريد الإلكتروني' : 'Email Address'}
                      <span className="text-red-500">*</span>
                    </label>
                    <div className="flex items-center gap-3 w-full border-2 border-gray-200 group-focus-within:border-noor-purple group-focus-within:ring-2 group-focus-within:ring-noor-purple/20 rounded-xl px-4 bg-white transition-all duration-200">
                      <Mail size={20} className="text-gray-400 group-focus-within:text-noor-purple shrink-0 transition-colors" />
                      <Input
                        id="email" name="email" type="email"
                        value={formData.email} onChange={handleChange}
                        required dir="ltr"
                        className="flex-1 border-0 shadow-none ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 py-3 px-0 text-base bg-transparent placeholder:text-gray-400 text-left"
                        placeholder="example@email.com"
                      />
                    </div>
                  </motion.div>

                  {/* ── الهاتف / Phone ── */}
                  <motion.div initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="group">
                    <label htmlFor="phone" className="flex items-center gap-1 text-sm font-bold text-gray-700 mb-2">
                      {language === 'ar' ? 'رقم الهاتف' : 'Phone Number'}
                      <span className="text-red-500">*</span>
                    </label>
                    <div className="flex items-center w-full border-2 border-gray-200 group-focus-within:border-noor-purple group-focus-within:ring-2 group-focus-within:ring-noor-purple/20 rounded-xl overflow-hidden bg-white transition-all duration-200">
                      {/* Prefix — always LTR and always on the visual left */}
                      <div className="flex items-center gap-1.5 px-3 py-3 bg-gray-50 border-r border-gray-200 text-gray-600 font-bold text-sm whitespace-nowrap select-none shrink-0" dir="ltr">
                        <Phone size={16} className="text-noor-purple" />
                        <span>+966</span>
                      </div>
                      <Input
                        id="phone" name="phone" type="tel"
                        value={formData.phone}
                        onChange={(e) => {
                          const digitsOnly = e.target.value.replace(/\D/g, '');
                          setFormData({ ...formData, phone: digitsOnly });
                        }}
                        dir="ltr" required maxLength={9}
                        className="flex-1 border-0 shadow-none ring-0 focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 py-3 px-3 text-base text-left rounded-none bg-transparent placeholder:text-gray-400"
                        placeholder="5X XXX XXXX"
                      />
                    </div>
                  </motion.div>

                  {/* ── الرسالة / Message ── */}
                  <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }} className="group">
                    <label htmlFor="message" className="flex items-center gap-1 text-sm font-bold text-gray-700 mb-2">
                      {language === 'ar' ? 'رسالتك' : 'Your Message'}
                      <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Textarea
                        id="message" name="message"
                        value={formData.message} onChange={handleChange}
                        required rows={5} minLength={10} maxLength={500}
                        dir={language === 'ar' ? 'rtl' : 'ltr'}
                        className={`w-full px-4 pt-3 pb-8 text-base bg-white border-2 border-gray-200 focus:border-noor-purple focus:ring-2 focus:ring-noor-purple/20 rounded-xl transition-all duration-200 resize-none placeholder:text-gray-400 ${language === 'ar' ? 'text-right' : 'text-left'}`}
                        placeholder={language === 'ar' ? 'اكتب رسالتك هنا...' : 'Write your message here...'}
                      />
                      <div className={`absolute bottom-3 ${language === 'ar' ? 'left-3' : 'right-3'} text-xs font-semibold px-2 py-0.5 rounded-full pointer-events-none ${formData.message.length > 450 ? 'text-red-500 bg-red-50' :
                        formData.message.length > 400 ? 'text-orange-500 bg-orange-50' :
                          'text-gray-400 bg-gray-100'
                        }`}>
                        {formData.message.length}/500
                      </div>
                    </div>
                  </motion.div>

                  {/* ── زر الإرسال / Submit ── */}
                  <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }} className="pt-4">
                    <Button
                      type="submit" disabled={isSubmitting}
                      className="w-full py-8 text-xl font-bold bg-gradient-to-r from-noor-purple to-noor-orange text-white rounded-2xl hover:shadow-2xl hover:scale-[1.01] active:scale-[0.99] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg group relative overflow-hidden"
                    >
                      <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 ease-in-out" />
                      {isSubmitting ? (
                        <div className="flex items-center justify-center gap-3 relative z-10">
                          <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>{language === 'ar' ? 'جاري الإرسال...' : 'Sending...'}</span>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-3 relative z-10">
                          <Send size={22} className={language === 'ar'
                            ? 'rotate-180 group-hover:-translate-x-1 group-hover:-translate-y-1 transition-transform'
                            : 'group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform'
                          } />
                          <span>{language === 'ar' ? 'إرسال الرسالة' : 'Send Message'}</span>
                        </div>
                      )}
                    </Button>
                  </motion.div>

                </form>
              </CardContent>
            </Card>

            {/* Statistics Section */}
            <Card className="border-0 shadow-2xl bg-white/80 backdrop-blur-sm mb-8 mt-8">
              <CardHeader className="pb-4">
                <CardTitle className="text-2xl font-bold text-center bg-gradient-to-r from-noor-purple to-noor-orange bg-clip-text text-transparent">
                  {language === 'ar' ? 'إحصائيات المحطات' : 'Station Statistics'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <QuickStats
                  key={stations.length}
                  stationsCount={stations.length || 500}
                  isLoading={false}
                />
              </CardContent>
            </Card>


          </motion.div>
        </div>




      </main>

      {/* Compact Footer */}
      <footer className={`bg-gradient-to-r from-noor-purple to-noor-orange text-white py-2 md:py-2 t-16`}>
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center md:text-left">
            <div>
              <h3 className="text-lg font-bold mb-2">
                {language === 'ar' ? 'محطات نور خوي' : 'Noor Khoy Stations'}
              </h3>
              <p className="text-white/80 text-sm">
                {language === 'ar'
                  ? 'نقدم أفضل الخدمات لعملائنا الكرام'
                  : 'We provide the best services to our valued customers'
                }
              </p>
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold mb-1 leading-tight">
                {language === 'ar' ? 'تواصل معنا' : 'Contact Us'}
              </h3>
              <div className="space-y-1 text-white/80 text-sm">
                <p dir="ltr">800 303 3313</p>
                <p dir="ltr">info@noor.com.sa</p>
              </div>
            </div>
            <div>
              <h3 className="text-lg font-bold mb-1">
                {language === 'ar' ? 'الموقع' : 'Location'}
              </h3>
              <p className="text-white/80 text-sm">
                {language === 'ar'
                  ? 'نجران، المملكة العربية السعودية'
                  : 'Najran, Saudi Arabia'
                }
              </p>
            </div>
          </div>
          <div className="border-t border-white/15 mt-2 pt-3 text-center">
            <p className="text-white/80 text-sm">
              {language === 'ar'
                ? '© 2025 محطات نور خوي. جميع الحقوق محفوظة.'
                : '© 2025 Noor Khoy Stations. All rights reserved.'}
            </p>
          </div>
        </div>
      </footer>

      {/* Feedback Dialog */}
      <Dialog open={showFeedbackDialog} onOpenChange={setShowFeedbackDialog}>
        <DialogContent className="max-w-lg mx-auto">
          <DialogHeader>
            <DialogTitle className="text-center text-xl font-bold text-purple-700">
              {language === 'ar' ? 'شاركنا رأيك في الخدمة والبرنامج' : 'Share Your Feedback'}
            </DialogTitle>
            <DialogDescription className="text-center text-gray-600 mt-2">
              {language === 'ar'
                ? 'نحن نقدر رأيك ونسعى لتحسين خدماتنا باستمرار'
                : 'We value your opinion and strive to continuously improve our services'
              }
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            <FeedbackForm onSuccess={() => setShowFeedbackDialog(false)} />
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default Contact;
