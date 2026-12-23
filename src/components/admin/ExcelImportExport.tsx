import React, { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { AlertCircle, CheckCircle, AlertTriangle, FileUp, X, Settings2, Info, FileSpreadsheet, Download, Upload, Link2, RefreshCw, Save } from "lucide-react";
import {
  exportStationsToExcel,
  downloadExcelTemplate,
  parseAndResolveExcelStations,
  savePreviewStationsToSupabase,
  ExcelPreviewRow,
} from "@/services/excelService";
import { isShortGoogleMapsUrl, parseLocationInput } from "@/utils/locationParser";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { fetchStations } from "@/services/stationService";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/i18n/LanguageContext";

const ExcelImportExport = () => {
  const [file, setFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [skipDuplicateCheck, setSkipDuplicateCheck] = useState(true);
  const [hasHeaderRow, setHasHeaderRow] = useState(true);
  const [importResults, setImportResults] = useState<{
    success: number;
    failed: number;
    errors: string[];
  } | null>(null);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [previewRows, setPreviewRows] = useState<ExcelPreviewRow[] | null>(null);
  const [isSavingPreview, setIsSavingPreview] = useState(false);
  const [resolvingRowIndex, setResolvingRowIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { t } = useLanguage();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (selectedFile: File) => {
    // Client-side validation
    if (!selectedFile.name.endsWith('.xlsx') && !selectedFile.name.endsWith('.xls')) {
      toast({
        title: t('importExport', 'fileTypeUnsupported'),
        description: t('importExport', 'fileTypeUnsupportedDesc'),
        variant: "destructive",
      });
      return;
    }

    if (selectedFile.size > 5 * 1024 * 1024) { // 5MB limit
      toast({
        title: t('importExport', 'fileTooLarge'),
        description: t('importExport', 'fileTooLargeDesc'),
        variant: "destructive",
      });
      return;
    }

    setFile(selectedFile);
    setImportResults(null);
    setPreviewRows(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleRemoveFile = () => {
    setFile(null);
    setImportResults(null);
    setPreviewRows(null);
    setProgress(0);
    setProgressLabel("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const stations = await fetchStations({ includeAdminFields: true });
      await exportStationsToExcel(stations);
      toast({
        title: t('importExport', 'exportSuccess'),
        description: t('importExport', 'exportSuccessDesc').replace('{count}', stations.length.toString()),
        className: "bg-green-50 border-green-200",
      });
    } catch (error) {
      console.error("خطأ في تصدير المحطات:", error);
      toast({
        title: t('importExport', 'exportError'),
        description: t('importExport', 'exportErrorDesc'),
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleTemplateDownload = async () => {
    try {
      await downloadExcelTemplate();
      toast({
        title: t('importExport', 'templateDownloadSuccess'),
        description: t('importExport', 'templateDownloadSuccessDesc'),
      });
    } catch (error) {
      console.error("خطأ في تنزيل القالب:", error);
      toast({
        title: t('importExport', 'templateDownloadError'),
        description: t('importExport', 'templateDownloadErrorDesc'),
        variant: "destructive",
      });
    }
  };

  const handleImport = async () => {
    if (!file) return;

    try {
      setIsImporting(true);
      setImportResults(null);
      setProgress(10);
      setProgressLabel("جاري قراءة ملف Excel واستخراج الروابط...");

      const rows = await parseAndResolveExcelStations(
        file,
        hasHeaderRow,
        (resolved, totalShort, percent) => {
          setProgress(percent);
          if (totalShort > 0) {
            setProgressLabel(`جاري فك الروابط المختصرة (${resolved} من ${totalShort})...`);
          } else {
            setProgressLabel("تم تحليل الصفوف واستخراج الإحداثيات");
          }
        }
      );

      setPreviewRows(rows);
      setProgress(100);

      const okCount = rows.filter((r) => r.extractionStatus === 'success').length;
      const errCount = rows.length - okCount;
      toast({
        title: "اكتملت المعاينة والتحقق",
        description: `جاهز للحفظ: ${okCount} محطة — تحتاج مراجعة: ${errCount} محطة`,
      });
    } catch (error) {
      console.error("خطأ في تحليل ملف المحطات:", error);
      toast({
        title: t('importExport', 'importError'),
        description: `${(error as Error).message}`,
        variant: "destructive",
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleRowCoordEdit = (rowIndex: number, field: 'latitude' | 'longitude', val: string) => {
    if (!previewRows) return;
    const parsed = parseFloat(val);
    setPreviewRows((prev) =>
      (prev || []).map((row) => {
        if (row.rowIndex !== rowIndex) return row;
        const nextLat = field === 'latitude' ? (Number.isFinite(parsed) ? parsed : null) : row.latitude;
        const nextLng = field === 'longitude' ? (Number.isFinite(parsed) ? parsed : null) : row.longitude;
        const valid =
          typeof nextLat === 'number' &&
          typeof nextLng === 'number' &&
          nextLat >= -90 &&
          nextLat <= 90 &&
          nextLng >= -180 &&
          nextLng <= 180 &&
          !(nextLat === 0 && nextLng === 0) &&
          row.name.trim() !== '' &&
          row.region.trim() !== '' &&
          row.sub_region.trim() !== '';

        return {
          ...row,
          latitude: nextLat,
          longitude: nextLng,
          extractionStatus: valid ? 'success' : 'error',
          extractionMessage: valid ? 'تم التعديل بنجاح' : 'إحداثيات أو بيانات غير مكتملة',
        };
      })
    );
  };

  const handleRowLinkFix = async (rowIndex: number, newLink: string) => {
    if (!previewRows) return;
    // Update text immediately
    setPreviewRows((prev) =>
      (prev || []).map((r) => (r.rowIndex === rowIndex ? { ...r, map_link: newLink } : r))
    );

    const local = parseLocationInput(newLink);
    if (local) {
      setPreviewRows((prev) =>
        (prev || []).map((r) =>
          r.rowIndex === rowIndex
            ? {
                ...r,
                latitude: Number(local.lat.toFixed(6)),
                longitude: Number(local.lng.toFixed(6)),
                extractionStatus: r.name && r.region && r.sub_region ? 'success' : 'error',
                extractionMessage: r.name && r.region && r.sub_region ? 'تم الاستخراج بنجاح' : 'بيانات المحطة ناقصة',
              }
            : r
        )
      );
      return;
    }

    if (isShortGoogleMapsUrl(newLink)) {
      setResolvingRowIndex(rowIndex);
      try {
        const { data, error } = await supabase.functions.invoke('resolve-map-link', {
          body: { url: newLink.trim() },
        });
        setPreviewRows((prev) =>
          (prev || []).map((r) => {
            if (r.rowIndex !== rowIndex) return r;
            if (!error && data?.success && typeof data.lat === 'number' && typeof data.lng === 'number') {
              return {
                ...r,
                latitude: Number(data.lat.toFixed(6)),
                longitude: Number(data.lng.toFixed(6)),
                extractionStatus: r.name && r.region && r.sub_region ? 'success' : 'error',
                extractionMessage: r.name && r.region && r.sub_region ? 'تم الاستخراج بنجاح' : 'بيانات المحطة ناقصة',
              };
            }
            return {
              ...r,
              extractionStatus: 'error',
              extractionMessage: 'رابط غير صالح / تعذر الاستخراج',
            };
          })
        );
      } finally {
        setResolvingRowIndex(null);
      }
    }
  };

  const handleSavePreview = async () => {
    if (!previewRows || previewRows.length === 0) return;
    const validRows = previewRows.filter((r) => r.extractionStatus === 'success');
    if (validRows.length === 0) {
      toast({
        title: "لا توجد محطات صالحة للحفظ",
        description: "يرجى تصحيح الروابط أو الإحداثيات في جدول المعاينة أولاً.",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsSavingPreview(true);
      setProgress(10);
      setProgressLabel(`جاري حفظ ${validRows.length} محطة في قاعدة البيانات...`);

      const results = await savePreviewStationsToSupabase(
        validRows,
        skipDuplicateCheck,
        (done, total) => {
          setProgress(Math.round((done / total) * 100));
        }
      );

      setImportResults(results);
      setPreviewRows(null);

      if (results.failed === 0) {
        toast({
          title: t('importExport', 'importCompletedSuccess'),
          description: t('importExport', 'importCompletedSuccessDesc').replace('{count}', results.success.toString()),
          className: "bg-green-50 border-green-200",
        });
      } else {
        toast({
          title: t('importExport', 'importCompletedWithErrors'),
          description: t('importExport', 'importCompletedWithErrorsDesc')
            .replace('{success}', results.success.toString())
            .replace('{failed}', results.failed.toString()),
        });
      }
    } catch (error) {
      toast({
        title: t('importExport', 'importError'),
        description: `${(error as Error).message}`,
        variant: "destructive",
      });
    } finally {
      setIsSavingPreview(false);
    }
  };

  return (
    <div className="w-full max-w-none space-y-8 p-1">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-3">
            <div className="p-2 bg-noor-purple/10 rounded-lg">
              <FileSpreadsheet className="h-6 w-6 text-noor-purple" />
            </div>
            {t('importExport', 'mainTitle')}
          </h2>
          <p className="text-sm text-gray-500 mt-2 mr-1">{t('importExport', 'mainSubtitle')}</p>
        </div>
      </div>

      <Tabs defaultValue="import" className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-8 h-auto p-1.5 bg-gray-100 dark:bg-gray-800 rounded-xl">
          <TabsTrigger
            value="import"
            className="data-[state=active]:bg-white dark:data-[state=active]:bg-gray-950 data-[state=active]:shadow-sm data-[state=active]:text-noor-purple py-3 text-base rounded-lg transition-all"
          >
            <div className="flex items-center gap-2 font-medium">
              <Upload className="h-4 w-4" />
              {t('importExport', 'importTab')}
            </div>
          </TabsTrigger>
          <TabsTrigger
            value="export"
            className="data-[state=active]:bg-white dark:data-[state=active]:bg-gray-950 data-[state=active]:shadow-sm data-[state=active]:text-green-600 py-3 text-base rounded-lg transition-all"
          >
            <div className="flex items-center gap-2 font-medium">
              <Download className="h-4 w-4" />
              {t('importExport', 'exportTab')}
            </div>
          </TabsTrigger>
        </TabsList>

        <AnimatePresence mode="wait">
          <TabsContent key="import" value="import" className="mt-0 focus-visible:ring-0">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            >
              <div className="grid gap-8 lg:grid-cols-3">
                {/* Main Upload Area */}
                <div className="lg:col-span-2 space-y-6">
                  <Card className="border-2 border-dashed overflow-hidden shadow-sm hover:shadow-md transition-shadow duration-300">
                    <CardHeader className="pb-4 bg-gray-50/30 dark:bg-gray-900/10 border-b border-gray-100 dark:border-gray-800">
                      <CardTitle className="text-lg font-medium flex items-center gap-2">
                        <FileUp className="h-5 w-5 text-blue-600" />
                        {t('importExport', 'uploadArea')}
                      </CardTitle>
                      <CardDescription>
                        {t('importExport', 'dragDropHint')}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-8 pb-8">
                      {!file ? (
                        <div
                          onClick={() => fileInputRef.current?.click()}
                          onDragOver={handleDragOver}
                          onDragLeave={handleDragLeave}
                          onDrop={handleDrop}
                          className={cn(
                            "group flex flex-col items-center justify-center py-16 px-4 rounded-xl transition-all cursor-pointer border-2 border-dashed mx-4",
                            isDragging
                              ? "border-noor-purple bg-noor-purple/5 scale-[1.01]"
                              : "border-gray-200 dark:border-gray-700 hover:border-noor-purple/50 hover:bg-gray-50 dark:hover:bg-gray-800/50"
                          )}
                        >
                          <div className={cn(
                            "p-5 rounded-full mb-5 transition-all duration-300 shadow-sm",
                            isDragging ? "bg-noor-purple/10 text-noor-purple rotate-12" : "bg-white dark:bg-gray-800 text-gray-400 group-hover:text-noor-purple group-hover:bg-white group-hover:scale-110"
                          )}>
                            <Upload className="h-10 w-10" />
                          </div>
                          <p className="text-xl font-semibold text-gray-700 dark:text-gray-300 group-hover:text-noor-purple transition-colors">
                            {t('importExport', 'chooseExcelFile')}
                          </p>
                          <p className="text-sm text-gray-500 mt-2 group-hover:text-gray-600 transition-colors">
                            {t('importExport', 'maxFileSize')}
                          </p>
                          <input
                            ref={fileInputRef}
                            type="file"
                            className="hidden"
                            accept=".xlsx, .xls"
                            onChange={handleFileChange}
                          />
                        </div>
                      ) : (
                        <div className="bg-blue-50/50 dark:bg-blue-900/10 rounded-xl p-6 border border-blue-100 dark:border-blue-800/50 mx-4">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-4">
                              <div className="p-4 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-blue-100 dark:border-blue-900/30">
                                <FileSpreadsheet className="h-8 w-8 text-green-600" />
                              </div>
                              <div className="space-y-1">
                                <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-lg">
                                  {file.name}
                                </h3>
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300">
                                    {t('importExport', 'fileReady').toUpperCase()}
                                  </span>
                                  <span className="text-sm text-gray-500">
                                    {(file.size / 1024 / 1024).toFixed(2)} MB
                                  </span>
                                </div>
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={handleRemoveFile}
                              className="text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full h-10 w-10 transition-colors"
                            >
                              <X className="h-5 w-5" />
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Import Button & Progress */}
                      {file && (
                        <div className="mt-8 mx-4 space-y-6">
                          {(isImporting || isSavingPreview) && (
                            <div className="space-y-3 bg-gray-50 dark:bg-gray-900/50 p-4 rounded-lg border border-gray-100 dark:border-gray-800">
                              <div className="flex justify-between text-sm font-medium">
                                <span className="text-blue-600 flex items-center gap-2">
                                  <div className="h-2 w-2 bg-blue-600 rounded-full animate-pulse" />
                                  {progressLabel || t('importExport', 'processingData')}
                                </span>
                                <span className="text-gray-700 bg-white dark:bg-gray-800 px-2 py-0.5 rounded shadow-sm border border-gray-100 dark:border-gray-700">{progress}%</span>
                              </div>
                              <Progress value={progress} className="h-2 w-full transition-all bg-gray-200 dark:bg-gray-700" />
                            </div>
                          )}

                          <Button
                            onClick={handleImport}
                            disabled={isImporting || isSavingPreview}
                            className={cn(
                              "w-full h-12 text-lg font-medium transition-all shadow-md hover:shadow-lg rounded-xl",
                              "bg-gradient-to-r from-noor-purple to-purple-700 hover:from-noor-purple/90 hover:to-purple-700/90 text-white border-0",
                              (isImporting || isSavingPreview) && "opacity-80 cursor-not-allowed"
                            )}
                          >
                            {isImporting ? (
                              <span className="flex items-center gap-2">
                                <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                جاري التحليل واستخراج الروابط...
                              </span>
                            ) : previewRows ? "إعادة تحليل الملف" : "تحليل ومعاينة المحطات"}
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Preview & Verification Table before Saving */}
                  {previewRows && previewRows.length > 0 && (
                    <Card className="border shadow-md overflow-hidden">
                      <CardHeader className="pb-3 bg-slate-50 border-b flex flex-row flex-wrap items-center justify-between gap-3">
                        <div>
                          <CardTitle className="text-base font-bold text-noor-purple flex items-center gap-2">
                            <Link2 className="h-4 w-4 text-noor-orange" />
                            جدول المعاينة والتحقق قبل الحفظ ({previewRows.length} صف)
                          </CardTitle>
                          <CardDescription className="text-xs mt-0.5">
                            جاهز للحفظ: {previewRows.filter(r => r.extractionStatus === 'success').length} | يحتاج تصحيح: {previewRows.filter(r => r.extractionStatus === 'error').length}
                          </CardDescription>
                        </div>
                        <Button
                          onClick={handleSavePreview}
                          disabled={isSavingPreview || previewRows.filter(r => r.extractionStatus === 'success').length === 0}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
                        >
                          <Save className="h-4 w-4" />
                          حفظ المحطات ({previewRows.filter(r => r.extractionStatus === 'success').length})
                        </Button>
                      </CardHeader>
                      <CardContent className="p-0">
                        <div className="max-h-[420px] overflow-auto">
                          <table className="w-full text-xs text-right">
                            <thead className="bg-slate-100 sticky top-0 z-10 text-slate-700">
                              <tr>
                                <th className="p-2.5 font-semibold">#</th>
                                <th className="p-2.5 font-semibold">المحطة</th>
                                <th className="p-2.5 font-semibold">المدينة</th>
                                <th className="p-2.5 font-semibold">الإحداثيات / الرابط</th>
                                <th className="p-2.5 font-semibold">حالة الاستخراج</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {previewRows.map((row) => (
                                <tr
                                  key={row.rowIndex}
                                  className={row.extractionStatus === 'error' ? 'bg-red-50/40' : 'hover:bg-slate-50/70'}
                                >
                                  <td className="p-2.5 font-mono text-slate-500">{row.rowIndex}</td>
                                  <td className="p-2.5 font-semibold text-slate-800">{row.name || '—'}</td>
                                  <td className="p-2.5 text-slate-600">{row.region || '—'}</td>
                                  <td className="p-2.5 space-y-1.5 min-w-[240px]">
                                    <div className="flex gap-1.5">
                                      <Input
                                        type="number"
                                        step="0.000001"
                                        value={row.latitude ?? ''}
                                        onChange={(e) => handleRowCoordEdit(row.rowIndex, 'latitude', e.target.value)}
                                        placeholder="Lat"
                                        className="h-7 text-[11px] font-mono w-24 dir-ltr"
                                        dir="ltr"
                                      />
                                      <Input
                                        type="number"
                                        step="0.000001"
                                        value={row.longitude ?? ''}
                                        onChange={(e) => handleRowCoordEdit(row.rowIndex, 'longitude', e.target.value)}
                                        placeholder="Lng"
                                        className="h-7 text-[11px] font-mono w-24 dir-ltr"
                                        dir="ltr"
                                      />
                                    </div>
                                    <div className="flex gap-1 items-center">
                                      <Input
                                        type="text"
                                        value={row.map_link}
                                        onChange={(e) => void handleRowLinkFix(row.rowIndex, e.target.value)}
                                        placeholder="الصق رابط جوجل أو الإحداثيات للتصحيح..."
                                        className="h-7 text-[11px] dir-ltr flex-1"
                                        dir="ltr"
                                      />
                                      {resolvingRowIndex === row.rowIndex && (
                                        <RefreshCw className="h-3.5 w-3.5 animate-spin text-noor-purple shrink-0" />
                                      )}
                                    </div>
                                  </td>
                                  <td className="p-2.5">
                                    {row.extractionStatus === 'success' ? (
                                      <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100">
                                        {row.extractionMessage}
                                      </Badge>
                                    ) : (
                                      <Badge className="bg-red-100 text-red-800 border-red-200 hover:bg-red-100">
                                        {row.extractionMessage}
                                      </Badge>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Results Report */}
                  {importResults && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      <Card className={cn(
                        "border-0 shadow-md ring-1 ring-inset overflow-hidden",
                        importResults.failed > 0 ? "ring-yellow-400 bg-yellow-50/30" : "ring-green-500 bg-green-50/30"
                      )}>
                        <CardHeader className={cn(
                          "pb-4 border-b",
                          importResults.failed > 0 ? "bg-yellow-100/50 border-yellow-200" : "bg-green-100/50 border-green-200"
                        )}>
                          <CardTitle className="text-lg flex items-center gap-2">
                            {importResults.failed > 0 ? (
                              <div className="p-1 bg-yellow-100 rounded-full">
                                <AlertTriangle className="h-5 w-5 text-yellow-600" />
                              </div>
                            ) : (
                              <div className="p-1 bg-green-100 rounded-full">
                                <CheckCircle className="h-5 w-5 text-green-600" />
                              </div>
                            )}
                            <span className={cn(
                              importResults.failed > 0 ? "text-yellow-800" : "text-green-800"
                            )}>
                              {t('importExport', 'importCompleted')}
                            </span>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-6">
                          <div className="grid grid-cols-2 gap-4 mb-6">
                            <div className="bg-white dark:bg-gray-800 p-5 rounded-xl border border-green-200 dark:border-green-900/30 shadow-sm text-center relative overflow-hidden group">
                              <div className="absolute top-0 right-0 w-16 h-16 bg-green-500/10 rounded-bl-full -mr-2 -mt-2 transition-transform group-hover:scale-110" />
                              <div className="text-3xl font-bold text-green-600 dark:text-green-400 mb-1 relative z-10">
                                {importResults.success}
                              </div>
                              <div className="text-sm text-green-700 dark:text-green-300 font-medium relative z-10">
                                {t('importExport', 'successfullyAdded')}
                              </div>
                            </div>
                            <div className={cn(
                              "p-5 rounded-xl border shadow-sm text-center relative overflow-hidden bg-white dark:bg-gray-800 group",
                              importResults.failed > 0 ? "border-red-200 dark:border-red-900/30" : "border-gray-200 dark:border-gray-800"
                            )}>
                              <div className={cn(
                                "absolute top-0 right-0 w-16 h-16 rounded-bl-full -mr-2 -mt-2 transition-transform group-hover:scale-110",
                                importResults.failed > 0 ? "bg-red-500/10" : "bg-gray-500/10"
                              )} />
                              <div className={cn(
                                "text-3xl font-bold mb-1 relative z-10",
                                importResults.failed > 0 ? "text-red-600 dark:text-red-400" : "text-gray-400"
                              )}>
                                {importResults.failed}
                              </div>
                              <div className={cn(
                                "text-sm font-medium relative z-10",
                                importResults.failed > 0 ? "text-red-700 dark:text-red-300" : "text-gray-500"
                              )}>
                                {t('importExport', 'failedImport')}
                              </div>
                            </div>
                          </div>

                          {importResults.failed > 0 && importResults.errors.length > 0 && (
                            <div className="space-y-3">
                              <h4 className="font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-2 text-sm">
                                <AlertCircle className="h-4 w-4 text-red-500" />
                                {t('importExport', 'errorLog')}
                              </h4>
                              <div className="bg-white dark:bg-gray-900 rounded-lg shadow-inner max-h-64 overflow-y-auto border border-gray-200 dark:border-gray-700">
                                {importResults.errors.map((error, idx) => (
                                  <div key={idx} className="flex items-start gap-3 p-3 text-sm text-gray-700 dark:text-gray-300 border-b last:border-0 border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                                    <span className="text-red-500 mt-0.5 font-bold">•</span>
                                    <span className="break-words leading-relaxed">{error}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </motion.div>
                  )}
                </div>

                {/* Sidebar Configuration */}
                <div className="space-y-6">
                  {/* Template Download Card */}
                  <Card className="shadow-sm border border-gray-200 dark:border-gray-800">
                    <CardHeader className="pb-3 bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-800">
                      <CardTitle className="text-base font-semibold">{t('importExport', 'templateTitle')}</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-4">
                      <p className="text-sm text-gray-500 leading-relaxed">
                        {t('importExport', 'templateDescription')}
                      </p>
                      <Button
                        variant="outline"
                        onClick={handleTemplateDownload}
                        className="w-full justify-start gap-3 h-11 bg-white hover:bg-gray-50 border-gray-300 text-gray-700 shadow-sm"
                      >
                        <div className="p-1 bg-green-100 rounded text-green-700">
                          <FileSpreadsheet className="h-4 w-4" />
                        </div>
                        <span>{t('importExport', 'downloadExcelTemplate')}</span>
                      </Button>
                    </CardContent>
                  </Card>

                  {/* Settings Card */}
                  <Card className="shadow-sm border border-gray-200 dark:border-gray-800">
                    <CardHeader className="pb-3 bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-800">
                      <CardTitle className="text-base font-semibold flex items-center gap-2">
                        <Settings2 className="h-4 w-4 text-gray-500" />
                        {t('importExport', 'processingSettings')}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-5 space-y-5">
                      <div className="flex items-start space-x-3 rtl:space-x-reverse group cursor-pointer" onClick={() => setSkipDuplicateCheck(!skipDuplicateCheck)}>
                        <Checkbox
                          id="skip-duplicate-check"
                          checked={skipDuplicateCheck}
                          onCheckedChange={(checked) => setSkipDuplicateCheck(checked as boolean)}
                          className="mt-1 data-[state=checked]:bg-noor-purple data-[state=checked]:border-noor-purple"
                        />
                        <div className="space-y-1">
                          <Label
                            htmlFor="skip-duplicate-check"
                            className="font-medium cursor-pointer text-gray-800 dark:text-gray-200 group-hover:text-noor-purple transition-colors"
                          >
                            {t('importExport', 'allowDuplicatesLabel')}
                          </Label>
                          <p className="text-xs text-gray-500 leading-relaxed group-hover:text-gray-600 transition-colors">
                            {t('importExport', 'allowDuplicatesDesc')}
                          </p>
                        </div>
                      </div>

                      <div className="h-px bg-gray-100 dark:bg-gray-800" />

                      <div className="flex items-start space-x-3 rtl:space-x-reverse group cursor-pointer" onClick={() => setHasHeaderRow(!hasHeaderRow)}>
                        <Checkbox
                          id="has-header-row"
                          checked={hasHeaderRow}
                          onCheckedChange={(checked) => setHasHeaderRow(checked as boolean)}
                          className="mt-1 data-[state=checked]:bg-noor-purple data-[state=checked]:border-noor-purple"
                        />
                        <div className="space-y-1">
                          <Label
                            htmlFor="has-header-row"
                            className="font-medium cursor-pointer text-gray-800 dark:text-gray-200 group-hover:text-noor-purple transition-colors"
                          >
                            {t('importExport', 'ignoreHeaderLabel')}
                          </Label>
                          <p className="text-xs text-gray-500 leading-relaxed group-hover:text-gray-600 transition-colors">
                            {t('importExport', 'ignoreHeaderDesc')}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Warning Info */}
                  <div className="bg-blue-50 dark:bg-blue-900/10 p-4 rounded-xl border border-blue-100 dark:border-blue-900/20 shadow-sm">
                    <div className="flex gap-3">
                      <div className="bg-blue-100 dark:bg-blue-900/30 p-2 rounded-lg h-fit">
                        <Info className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div className="space-y-1.5 pt-0.5">
                        <h4 className="font-semibold text-sm text-blue-800 dark:text-blue-200">{t('importExport', 'requiredFieldsInfo')}</h4>
                        <p className="text-xs text-blue-700/80 dark:text-blue-300/80 leading-relaxed text-justify pl-1">
                          {t('importExport', 'requiredFieldsDesc')} <span className="font-bold">{t('importExport', 'requiredFieldsList')}</span>. {t('importExport', 'optionalFieldsNote')}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </TabsContent>

          <TabsContent key="export" value="export" className="mt-6 focus-visible:ring-0">
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.3 }}
            >
              <div className="max-w-2xl mx-auto">
                <Card className="border-0 shadow-lg ring-1 ring-gray-100 dark:ring-gray-800 overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-green-400 to-green-600" />
                  <CardHeader className="text-center pb-8 pt-12">
                    <div className="mx-auto bg-green-50 dark:bg-green-900/20 w-24 h-24 rounded-full flex items-center justify-center mb-6 shadow-inner ring-4 ring-white dark:ring-gray-900">
                      <Download className="h-10 w-10 text-green-600 dark:text-green-400" />
                    </div>
                    <CardTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('importExport', 'exportDatabaseTitle')}</CardTitle>
                    <CardDescription className="max-w-md mx-auto text-base mt-3 leading-relaxed">
                      {t('importExport', 'exportDatabaseDesc')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col items-center pb-12 px-8">
                    <div className="w-full max-w-sm bg-gray-50 dark:bg-gray-900 rounded-xl p-4 mb-8 text-sm text-gray-500 border border-gray-100 dark:border-gray-800">
                      <div className="flex justify-between items-center mb-2 px-2">
                        <span>{t('importExport', 'fileType')}</span>
                        <span className="font-semibold text-gray-900 dark:text-gray-100">{t('importExport', 'excelFile')}</span>
                      </div>
                      <div className="w-full h-px bg-gray-200 dark:bg-gray-800 my-2" />
                      <div className="flex justify-between items-center px-2">
                        <span>{t('importExport', 'includedData')}</span>
                        <span className="font-semibold text-gray-900 dark:text-gray-100">{t('importExport', 'allWithDetails')}</span>
                      </div>
                    </div>

                    <Button
                      onClick={handleExport}
                      disabled={isExporting}
                      size="lg"
                      className={cn(
                        "w-full h-14 text-lg font-medium transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 rounded-xl",
                        "bg-green-600 hover:bg-green-700 text-white"
                      )}
                    >
                      {isExporting ? (
                        <span className="flex items-center gap-3">
                          <div className="h-5 w-5 border-2 border-white/50 border-t-white rounded-full animate-spin" />
                          {t('importExport', 'preparingFile')}
                        </span>
                      ) : (
                        <span className="flex items-center gap-3">
                          <FileSpreadsheet className="h-5 w-5" />
                          {t('importExport', 'exportNow')}
                        </span>
                      )}
                    </Button>
                    <p className="mt-4 text-xs text-gray-400">
                      {t('importExport', 'exportNote')}
                    </p>
                  </CardContent>
                </Card>
              </div>
            </motion.div>
          </TabsContent>
        </AnimatePresence>
      </Tabs>
    </div>
  );
};

export default ExcelImportExport;
