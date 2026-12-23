import React, { useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { SaudiCity } from "@/types/station";
import { Upload, FileText, Download, AlertCircle, CheckCircle, AlertTriangle } from "lucide-react";
import { motion } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import RegionImportService, { ImportResult, RegionImportData } from "@/services/regionImportService";
import FilePreview from "./FilePreview";
import SecureFileUpload from "@/components/security/SecureFileUpload";

interface ImportRegionsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onRegionsImported: (regions: SaudiCity[]) => void;
}

// تم نقل ImportResult إلى RegionImportService

const ImportRegionsDialog = ({
  isOpen,
  onClose,
  onRegionsImported,
}: ImportRegionsDialogProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<RegionImportData[]>([]);
  const [isPreviewValid, setIsPreviewValid] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // دالة لتنزيل نموذج CSV
  const downloadCSVTemplate = () => {
    const csvContent = RegionImportService.generateCSVTemplate();
    RegionImportService.downloadFile(csvContent, 'نموذج_المناطق.csv', 'text/csv');
  };

  // دالة لتنزيل نموذج Excel
  const downloadExcelTemplate = () => {
    const excelContent = RegionImportService.generateExcelTemplate();
    RegionImportService.downloadFile(excelContent, 'نموذج_المناطق.xls', 'application/vnd.ms-excel');
  };

  // دالة لمعالجة اختيار الملف
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const allowedTypes = [
        'text/csv',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      ];
      
      if (!allowedTypes.includes(file.type) && 
          !file.name.endsWith('.csv') && 
          !file.name.endsWith('.xls') && 
          !file.name.endsWith('.xlsx')) {
        toast({
          title: "نوع ملف غير مدعوم",
          description: "يرجى اختيار ملف CSV أو Excel (.xls, .xlsx)",
          variant: "destructive",
        });
        return;
      }

      setSelectedFile(file);
      setImportResult(null);
      setPreviewData([]);
      setIsPreviewValid(false);
    }
  };

  // تم نقل دوال التحليل إلى RegionImportService

  // دالة لاستيراد المناطق
  const handleImport = async () => {
    if (!selectedFile) {
      toast({
        title: "لم يتم اختيار ملف",
        description: "يرجى اختيار ملف للاستيراد",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    setImportProgress(0);
    setImportResult(null);

    try {
      // استخدام البيانات المعاينة إذا كانت متاحة، وإلا قراءة الملف
      let regionData = previewData;

      if (regionData.length === 0) {
        regionData = await RegionImportService.readFile(selectedFile);
      }

      if (regionData.length === 0) {
        throw new Error('لم يتم العثور على بيانات صالحة في الملف');
      }

      // استيراد المناطق
      const result = await RegionImportService.importRegions(
        regionData,
        (progress) => setImportProgress(progress),
        allowDuplicates
      );

      setImportResult(result);

      if (result.success > 0) {
        // إرسال المناطق المستوردة للمكون الأب
        onRegionsImported(result.importedRegions);

        toast({
          title: "تم الاستيراد بنجاح",
          description: `تم استيراد ${result.success} منطقة بنجاح`,
        });
      }

      if (result.failed > 0) {
        toast({
          title: "تحذير",
          description: `فشل في استيراد ${result.failed} منطقة`,
          variant: "destructive",
        });
      }

    } catch (error) {
      console.error('خطأ في الاستيراد:', error);
      toast({
        title: "خطأ في الاستيراد",
        description: error instanceof Error ? error.message : "حدث خطأ أثناء استيراد الملف",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // دالة لمعالجة معاينة الملف
  const handlePreviewReady = (isValid: boolean, data: RegionImportData[]) => {
    setIsPreviewValid(isValid);
    setPreviewData(data);
  };

  // دالة لإعادة تعيين النافذة
  const handleClose = () => {
    setSelectedFile(null);
    setImportProgress(0);
    setImportResult(null);
    setPreviewData([]);
    setIsPreviewValid(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="rtl max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-noor-purple text-xl flex items-center gap-2">
            <Upload className="h-5 w-5" />
            استيراد المناطق
          </DialogTitle>
          <DialogDescription>
            استيراد مناطق متعددة من ملف CSV أو Excel
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="upload" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="upload">رفع الملف</TabsTrigger>
            <TabsTrigger value="templates">تنزيل النماذج</TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="space-y-4">
            {/* منطقة رفع الملف الآمنة */}
            <SecureFileUpload
              label="اختر ملف CSV أو Excel"
              acceptedTypes={['.csv', '.xls', '.xlsx']}
              maxSize={5 * 1024 * 1024} // 5MB
              onFileSelect={(file, isValid) => {
                if (isValid) {
                  setSelectedFile(file);
                  setImportResult(null);
                  setPreviewData([]);
                  setIsPreviewValid(false);
                } else {
                  setSelectedFile(null);
                  setIsPreviewValid(false);
                }
              }}
              onFileValidated={(file, validationResult) => {
                console.log('File validation result:', validationResult);
              }}
              showSecurityReport={true}
              showPreview={false}
              className="mb-4"
            />

            {/* معاينة الملف */}
            {selectedFile && (
              <FilePreview
                file={selectedFile}
                onPreviewReady={handlePreviewReady}
              />
            )}

            {/* خيارات الاستيراد */}
            {selectedFile && isPreviewValid && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium text-blue-900">خيارات الاستيراد</Label>
                </div>

                <div className="flex items-center space-x-2 space-x-reverse">
                  <input
                    type="checkbox"
                    id="allowDuplicates"
                    checked={allowDuplicates}
                    onChange={(e) => setAllowDuplicates(e.target.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <Label htmlFor="allowDuplicates" className="text-sm text-blue-800 cursor-pointer">
                    السماح بإضافة المناطق المكررة
                  </Label>
                </div>

                <div className="text-xs text-blue-700 bg-blue-100 rounded p-2">
                  {allowDuplicates ? (
                    <div className="space-y-1">
                      <div className="font-medium">✅ سيتم إضافة جميع المناطق (حتى المكررة)</div>
                      <div>يمكنك حذف المناطق المكررة لاحقاً من لوحة الإدارة</div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="font-medium">🛡️ سيتم رفض المناطق المكررة</div>
                      <div>فقط المناطق الجديدة سيتم إضافتها</div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* شريط التقدم */}
            {isLoading && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>جاري الاستيراد...</span>
                  <span>{Math.round(importProgress)}%</span>
                </div>
                <Progress value={importProgress} className="w-full" />
              </div>
            )}

            {/* نتائج الاستيراد */}
            {importResult && (
              <div className="space-y-3">
                <Alert className={importResult.failed > 0 ? "border-yellow-200 bg-yellow-50" : "border-green-200 bg-green-50"}>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <span>تم استيراد {importResult.success} منطقة بنجاح</span>
                      </div>
                      {importResult.failed > 0 && (
                        <div className="flex items-center gap-2">
                          <AlertCircle className="h-4 w-4 text-yellow-600" />
                          <span>فشل في استيراد {importResult.failed} منطقة</span>
                        </div>
                      )}
                      {importResult.duplicates > 0 && (
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 text-orange-600" />
                          <span>تم العثور على {importResult.duplicates} منطقة مكررة</span>
                        </div>
                      )}
                      {importResult.skipped > 0 && (
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 text-yellow-600" />
                          <span>تم تخطي {importResult.skipped} منطقة مكررة</span>
                        </div>
                      )}
                    </div>
                  </AlertDescription>
                </Alert>

                {/* عرض المناطق المكررة */}
                {importResult.duplicateDetails && importResult.duplicateDetails.length > 0 && (
                  <Alert className="border-red-200 bg-red-50">
                    <AlertTriangle className="h-4 w-4 text-red-600" />
                    <AlertDescription>
                      <div className="space-y-3">
                        <div className="font-medium text-red-700">المناطق المكررة:</div>
                        {importResult.duplicateDetails.map((duplicate, index) => (
                          <div key={index} className={`border-l-4 pl-3 space-y-1 ${
                            duplicate.imported
                              ? 'border-green-300 bg-green-50'
                              : 'border-yellow-300 bg-yellow-50'
                          }`}>
                            <div className="flex items-center gap-2">
                              <div className={`font-medium ${
                                duplicate.imported ? 'text-green-700' : 'text-yellow-700'
                              }`}>
                                {duplicate.region.nameAr} ({duplicate.region.nameEn})
                              </div>
                              <span className={`text-xs px-2 py-1 rounded ${
                                duplicate.imported
                                  ? 'bg-green-200 text-green-800'
                                  : 'bg-yellow-200 text-yellow-800'
                              }`}>
                                {duplicate.imported ? 'تم إضافته' : 'تم تخطيه'}
                              </span>
                            </div>
                            <div className={`text-sm ${
                              duplicate.imported ? 'text-green-600' : 'text-yellow-600'
                            }`}>
                              {duplicate.reason}
                            </div>
                            {duplicate.suggestions && duplicate.suggestions.length > 0 && (
                              <div className={`text-sm ${
                                duplicate.imported ? 'text-green-600' : 'text-yellow-600'
                              }`}>
                                <span className="font-medium">اقتراحات: </span>
                                {duplicate.suggestions.join(' • ')}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </AlertDescription>
                  </Alert>
                )}

                {/* عرض التحذيرات */}
                {importResult.warnings && importResult.warnings.length > 0 && (
                  <Alert className="border-yellow-200 bg-yellow-50">
                    <AlertTriangle className="h-4 w-4 text-yellow-600" />
                    <AlertDescription>
                      <div className="space-y-1">
                        <div className="font-medium text-yellow-700">تحذيرات:</div>
                        <ul className="text-sm text-yellow-700 list-disc list-inside space-y-1">
                          {importResult.warnings.map((warning, index) => (
                            <li key={index}>{warning}</li>
                          ))}
                        </ul>
                      </div>
                    </AlertDescription>
                  </Alert>
                )}

                {importResult.errors.length > 0 && (
                  <div className="max-h-32 overflow-y-auto">
                    <Label className="text-sm font-medium text-red-600">الأخطاء:</Label>
                    <ul className="text-sm text-red-600 list-disc list-inside space-y-1 mt-1">
                      {importResult.errors.map((error, index) => (
                        <li key={index}>{error}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="templates" className="space-y-4">
            <div className="space-y-4">
              <div className="text-sm text-gray-600">
                قم بتنزيل النموذج المناسب لتنسيق البيانات بشكل صحيح:
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Button
                    variant="outline"
                    onClick={downloadCSVTemplate}
                    className="w-full h-20 flex flex-col items-center gap-2"
                  >
                    <FileText className="h-6 w-6" />
                    <span>نموذج CSV</span>
                  </Button>
                </motion.div>

                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Button
                    variant="outline"
                    onClick={downloadExcelTemplate}
                    className="w-full h-20 flex flex-col items-center gap-2"
                  >
                    <Download className="h-6 w-6" />
                    <span>نموذج Excel</span>
                  </Button>
                </motion.div>
              </div>

              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <strong>تنسيق البيانات المطلوب:</strong>
                  <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
                    <li>العمود الأول: الاسم بالعربية</li>
                    <li>العمود الثاني: الاسم بالإنجليزية</li>
                    <li>العمود الثالث: خط العرض (رقم عشري)</li>
                    <li>العمود الرابع: خط الطول (رقم عشري)</li>
                  </ul>
                </AlertDescription>
              </Alert>
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter className="flex gap-2">
          <Button variant="outline" onClick={handleClose}>
            إلغاء
          </Button>
          <Button
            onClick={handleImport}
            disabled={!selectedFile || isLoading || !isPreviewValid}
            className="bg-noor-purple hover:bg-noor-purple/90"
          >
            {isLoading ? "جاري الاستيراد..." : "استيراد"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ImportRegionsDialog;
