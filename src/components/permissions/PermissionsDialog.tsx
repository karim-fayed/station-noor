import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { Bell, MapPin } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { requestNotificationPermission } from '@/lib/firebase';
import { saveFCMToken } from '@/services/notificationService';

interface PermissionsDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onPermissionsGranted?: () => void;
}

const PermissionsDialog: React.FC<PermissionsDialogProps> = ({
  onPermissionsGranted
}) => {
  const [open, setOpen] = useState(false);
  const [isRequestingPermissions, setIsRequestingPermissions] = useState(false);
  const { toast } = useToast();

  // التحقق من حالة الأذونات عند تحميل المكون
  useEffect(() => {
    // عرض الـ dialog بعد 5 ثوانٍ من تحميل الصفحة
    const timer = setTimeout(() => {
      // التحقق مما إذا كان المستخدم قد تجاهل طلب الأذونات من قبل
      const hasIgnoredPermissions = localStorage.getItem('permissions_dialog_ignored');
      // التحقق مما إذا كان المستخدم قد منح الأذونات من قبل
      const hasGrantedPermissions = localStorage.getItem('permissions_granted');

      // إذا لم يكن المستخدم قد تجاهل الطلب أو منح الأذونات، اعرض مربع الحوار
      if (!hasIgnoredPermissions && !hasGrantedPermissions) {
        setOpen(true);
      }
    }, 5000);

    return () => clearTimeout(timer);
  }, []);

  // طلب جميع الأذونات دفعة واحدة
  const requestAllPermissions = async () => {
    setIsRequestingPermissions(true);

    try {
      let notificationGranted = false;
      let locationGranted = false;

      // طلب إذن الإشعارات عبر Firebase
      if ('Notification' in window) {
        try {
          const token = await requestNotificationPermission();
          if (token) {
            await saveFCMToken(token);
            notificationGranted = true;
            console.log('تم منح إذن الإشعارات وحفظ Token');
          }
        } catch (error) {
          console.warn('فشل في الحصول على إذن الإشعارات:', error);
        }
      }

      // طلب إذن تحديد الموقع
      if (navigator.geolocation) {
        try {
          await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(
              () => {
                locationGranted = true;
                console.log('تم منح إذن تحديد الموقع');
                resolve(true);
              },
              (error) => {
                console.warn('فشل في الحصول على إذن تحديد الموقع:', error.message);
                reject(error);
              }
            );
          });
        } catch (error) {
          // تجاهل الخطأ - المستخدم رفض الموقع
        }
      }

      // التحقق من حالة إذن الموقع إذا لم يتم منحه
      if (!locationGranted && navigator.permissions) {
        try {
          const permissionStatus = await navigator.permissions.query({ name: 'geolocation' });
          if (permissionStatus.state === 'denied') {
            toast({
              title: 'الأذونات مطلوبة',
              description: 'يرجى تفعيل الصلاحيات من إعدادات المتصفح لتتمكن من رؤية أقرب المحطات واستقبال التنبيهات',
              variant: 'destructive',
            });
            setIsRequestingPermissions(false);
            return;
          }
        } catch (error) {
          console.warn('فشل في التحقق من حالة إذن الموقع:', error);
        }
      }

      // تخزين أن المستخدم قد منح الأذونات
      localStorage.setItem('permissions_granted', 'true');

      // إظهار رسالة نجاح
      const message = notificationGranted && locationGranted
        ? 'تم تفعيل جميع الأذونات بنجاح'
        : notificationGranted
          ? 'تم تفعيل الإشعارات بنجاح'
          : locationGranted
            ? 'تم تفعيل تحديد الموقع بنجاح'
            : 'يمكنك تفعيل الأذونات لاحقاً من إعدادات المتصفح';

      toast({
        title: 'شكراً لك!',
        description: message,
        variant: 'default',
      });

      // إغلاق مربع الحوار
      setOpen(false);

      // استدعاء دالة رد الاتصال إذا تم توفيرها
      if (onPermissionsGranted) {
        onPermissionsGranted();
      }
    } catch (error) {
      console.error('Error requesting permissions:', error);
      toast({
        title: 'خطأ',
        description: 'حدث خطأ أثناء طلب الأذونات',
        variant: 'destructive',
      });
    } finally {
      setIsRequestingPermissions(false);
    }
  };

  // تجاهل طلب الأذونات
  const ignorePermissions = () => {
    // تخزين تفضيل المستخدم في التخزين المحلي لعدم إظهار الطلب مرة أخرى
    localStorage.setItem('permissions_dialog_ignored', 'true');
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="text-right">السماح بتحديد الموقع</DialogTitle>
          <DialogDescription className="text-right text-sm">
            نحتاج إلى موافقتك لتقديم أفضل تجربة لك. الأذونات التالية ستساعدنا على:
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 my-4">
          <div className="flex items-start gap-3 p-3 bg-purple-50 rounded-lg border border-purple-100">
            <div className="p-2 bg-white rounded-full">
              <MapPin className="h-5 w-5 text-purple-600" />
            </div>
            <div className="flex-1 text-right">
              <h3 className="text-sm font-semibold text-gray-900">العثور على أقرب محطة</h3>
              <p className="text-xs text-gray-600 mt-1">
                سنستخدم موقعك الحالي لعرض المحطات القريبة منك
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 bg-orange-50 rounded-lg border border-orange-100">
            <div className="p-2 bg-white rounded-full">
              <Bell className="h-5 w-5 text-orange-600" />
            </div>
            <div className="flex-1 text-right">
              <h3 className="text-sm font-semibold text-gray-900">توصيات محسّنة</h3>
              <p className="text-xs text-gray-600 mt-1">
                احصل على إشعارات بالعروض الخاصة والتحديثات الجديدة
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 bg-green-50 rounded-lg border border-green-100">
            <div className="p-2 bg-white rounded-full">
              <MapPin className="h-5 w-5 text-green-600" />
            </div>
            <div className="flex-1 text-right">
              <h3 className="text-sm font-semibold text-gray-900">خصوصية مضمونة</h3>
              <p className="text-xs text-gray-600 mt-1">
                موقعك آمن ولن نشاركه مع أي طرف ثالث
              </p>
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2">
          <Button
            variant="ghost"
            onClick={ignorePermissions}
            className="w-full sm:w-auto"
            disabled={isRequestingPermissions}
          >
            ليس الآن
          </Button>

          <Button
            onClick={requestAllPermissions}
            className="w-full sm:w-auto bg-gradient-to-r from-noor-purple to-noor-orange hover:opacity-90"
            disabled={isRequestingPermissions}
          >
            {isRequestingPermissions ? 'جاري التفعيل...' : 'السماح بالموقع'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PermissionsDialog;
