import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Eye, AlertTriangle, CheckCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import RegionImportService, { RegionImportData } from "@/services/regionImportService";

interface FilePreviewProps {
  file: File | null;
  onPreviewReady: (isValid: boolean, data: RegionImportData[]) => void;
}

const FilePreview: React.FC<FilePreviewProps> = ({ file, onPreviewReady }) => {
  const [previewData, setPreviewData] = useState<RegionImportData[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (file) {
      loadPreview();
    } else {
      resetPreview();
    }
  }, [file]);

  const resetPreview = () => {
    setPreviewData([]);
    setErrors([]);
    setShowPreview(false);
    onPreviewReady(false, []);
  };

  const loadPreview = async () => {
    if (!file) return;

    setIsLoading(true);
    setErrors([]);

    try {
      const data = await RegionImportService.readFile(file);
      
      // التحقق من صحة البيانات
      const validationErrors: string[] = [];
      const validData: RegionImportData[] = [];

      data.forEach((region, index) => {
        const error = RegionImportService.validateRegionData(region, index + 2);
        if (error) {
          validationErrors.push(error);
        } else {
          validData.push(region);
        }
      });

      setPreviewData(data);
      setErrors(validationErrors);
      onPreviewReady(validationErrors.length === 0 && data.length > 0, validData);
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'خطأ في قراءة الملف';
      setErrors([errorMessage]);
      onPreviewReady(false, []);
    } finally {
      setIsLoading(false);
    }
  };

  const togglePreview = () => {
    setShowPreview(!showPreview);
  };

  if (!file) return null;

  const validCount = previewData.length - errors.length;
  const hasErrors = errors.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      {/* ملخص الملف */}
      <div className="bg-gray-50 border border-gray-200 rounded-md p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-gray-600" />
            <span className="font-medium text-gray-700">معاينة الملف</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={togglePreview}
            disabled={isLoading || previewData.length === 0}
          >
            {showPreview ? "إخفاء" : "عرض"} التفاصيل
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 text-gray-600">
            <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-gray-400"></div>
            <span>جاري تحليل الملف...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span>صالحة: <strong>{validCount}</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <span>أخطاء: <strong>{errors.length}</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-blue-600" />
              <span>الإجمالي: <strong>{previewData.length}</strong></span>
            </div>
          </div>
        )}
      </div>

      {/* رسائل الخطأ */}
      {hasErrors && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-1">
              <div className="font-medium">تم العثور على {errors.length} خطأ:</div>
              <ul className="text-sm list-disc list-inside space-y-1 max-h-32 overflow-y-auto">
                {errors.slice(0, 5).map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
                {errors.length > 5 && (
                  <li className="text-gray-600">... و {errors.length - 5} أخطاء أخرى</li>
                )}
              </ul>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* معاينة البيانات */}
      {showPreview && previewData.length > 0 && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="border border-gray-200 rounded-md overflow-hidden"
        >
          <div className="bg-gray-50 px-4 py-2 border-b border-gray-200">
            <h4 className="font-medium text-gray-700">معاينة البيانات (أول 10 صفوف)</h4>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-3 py-2 text-right font-medium text-gray-700">#</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-700">الاسم بالعربية</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-700">الاسم بالإنجليزية</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-700">خط العرض</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-700">خط الطول</th>
                  <th className="px-3 py-2 text-center font-medium text-gray-700">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {previewData.slice(0, 10).map((region, index) => {
                  const lineNumber = index + 2;
                  const hasError = errors.some(error => error.includes(`السطر ${lineNumber}`));
                  
                  return (
                    <tr 
                      key={index} 
                      className={`border-b border-gray-100 ${hasError ? 'bg-red-50' : 'bg-white'}`}
                    >
                      <td className="px-3 py-2 text-gray-600">{lineNumber}</td>
                      <td className="px-3 py-2">{region.nameAr || '-'}</td>
                      <td className="px-3 py-2">{region.nameEn || '-'}</td>
                      <td className="px-3 py-2 font-mono">{region.latitude || '-'}</td>
                      <td className="px-3 py-2 font-mono">{region.longitude || '-'}</td>
                      <td className="px-3 py-2 text-center">
                        {hasError ? (
                          <X className="h-4 w-4 text-red-600 mx-auto" />
                        ) : (
                          <CheckCircle className="h-4 w-4 text-green-600 mx-auto" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          
          {previewData.length > 10 && (
            <div className="bg-gray-50 px-4 py-2 text-center text-sm text-gray-600">
              ... و {previewData.length - 10} صف إضافي
            </div>
          )}
        </motion.div>
      )}

      {/* نصائح للإصلاح */}
      {hasErrors && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-2">
              <div className="font-medium">نصائح لإصلاح الأخطاء:</div>
              <ul className="text-sm list-disc list-inside space-y-1">
                <li>تأكد من ملء جميع الحقول المطلوبة</li>
                <li>استخدم أرقام عشرية صحيحة للإحداثيات</li>
                <li>تأكد من أن الإحداثيات داخل حدود المملكة العربية السعودية</li>
                <li>استخدم النماذج الجاهزة كمرجع للتنسيق الصحيح</li>
              </ul>
            </div>
          </AlertDescription>
        </Alert>
      )}
    </motion.div>
  );
};

export default FilePreview;
