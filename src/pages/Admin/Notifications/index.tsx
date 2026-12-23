import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import AuthGuard from '@/components/admin/AuthGuard';
import DashboardHeader from '@/components/admin/DashboardHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import {
    Bell,
    Send,
    Image as ImageIcon,
    Link as LinkIcon,
    Users,
    History,
    Loader2,
    CheckCircle,
    XCircle
} from 'lucide-react';
import {
    sendNotificationToAll,
    getNotificationHistory,
    getActiveTokenCount,
    NotificationLog
} from '@/services/notificationService';

const NotificationsManagement = () => {
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [imageUrl, setImageUrl] = useState('');
    const [linkUrl, setLinkUrl] = useState('');
    const [sending, setSending] = useState(false);
    const [history, setHistory] = useState<NotificationLog[]>([]);
    const [tokenCount, setTokenCount] = useState(0);
    const { toast } = useToast();

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const [historyData, count] = await Promise.all([
            getNotificationHistory(),
            getActiveTokenCount()
        ]);
        setHistory(historyData);
        setTokenCount(count);
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
        window.location.href = '/admin/login';
    };

    const handleSendNotification = async () => {
        if (!title.trim() || !body.trim()) {
            toast({
                title: 'خطأ',
                description: 'يرجى إدخال العنوان والنص',
                variant: 'destructive',
            });
            return;
        }

        try {
            setSending(true);
            const result = await sendNotificationToAll({
                title,
                body,
                imageUrl: imageUrl || undefined,
                linkUrl: linkUrl || undefined,
            });

            // Debug: Log the full response
            console.log('🔔 Notification Result:', result);
            console.log('📊 Sent Count:', result.sentCount);
            console.log('❌ Failed Count:', result.failedCount);
            console.log('📈 Total Tokens:', result.totalTokens);

            toast({
                title: 'تم الإرسال بنجاح',
                description: `تم إرسال الإشعار إلى ${result.sentCount} مستخدم`,
            });

            // Reset form
            setTitle('');
            setBody('');
            setImageUrl('');
            setLinkUrl('');

            // Reload history
            loadData();
        } catch (error: any) {
            toast({
                title: 'خطأ في الإرسال',
                description: error.message || 'حدث خطأ أثناء إرسال الإشعار',
                variant: 'destructive',
            });
        } finally {
            setSending(false);
        }
    };

    return (
        <AuthGuard requireOwner={true}>
            <div className="min-h-screen bg-gradient-to-br from-white via-purple-50 to-orange-50 rtl">
                <div className="w-full max-w-none py-4 px-2 sm:px-4">
                    <motion.div
                        initial={{ y: -20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.5 }}
                    >
                        <DashboardHeader
                            onLogout={handleLogout}
                        />
                    </motion.div>

                    <motion.div
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.7, delay: 0.2 }}
                        className="mt-6 space-y-6"
                    >
                        {/* Stats Card */}
                        <Card className="bg-white border-purple-100">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-4">
                                    <div className="p-4 bg-gradient-to-br from-purple-100 to-orange-100 rounded-xl">
                                        <Users className="text-noor-purple" size={32} />
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500 font-medium">المستخدمين المشتركين</p>
                                        <p className="text-3xl font-bold text-gray-900">{tokenCount}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Compose Notification */}
                            <Card className="bg-white border-purple-100">
                                <CardHeader className="bg-gradient-to-r from-purple-50/50 to-orange-50/50 border-b">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-white rounded-lg shadow-sm">
                                            <Bell className="text-noor-purple" size={24} />
                                        </div>
                                        <div>
                                            <CardTitle className="text-noor-purple">إرسال إشعار جديد</CardTitle>
                                            <CardDescription>سيتم إرسال الإشعار لجميع المستخدمين المشتركين</CardDescription>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6 space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            العنوان <span className="text-red-500">*</span>
                                        </label>
                                        <Input
                                            value={title}
                                            onChange={(e) => setTitle(e.target.value)}
                                            placeholder="مثال: عرض خاص على الوقود"
                                            className="text-right"
                                            maxLength={50}
                                        />
                                        <p className="text-xs text-gray-500 mt-1">{title.length}/50</p>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            النص <span className="text-red-500">*</span>
                                        </label>
                                        <Textarea
                                            value={body}
                                            onChange={(e) => setBody(e.target.value)}
                                            placeholder="مثال: خصم 10% على جميع أنواع الوقود حتى نهاية الأسبوع"
                                            className="text-right min-h-[100px]"
                                            maxLength={200}
                                        />
                                        <p className="text-xs text-gray-500 mt-1">{body.length}/200</p>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                                            <ImageIcon size={16} />
                                            رابط الصورة (اختياري)
                                        </label>
                                        <Input
                                            value={imageUrl}
                                            onChange={(e) => setImageUrl(e.target.value)}
                                            placeholder="https://example.com/image.jpg"
                                            className="text-left"
                                            dir="ltr"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                                            <LinkIcon size={16} />
                                            رابط الصفحة (اختياري)
                                        </label>
                                        <Input
                                            value={linkUrl}
                                            onChange={(e) => setLinkUrl(e.target.value)}
                                            placeholder="/"
                                            className="text-left"
                                            dir="ltr"
                                        />
                                    </div>

                                    {/* Preview */}
                                    {(title || body) && (
                                        <div className="mt-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
                                            <p className="text-xs text-gray-500 mb-2">معاينة الإشعار:</p>
                                            <div className="bg-white p-3 rounded-lg shadow-sm">
                                                <div className="flex items-start gap-3">
                                                    <img
                                                        src="/lovable-uploads/7d04d515-ba22-4ed7-9bba-9b93a0f1eba3.png"
                                                        alt="Icon"
                                                        className="w-10 h-10 rounded"
                                                    />
                                                    <div className="flex-1">
                                                        <p className="font-semibold text-sm text-gray-900">{title || 'العنوان'}</p>
                                                        <p className="text-xs text-gray-600 mt-1">{body || 'النص'}</p>
                                                    </div>
                                                </div>
                                                {imageUrl && (
                                                    <img
                                                        src={imageUrl}
                                                        alt="Preview"
                                                        className="mt-3 rounded-lg w-full max-h-40 object-cover"
                                                        onError={(e) => {
                                                            e.currentTarget.style.display = 'none';
                                                        }}
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    <Button
                                        onClick={handleSendNotification}
                                        disabled={sending || !title.trim() || !body.trim()}
                                        className="w-full bg-gradient-to-r from-noor-purple to-noor-orange hover:opacity-90"
                                    >
                                        {sending ? (
                                            <>
                                                <Loader2 className="ml-2 animate-spin" size={18} />
                                                جاري الإرسال...
                                            </>
                                        ) : (
                                            <>
                                                <Send className="ml-2" size={18} />
                                                إرسال الإشعار
                                            </>
                                        )}
                                    </Button>
                                </CardContent>
                            </Card>

                            {/* History */}
                            <Card className="bg-white border-purple-100">
                                <CardHeader className="bg-gradient-to-r from-purple-50/50 to-orange-50/50 border-b">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-white rounded-lg shadow-sm">
                                            <History className="text-noor-purple" size={24} />
                                        </div>
                                        <div>
                                            <CardTitle className="text-noor-purple">سجل الإشعارات</CardTitle>
                                            <CardDescription>آخر 50 إشعار تم إرسالها</CardDescription>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="max-h-[600px] overflow-y-auto">
                                        {history.length === 0 ? (
                                            <div className="p-12 text-center text-gray-500">
                                                <Bell size={48} className="mx-auto mb-4 opacity-30" />
                                                <p>لم يتم إرسال أي إشعارات بعد</p>
                                            </div>
                                        ) : (
                                            <div className="divide-y">
                                                {history.map((notification) => (
                                                    <div key={notification.id} className="p-4 hover:bg-gray-50 transition-colors">
                                                        <div className="flex items-start justify-between gap-3">
                                                            <div className="flex-1">
                                                                <h4 className="font-semibold text-gray-900 mb-1">
                                                                    {notification.title}
                                                                </h4>
                                                                <p className="text-sm text-gray-600 mb-2">
                                                                    {notification.body}
                                                                </p>
                                                                <div className="flex items-center gap-4 text-xs text-gray-500">
                                                                    <span className="flex items-center gap-1">
                                                                        <CheckCircle size={14} className="text-green-500" />
                                                                        {notification.sent_count} مستخدم
                                                                    </span>
                                                                    <span>
                                                                        {new Date(notification.created_at).toLocaleDateString('ar-EG', {
                                                                            year: 'numeric',
                                                                            month: 'short',
                                                                            day: 'numeric',
                                                                            hour: '2-digit',
                                                                            minute: '2-digit'
                                                                        })}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </motion.div>
                </div>
            </div>
        </AuthGuard>
    );
};

export default NotificationsManagement;
