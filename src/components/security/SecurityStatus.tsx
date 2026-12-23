import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Shield, 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle, 
  Eye, 
  EyeOff,
  Download,
  RefreshCw
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { useSecurity } from './SecurityProvider';
import { cn } from '@/lib/utils';

interface SecurityStatusProps {
  className?: string;
  showDetails?: boolean;
  compact?: boolean;
}

const SecurityStatus: React.FC<SecurityStatusProps> = ({
  className,
  showDetails = false,
  compact = false
}) => {
  const [isExpanded, setIsExpanded] = useState(showDetails);
  const { 
    isSecurityEnabled, 
    securityLevel, 
    violationCount, 
    lastViolation,
    getSecurityStatus 
  } = useSecurity();

  const status = getSecurityStatus();

  // تحديد لون الحالة
  const getStatusColor = () => {
    if (!isSecurityEnabled) return 'text-gray-500';
    if (status.violations > 10) return 'text-red-500';
    if (status.violations > 5) return 'text-yellow-500';
    return 'text-green-500';
  };

  // تحديد أيقونة الحالة
  const getStatusIcon = () => {
    if (!isSecurityEnabled) return Shield;
    if (status.violations > 10) return ShieldAlert;
    if (status.violations > 5) return AlertTriangle;
    return ShieldCheck;
  };

  // تحديد نص الحالة
  const getStatusText = () => {
    if (!isSecurityEnabled) return 'الحماية معطلة';
    if (status.violations > 10) return 'تهديد عالي';
    if (status.violations > 5) return 'تحذير أمني';
    return 'آمن';
  };

  // تحديد مستوى الأمان
  const getSecurityLevelBadge = () => {
    const levelColors = {
      low: 'bg-blue-100 text-blue-800',
      medium: 'bg-yellow-100 text-yellow-800',
      high: 'bg-green-100 text-green-800'
    };

    const levelTexts = {
      low: 'منخفض',
      medium: 'متوسط',
      high: 'عالي'
    };

    return (
      <Badge className={levelColors[securityLevel]}>
        {levelTexts[securityLevel]}
      </Badge>
    );
  };

  // تنزيل تقرير الأمان
  const downloadSecurityReport = () => {
    const report = generateSecurityReport();
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `security-report-${new Date().toISOString().split('T')[0]}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // إنشاء تقرير الأمان
  const generateSecurityReport = (): string => {
    const report = [];
    
    report.push('=== تقرير الأمان - Station Noor ===');
    report.push(`التاريخ: ${new Date().toLocaleString('ar-SA')}`);
    report.push(`مستوى الحماية: ${securityLevel}`);
    report.push(`حالة الحماية: ${isSecurityEnabled ? 'مفعلة' : 'معطلة'}`);
    report.push(`عدد المخالفات: ${violationCount}`);
    report.push(`آخر مخالفة: ${lastViolation ? lastViolation.toLocaleString('ar-SA') : 'لا توجد'}`);
    report.push(`حالة الأمان العامة: ${getStatusText()}`);
    
    if (status.recommendations.length > 0) {
      report.push('\n--- التوصيات ---');
      status.recommendations.forEach(rec => report.push(`• ${rec}`));
    }
    
    report.push('\n--- معلومات النظام ---');
    report.push(`المتصفح: ${navigator.userAgent}`);
    report.push(`اللغة: ${navigator.language}`);
    report.push(`المنطقة الزمنية: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`);
    
    report.push('\n=== نهاية التقرير ===');
    
    return report.join('\n');
  };

  const StatusIcon = getStatusIcon();

  if (compact) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <StatusIcon className={cn('h-4 w-4', getStatusColor())} />
        <span className={cn('text-sm font-medium', getStatusColor())}>
          {getStatusText()}
        </span>
        {getSecurityLevelBadge()}
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      {/* الحالة الرئيسية */}
      <Alert className={cn(
        'transition-colors duration-200',
        status.isSecure ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'
      )}>
        <StatusIcon className={cn('h-4 w-4', getStatusColor())} />
        <AlertDescription>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className={cn('font-medium', getStatusColor())}>
                  {getStatusText()}
                </span>
                {getSecurityLevelBadge()}
              </div>
              
              {violationCount > 0 && (
                <div className="text-sm text-gray-600">
                  تم اكتشاف {violationCount} مخالفة أمنية
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsExpanded(!isExpanded)}
                className="h-8 w-8 p-0"
              >
                {isExpanded ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
              
              <Button
                variant="ghost"
                size="sm"
                onClick={downloadSecurityReport}
                className="h-8 w-8 p-0"
              >
                <Download className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </AlertDescription>
      </Alert>

      {/* التفاصيل المتقدمة */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-3"
          >
            {/* إحصائيات مفصلة */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-white border border-gray-200 rounded-md p-3">
                <div className="flex items-center gap-2 mb-1">
                  <Shield className="h-4 w-4 text-blue-500" />
                  <span className="text-sm font-medium">مستوى الحماية</span>
                </div>
                <div className="text-lg font-bold text-blue-600">
                  {securityLevel === 'high' ? 'عالي' : securityLevel === 'medium' ? 'متوسط' : 'منخفض'}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-md p-3">
                <div className="flex items-center gap-2 mb-1">
                  <AlertTriangle className="h-4 w-4 text-yellow-500" />
                  <span className="text-sm font-medium">المخالفات</span>
                </div>
                <div className="text-lg font-bold text-yellow-600">
                  {violationCount}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-md p-3">
                <div className="flex items-center gap-2 mb-1">
                  <RefreshCw className="h-4 w-4 text-green-500" />
                  <span className="text-sm font-medium">آخر فحص</span>
                </div>
                <div className="text-sm text-green-600">
                  {lastViolation ? lastViolation.toLocaleTimeString('ar-SA') : 'لا توجد مخالفات'}
                </div>
              </div>
            </div>

            {/* التوصيات */}
            {status.recommendations.length > 0 && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <div className="space-y-2">
                    <div className="font-medium">التوصيات الأمنية:</div>
                    <ul className="text-sm space-y-1">
                      {status.recommendations.map((recommendation, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <span className="text-yellow-500 mt-0.5">•</span>
                          <span>{recommendation}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {/* معلومات إضافية للمطورين */}
            {process.env.NODE_ENV === 'development' && (
              <details className="bg-gray-50 border border-gray-200 rounded-md p-3">
                <summary className="cursor-pointer font-medium text-gray-700">
                  معلومات المطور
                </summary>
                <div className="mt-2 space-y-1 text-sm text-gray-600">
                  <div>البيئة: {process.env.NODE_ENV}</div>
                  <div>المتصفح: {navigator.userAgent.split(' ')[0]}</div>
                  <div>الشاشة: {window.screen.width}x{window.screen.height}</div>
                  <div>النافذة: {window.innerWidth}x{window.innerHeight}</div>
                </div>
              </details>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SecurityStatus;
