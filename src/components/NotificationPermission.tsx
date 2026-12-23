import React, { useState, useEffect } from 'react';
import { requestNotificationPermission, initForegroundMessagingListener } from '@/lib/firebase';
import { getActiveTokenCount } from '@/services/notificationService';

const NotificationPermission: React.FC = () => {
    const [permissionStatus, setPermissionStatus] = useState<NotificationPermission | null>(null);
    const [isRequesting, setIsRequesting] = useState(false);
    const [tokenCount, setTokenCount] = useState<number>(0);
    const [error, setError] = useState<string | null>(null);
    const [isSafariOrIOS, setIsSafariOrIOS] = useState(false);

    useEffect(() => {
        // Check current permission status
        if (typeof window !== 'undefined' && 'Notification' in window) {
            setPermissionStatus(Notification.permission);
        }

        // Detect Safari / iOS to show a clear message in the UI
        if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
            const ua = navigator.userAgent || '';
            const iOS = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
            const safari = /^((?!chrome|android).)*safari/i.test(ua);
            setIsSafariOrIOS(iOS || safari);
        }

        // Initialize foreground messaging listener
        const unsubscribe = initForegroundMessagingListener((payload) => {
            console.log('📩 Foreground message received in component:', payload);
            // You can add toast notification here later
        });

        // Load token count
        loadTokenCount();

        return () => {
            if (unsubscribe) unsubscribe();
        };
    }, []);

    const loadTokenCount = async () => {
        try {
            const count = await getActiveTokenCount();
            setTokenCount(count);
        } catch (err) {
            console.error('Error loading token count:', err);
        }
    };

    const handleRequestPermission = async () => {
        setIsRequesting(true);
        setError(null);

        try {
            const token = await requestNotificationPermission();

            if (token) {
                console.log('✅ Token generated and saved:', token);
                setPermissionStatus('granted');
                // Reload token count
                await loadTokenCount();
            } else {
                setPermissionStatus('denied');
                setError('فشل في توليد التوكن. تحقق من إعدادات Firebase والمتصفح.');
            }
        } catch (err: any) {
            console.error('❌ Error requesting permission:', err);
            setError(`خطأ في طلب الإذن: ${err.message}`);
            setPermissionStatus('denied');
        } finally {
            setIsRequesting(false);
        }
    };

    const getStatusText = () => {
        switch (permissionStatus) {
            case 'granted':
                return 'مسموح بالإشعارات ✅';
            case 'denied':
                return 'مرفوض الإشعارات ❌';
            case 'default':
                return 'لم يتم الطلب بعد ❓';
            default:
                return 'غير مدعوم في هذا المتصفح 🚫';
        }
    };

    const getStatusColor = () => {
        switch (permissionStatus) {
            case 'granted':
                return 'text-green-600';
            case 'denied':
                return 'text-red-600';
            case 'default':
                return 'text-yellow-600';
            default:
                return 'text-gray-500';
        }
    };

    return (
        <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold mb-4 text-right">إدارة الإشعارات</h3>

            <div className="space-y-4">
                {/* Current Status */}
                <div className="flex justify-between items-center">
                    <span className={`font-medium ${getStatusColor()}`}>
                        {getStatusText()}
                    </span>
                    <span className="text-sm text-gray-600">حالة الإذن:</span>
                </div>

                {/* Token Count */}
                <div className="flex justify-between items-center">
                    <span className="font-medium text-blue-600">
                        {tokenCount}
                    </span>
                    <span className="text-sm text-gray-600">عدد التوكنات المحفوظة:</span>
                </div>

                {/* Error Message */}
                {error && (
                    <div className="bg-red-50 border border-red-200 rounded p-3">
                        <p className="text-red-700 text-sm text-right">{error}</p>
                    </div>
                )}

                {/* Safari / iOS info */}
                {isSafariOrIOS && (
                    <div className="bg-yellow-50 border border-yellow-200 rounded p-3 text-sm text-right text-yellow-800">
                        <p>على أجهزة iPhone و iPad سيتم تفعيل إذن الإشعارات من المتصفح نفسه، لكن إشعارات الخلفية الكاملة (Firebase) غير مدعومة حالياً.</p>
                        <p className="mt-1">سيتم استخدام الإشعارات المحلية أثناء فتح الموقع، ويمكنك لاحقاً إضافة التطبيق إلى الشاشة الرئيسية للحصول على دعم أوسع من Safari.</p>
                    </div>
                )}

                {/* Request Button */}
                {permissionStatus !== 'granted' && 'Notification' in window && (
                    <button
                        onClick={handleRequestPermission}
                        disabled={isRequesting}
                        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium py-2 px-4 rounded transition-colors"
                    >
                        {isRequesting ? 'جاري الطلب...' : 'طلب إذن الإشعارات'}
                    </button>
                )}

                {/* Instructions */}
                <div className="text-sm text-gray-600 text-right space-y-1">
                    <p>• اضغط على "سماح" عند ظهور نافذة المتصفح</p>
                    <p>• سيتم حفظ التوكن تلقائياً في قاعدة البيانات</p>
                    <p>• يمكنك تلقي الإشعارات حتى لو لم تسجل دخول</p>
                </div>
            </div>
        </div>
    );
};

export default NotificationPermission;
