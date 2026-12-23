import React, { useState, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { 
  Upload, 
  FileText, 
  Shield, 
  AlertTriangle, 
  CheckCircle, 
  X,
  Eye,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { 
  validateUploadedFile, 
  quickFileValidation, 
  generateSecurityReport 
} from '@/utils/fileSecurityValidator';

interface SecureFileUploadProps {
  onFileSelect?: (file: File, isValid: boolean) => void;
  onFileValidated?: (file: File, validationResult: any) => void;
  acceptedTypes?: string[];
  maxSize?: number; // بالبايت
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  showSecurityReport?: boolean;
  showPreview?: boolean;
  className?: string;
}

const SecureFileUpload: React.FC<SecureFileUploadProps> = ({
  onFileSelect,
  onFileValidated,
  acceptedTypes = ['.csv', '.xls', '.xlsx'],
  maxSize = 5 * 1024 * 1024, // 5MB
  label = 'اختر ملف',
  placeholder = 'اسحب الملف هنا أو انقر للاختيار',
  disabled = false,
  showSecurityReport = true,
  showPreview = false,
  className
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<any>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // معالجة اختيار الملف
  const handleFileSelect = useCallback(async (file: File) => {
    setSelectedFile(file);
    setValidationResult(null);
    setIsValidating(true);

    try {
      // فحص سريع أولاً
      const quickCheck = quickFileValidation(file);
      
      if (!quickCheck.isValid) {
        const result = {
          isValid: false,
          errors: [quickCheck.error],
          warnings: [],
          sanitizedFileName: file.name,
          detectedType: 'unknown',
          fileSize: file.size
        };
        
        setValidationResult(result);
        setIsValidating(false);
        
        if (onFileSelect) {
          onFileSelect(file, false);
        }
        return;
      }

      // فحص شامل
      const fullValidation = await validateUploadedFile(file);
      setValidationResult(fullValidation);
      
      if (onFileSelect) {
        onFileSelect(file, fullValidation.isValid);
      }
      
      if (onFileValidated) {
        onFileValidated(file, fullValidation);
      }

    } catch (error) {
      const errorResult = {
        isValid: false,
        errors: ['خطأ في فحص الملف'],
        warnings: [],
        sanitizedFileName: file.name,
        detectedType: 'unknown',
        fileSize: file.size
      };
      
      setValidationResult(errorResult);
      
      if (onFileSelect) {
        onFileSelect(file, false);
      }
    } finally {
      setIsValidating(false);
    }
  }, [onFileSelect, onFileValidated]);

  // معالجة تغيير الملف
  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  // معالجة السحب والإفلات
  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(false);
    
    const file = event.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  // إزالة الملف
  const removeFile = () => {
    setSelectedFile(null);
    setValidationResult(null);
    setShowReport(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // تنزيل تقرير الأمان
  const downloadSecurityReport = () => {
    if (!validationResult) return;
    
    const report = generateSecurityReport(validationResult);
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `security-report-${selectedFile?.name || 'file'}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // أيقونة الحالة
  const getStatusIcon = () => {
    if (isValidating) {
      return <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-blue-500" />;
    }
    
    if (!validationResult) {
      return <Upload className="h-5 w-5 text-gray-400" />;
    }
    
    if (validationResult.isValid) {
      return <CheckCircle className="h-5 w-5 text-green-500" />;
    }
    
    return <AlertTriangle className="h-5 w-5 text-red-500" />;
  };

  // لون الحدود حسب الحالة
  const getBorderColor = () => {
    if (isDragOver) return 'border-blue-400 bg-blue-50';
    if (validationResult?.isValid) return 'border-green-400 bg-green-50';
    if (validationResult && !validationResult.isValid) return 'border-red-400 bg-red-50';
    return 'border-gray-300 hover:border-gray-400';
  };

  return (
    <div className={cn('space-y-4', className)}>
      {/* التسمية */}
      {label && (
        <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
          <Shield className="h-4 w-4" />
          {label}
        </Label>
      )}

      {/* منطقة رفع الملف */}
      <div
        className={cn(
          'relative border-2 border-dashed rounded-lg p-6 transition-all duration-200 cursor-pointer',
          getBorderColor(),
          disabled && 'opacity-50 cursor-not-allowed'
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !disabled && fileInputRef.current?.click()}
      >
        <Input
          ref={fileInputRef}
          type="file"
          accept={acceptedTypes.join(',')}
          onChange={handleInputChange}
          disabled={disabled}
          className="hidden"
        />

        <div className="text-center space-y-3">
          <div className="flex justify-center">
            {getStatusIcon()}
          </div>
          
          <div>
            <p className="text-sm font-medium text-gray-700">
              {selectedFile ? selectedFile.name : placeholder}
            </p>
            {!selectedFile && (
              <p className="text-xs text-gray-500 mt-1">
                الأنواع المدعومة: {acceptedTypes.join(', ')} | 
                الحد الأقصى: {(maxSize / 1024 / 1024).toFixed(1)} ميجابايت
              </p>
            )}
          </div>

          {selectedFile && (
            <div className="flex items-center justify-center gap-4 text-xs text-gray-600">
              <span>الحجم: {(selectedFile.size / 1024).toFixed(1)} KB</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  removeFile();
                }}
                className="h-6 w-6 p-0"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* شريط التقدم أثناء الفحص */}
      {isValidating && (
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>جاري فحص الملف...</span>
            <span>🔍</span>
          </div>
          <Progress value={undefined} className="h-2" />
        </div>
      )}

      {/* نتائج الفحص */}
      <AnimatePresence>
        {validationResult && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-3"
          >
            {/* حالة الأمان */}
            <Alert className={validationResult.isValid ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}>
              {validationResult.isValid ? (
                <CheckCircle className="h-4 w-4 text-green-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-red-600" />
              )}
              <AlertDescription>
                <div className="flex justify-between items-center">
                  <span className={validationResult.isValid ? 'text-green-700' : 'text-red-700'}>
                    {validationResult.isValid ? '✅ الملف آمن ومقبول' : '❌ الملف غير آمن أو غير مقبول'}
                  </span>
                  
                  {showSecurityReport && (
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowReport(!showReport)}
                        className="h-6 text-xs"
                      >
                        <Eye className="h-3 w-3 ml-1" />
                        {showReport ? 'إخفاء' : 'عرض'} التقرير
                      </Button>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={downloadSecurityReport}
                        className="h-6 text-xs"
                      >
                        <Download className="h-3 w-3 ml-1" />
                        تنزيل
                      </Button>
                    </div>
                  )}
                </div>
              </AlertDescription>
            </Alert>

            {/* الأخطاء */}
            {validationResult.errors.length > 0 && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <div className="space-y-1">
                    <div className="font-medium">الأخطاء المكتشفة:</div>
                    <ul className="text-sm list-disc list-inside space-y-1">
                      {validationResult.errors.map((error: string, index: number) => (
                        <li key={index}>{error}</li>
                      ))}
                    </ul>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {/* التحذيرات */}
            {validationResult.warnings.length > 0 && (
              <Alert className="border-yellow-200 bg-yellow-50">
                <AlertTriangle className="h-4 w-4 text-yellow-600" />
                <AlertDescription>
                  <div className="space-y-1">
                    <div className="font-medium text-yellow-700">تحذيرات:</div>
                    <ul className="text-sm text-yellow-700 list-disc list-inside space-y-1">
                      {validationResult.warnings.map((warning: string, index: number) => (
                        <li key={index}>{warning}</li>
                      ))}
                    </ul>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {/* تقرير الأمان المفصل */}
            {showReport && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-gray-50 border border-gray-200 rounded-md p-4"
              >
                <h4 className="font-medium text-gray-700 mb-3 flex items-center gap-2">
                  <Shield className="h-4 w-4" />
                  تقرير الأمان المفصل
                </h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">اسم الملف المطهر:</span>
                    <div className="text-gray-600">{validationResult.sanitizedFileName}</div>
                  </div>
                  
                  <div>
                    <span className="font-medium">النوع المكتشف:</span>
                    <div className="text-gray-600">{validationResult.detectedType || 'غير محدد'}</div>
                  </div>
                  
                  <div>
                    <span className="font-medium">حجم الملف:</span>
                    <div className="text-gray-600">{(validationResult.fileSize / 1024).toFixed(2)} KB</div>
                  </div>
                  
                  <div>
                    <span className="font-medium">حالة الأمان:</span>
                    <div className={validationResult.isValid ? 'text-green-600' : 'text-red-600'}>
                      {validationResult.isValid ? 'آمن' : 'غير آمن'}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SecureFileUpload;
