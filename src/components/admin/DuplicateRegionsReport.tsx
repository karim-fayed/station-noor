import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  AlertTriangle, 
  MapPin, 
  Eye, 
  EyeOff, 
  Download,
  Copy,
  CheckCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface DuplicateDetail {
  region: {
    nameAr: string;
    nameEn: string;
    latitude: number;
    longitude: number;
  };
  reason: string;
  suggestions?: string[];
}

interface DuplicateRegionsReportProps {
  duplicates: DuplicateDetail[];
  className?: string;
  showActions?: boolean;
}

const DuplicateRegionsReport: React.FC<DuplicateRegionsReportProps> = ({
  duplicates,
  className,
  showActions = true
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const { toast } = useToast();

  // نسخ اقتراح إلى الحافظة
  const copySuggestion = async (suggestion: string, index: number) => {
    try {
      await navigator.clipboard.writeText(suggestion);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
      
      toast({
        title: "تم النسخ",
        description: `تم نسخ "${suggestion}" إلى الحافظة`,
      });
    } catch (error) {
      toast({
        title: "خطأ في النسخ",
        description: "فشل في نسخ النص إلى الحافظة",
        variant: "destructive",
      });
    }
  };

  // تنزيل تقرير التكرار
  const downloadReport = () => {
    const report = generateDuplicateReport();
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `تقرير_المناطق_المكررة_${new Date().toISOString().split('T')[0]}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // إنشاء تقرير نصي
  const generateDuplicateReport = (): string => {
    const report = [];
    
    report.push('=== تقرير المناطق المكررة ===');
    report.push(`التاريخ: ${new Date().toLocaleString('ar-SA')}`);
    report.push(`عدد المناطق المكررة: ${duplicates.length}`);
    report.push('');
    
    duplicates.forEach((duplicate, index) => {
      report.push(`--- المنطقة ${index + 1} ---`);
      report.push(`الاسم العربي: ${duplicate.region.nameAr}`);
      report.push(`الاسم الإنجليزي: ${duplicate.region.nameEn}`);
      report.push(`خط العرض: ${duplicate.region.latitude}`);
      report.push(`خط الطول: ${duplicate.region.longitude}`);
      report.push(`سبب التكرار: ${duplicate.reason}`);
      
      if (duplicate.suggestions && duplicate.suggestions.length > 0) {
        report.push('الاقتراحات البديلة:');
        duplicate.suggestions.forEach(suggestion => {
          report.push(`  • ${suggestion}`);
        });
      }
      report.push('');
    });
    
    report.push('=== نهاية التقرير ===');
    
    return report.join('\n');
  };

  // تحديد نوع التكرار من الرسالة
  const getDuplicateType = (reason: string): 'name' | 'location' | 'both' => {
    if (reason.includes('الاسم والموقع')) return 'both';
    if (reason.includes('اسم مكرر') || reason.includes('يشبه')) return 'name';
    if (reason.includes('موقع مكرر') || reason.includes('قريب')) return 'location';
    return 'both';
  };

  // تحديد لون الشارة حسب نوع التكرار
  const getBadgeColor = (type: 'name' | 'location' | 'both'): string => {
    switch (type) {
      case 'name': return 'bg-blue-100 text-blue-800';
      case 'location': return 'bg-orange-100 text-orange-800';
      case 'both': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  // تحديد نص الشارة
  const getBadgeText = (type: 'name' | 'location' | 'both'): string => {
    switch (type) {
      case 'name': return 'تكرار في الاسم';
      case 'location': return 'تكرار في الموقع';
      case 'both': return 'تكرار كامل';
      default: return 'تكرار';
    }
  };

  if (duplicates.length === 0) {
    return (
      <Alert className="border-green-200 bg-green-50">
        <CheckCircle className="h-4 w-4 text-green-600" />
        <AlertDescription className="text-green-700">
          ✅ لا توجد مناطق مكررة
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className={cn('space-y-4', className)}>
      {/* العنوان والإحصائيات */}
      <Alert className="border-red-200 bg-red-50">
        <AlertTriangle className="h-4 w-4 text-red-600" />
        <AlertDescription>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <div className="font-medium text-red-700">
                تم العثور على {duplicates.length} منطقة مكررة
              </div>
              <div className="text-sm text-red-600">
                يجب مراجعة هذه المناطق قبل المتابعة
              </div>
            </div>
            
            {showActions && (
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="h-8 text-red-700 hover:bg-red-100"
                >
                  {isExpanded ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  <span className="mr-1">{isExpanded ? 'إخفاء' : 'عرض'} التفاصيل</span>
                </Button>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={downloadReport}
                  className="h-8 text-red-700 hover:bg-red-100"
                >
                  <Download className="h-4 w-4" />
                  <span className="mr-1">تنزيل التقرير</span>
                </Button>
              </div>
            )}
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
            {duplicates.map((duplicate, index) => {
              const duplicateType = getDuplicateType(duplicate.reason);
              
              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="bg-white border border-red-200 rounded-lg p-4 space-y-3"
                >
                  {/* معلومات المنطقة */}
                  <div className="flex items-start justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-red-600" />
                        <span className="font-medium text-gray-900">
                          {duplicate.region.nameAr}
                        </span>
                        <span className="text-gray-600">
                          ({duplicate.region.nameEn})
                        </span>
                      </div>
                      
                      <div className="text-sm text-gray-600">
                        📍 {duplicate.region.latitude.toFixed(4)}, {duplicate.region.longitude.toFixed(4)}
                      </div>
                    </div>
                    
                    <Badge className={getBadgeColor(duplicateType)}>
                      {getBadgeText(duplicateType)}
                    </Badge>
                  </div>

                  {/* سبب التكرار */}
                  <div className="bg-red-50 border border-red-200 rounded-md p-3">
                    <div className="text-sm font-medium text-red-700 mb-1">سبب التكرار:</div>
                    <div className="text-sm text-red-600">{duplicate.reason}</div>
                  </div>

                  {/* الاقتراحات البديلة */}
                  {duplicate.suggestions && duplicate.suggestions.length > 0 && (
                    <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
                      <div className="text-sm font-medium text-blue-700 mb-2">
                        اقتراحات أسماء بديلة:
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {duplicate.suggestions.map((suggestion, suggestionIndex) => (
                          <motion.button
                            key={suggestionIndex}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => copySuggestion(suggestion, suggestionIndex)}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 hover:bg-blue-200 text-blue-700 text-sm rounded-md transition-colors"
                          >
                            {copiedIndex === suggestionIndex ? (
                              <CheckCircle className="h-3 w-3" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {suggestion}
                          </motion.button>
                        ))}
                      </div>
                      <div className="text-xs text-blue-600 mt-2">
                        💡 انقر على أي اقتراح لنسخه إلى الحافظة
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* نصائح للحل */}
      {duplicates.length > 0 && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-2">
              <div className="font-medium">نصائح لحل مشكلة التكرار:</div>
              <ul className="text-sm space-y-1 list-disc list-inside">
                <li>راجع الأسماء والإحداثيات للتأكد من دقتها</li>
                <li>استخدم الاقتراحات البديلة المقترحة</li>
                <li>تأكد من عدم وجود مناطق متشابهة في نفس الموقع</li>
                <li>اتصل بالدعم الفني إذا كنت تعتقد أن هناك خطأ</li>
              </ul>
            </div>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
};

export default DuplicateRegionsReport;
