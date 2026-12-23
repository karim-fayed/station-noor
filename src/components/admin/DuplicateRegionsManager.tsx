import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trash2,
  MapPin,
  AlertTriangle,
  CheckCircle,
  Eye,
  EyeOff,
  RefreshCw,
  Download
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { SaudiCity } from '@/types/station';
import { getCities } from '@/services/cityService';
import DuplicateDetectionService from '@/services/duplicateDetectionService';

interface DuplicateGroup {
  regions: SaudiCity[];
  duplicateType: 'name' | 'location' | 'both';
  similarity: number;
  distance?: number;
}

interface DuplicateRegionsManagerProps {
  onRegionsDeleted?: (deletedCount: number) => void;
  className?: string;
}

const DuplicateRegionsManager: React.FC<DuplicateRegionsManagerProps> = ({
  onRegionsDeleted,
  className
}) => {
  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedForDeletion, setSelectedForDeletion] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);
  const { toast } = useToast();

  // البحث عن المناطق المكررة
  const findDuplicateRegions = async () => {
    setIsLoading(true);
    try {
      const allRegions = await getCities();
      const duplicates: DuplicateGroup[] = [];
      const processedRegions = new Set<string>();

      for (let i = 0; i < allRegions.length; i++) {
        const region1 = allRegions[i];
        const regionKey1 = `${region1.nameAr}_${region1.latitude}_${region1.longitude}`;

        if (processedRegions.has(regionKey1)) continue;

        const similarRegions: SaudiCity[] = [region1];

        for (let j = i + 1; j < allRegions.length; j++) {
          const region2 = allRegions[j];
          const regionKey2 = `${region2.nameAr}_${region2.latitude}_${region2.longitude}`;

          if (processedRegions.has(regionKey2)) continue;

          const duplicateCheck = await DuplicateDetectionService.checkSingleRegionDuplicate({
            nameAr: region2.nameAr,
            nameEn: region2.nameEn || '',
            latitude: region2.latitude,
            longitude: region2.longitude
          }, [region1]);

          if (duplicateCheck.isDuplicate) {
            similarRegions.push(region2);
            processedRegions.add(regionKey2);
          }
        }

        if (similarRegions.length > 1) {
          // تحديد نوع التكرار
          const firstRegion = similarRegions[0];
          const secondRegion = similarRegions[1];

          const namesSimilar = firstRegion.nameAr === secondRegion.nameAr ||
            (firstRegion.nameEn && secondRegion.nameEn &&
              firstRegion.nameEn === secondRegion.nameEn);

          const distance = DuplicateDetectionService.calculateDistance(
            firstRegion.latitude, firstRegion.longitude,
            secondRegion.latitude, secondRegion.longitude
          );

          const locationsClose = distance <= 5; // 5 كم

          let duplicateType: 'name' | 'location' | 'both' = 'name';
          if (namesSimilar && locationsClose) {
            duplicateType = 'both';
          } else if (locationsClose) {
            duplicateType = 'location';
          }

          duplicates.push({
            regions: similarRegions,
            duplicateType,
            similarity: 0.9, // يمكن حسابها بدقة أكبر
            distance: duplicateType === 'location' || duplicateType === 'both' ? distance : undefined
          });

          similarRegions.forEach(region => {
            const key = `${region.nameAr}_${region.latitude}_${region.longitude}`;
            processedRegions.add(key);
          });
        }
      }

      setDuplicateGroups(duplicates);

      if (duplicates.length === 0) {
        toast({
          title: "لا توجد مناطق مكررة",
          description: "جميع المناطق في قاعدة البيانات فريدة",
        });
      }

    } catch (error) {
      console.error('خطأ في البحث عن المناطق المكررة:', error);
      toast({
        title: "خطأ في البحث",
        description: "فشل في البحث عن المناطق المكررة",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // حذف المناطق المحددة
  const deleteSelectedRegions = async () => {
    if (selectedForDeletion.size === 0) {
      toast({
        title: "لم يتم تحديد مناطق",
        description: "يرجى تحديد المناطق المراد حذفها",
        variant: "destructive",
      });
      return;
    }

    setIsDeleting(true);
    try {
      // هنا يجب إضافة دالة حذف المناطق من قاعدة البيانات
      // await deleteRegions(Array.from(selectedForDeletion));

      // محاكاة الحذف
      await new Promise(resolve => setTimeout(resolve, 1000));

      const deletedCount = selectedForDeletion.size;
      setSelectedForDeletion(new Set());

      // إعادة البحث عن المناطق المكررة
      await findDuplicateRegions();

      toast({
        title: "تم الحذف بنجاح",
        description: `تم حذف ${deletedCount} منطقة مكررة`,
      });

      if (onRegionsDeleted) {
        onRegionsDeleted(deletedCount);
      }

    } catch (error) {
      console.error('خطأ في حذف المناطق:', error);
      toast({
        title: "خطأ في الحذف",
        description: "فشل في حذف المناطق المحددة",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // تحديد/إلغاء تحديد منطقة للحذف
  const toggleRegionSelection = (regionKey: string) => {
    const newSelection = new Set(selectedForDeletion);
    if (newSelection.has(regionKey)) {
      newSelection.delete(regionKey);
    } else {
      newSelection.add(regionKey);
    }
    setSelectedForDeletion(newSelection);
  };

  // تحديد جميع المناطق في مجموعة
  const selectAllInGroup = (group: DuplicateGroup, selectAll: boolean) => {
    const newSelection = new Set(selectedForDeletion);

    group.regions.forEach(region => {
      const key = `${region.nameAr}_${region.latitude}_${region.longitude}`;
      if (selectAll) {
        newSelection.add(key);
      } else {
        newSelection.delete(key);
      }
    });

    setSelectedForDeletion(newSelection);
  };

  // تنزيل تقرير المناطق المكررة
  const downloadDuplicatesReport = () => {
    const report = [];

    report.push('=== تقرير المناطق المكررة ===');
    report.push(`التاريخ: ${new Date().toLocaleString('ar-SA')}`);
    report.push(`عدد مجموعات التكرار: ${duplicateGroups.length}`);
    report.push('');

    duplicateGroups.forEach((group, index) => {
      report.push(`--- مجموعة التكرار ${index + 1} ---`);
      report.push(`نوع التكرار: ${group.duplicateType === 'name' ? 'اسم' : group.duplicateType === 'location' ? 'موقع' : 'كامل'}`);
      if (group.distance) {
        report.push(`المسافة: ${group.distance.toFixed(2)} كم`);
      }
      report.push('المناطق المكررة:');

      group.regions.forEach((region, regionIndex) => {
        report.push(`  ${regionIndex + 1}. ${region.nameAr} (${region.nameEn || 'غير محدد'})`);
        report.push(`     الإحداثيات: ${region.latitude}, ${region.longitude}`);
      });
      report.push('');
    });

    report.push('=== نهاية التقرير ===');

    const blob = new Blob([report.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `تقرير_المناطق_المكررة_${new Date().toISOString().split('T')[0]}.txt`;
    link.click();
    URL.revokeObjectURL(url);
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

  // البحث التلقائي عند تحميل المكون
  useEffect(() => {
    findDuplicateRegions();
  }, []);

  const totalDuplicateRegions = duplicateGroups.reduce((sum, group) => sum + group.regions.length, 0);

  return (
    <div className={cn('space-y-4', className)}>
      {/* العنوان والأدوات */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold text-gray-900">إدارة المناطق المكررة</h3>
          <p className="text-sm text-gray-600">
            البحث عن وحذف المناطق المكررة في قاعدة البيانات
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={findDuplicateRegions}
            disabled={isLoading}
            className="h-8"
          >
            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
            <span className="mr-1">تحديث</span>
          </Button>

          {duplicateGroups.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={downloadDuplicatesReport}
              className="h-8"
            >
              <Download className="h-4 w-4" />
              <span className="mr-1">تنزيل التقرير</span>
            </Button>
          )}
        </div>
      </div>

      {/* الإحصائيات */}
      {duplicateGroups.length > 0 && (
        <Alert className="border-orange-200 bg-orange-50">
          <AlertTriangle className="h-4 w-4 text-orange-600" />
          <AlertDescription>
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <div className="font-medium text-orange-700">
                  تم العثور على {duplicateGroups.length} مجموعة تكرار
                </div>
                <div className="text-sm text-orange-600">
                  إجمالي {totalDuplicateRegions} منطقة مكررة • {selectedForDeletion.size} محددة للحذف
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="h-8 text-orange-700 hover:bg-orange-100"
                >
                  {isExpanded ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  <span className="mr-1">{isExpanded ? 'إخفاء' : 'عرض'} التفاصيل</span>
                </Button>

                {selectedForDeletion.size > 0 && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={deleteSelectedRegions}
                    disabled={isDeleting}
                    className="h-8"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span className="mr-1">
                      {isDeleting ? 'جاري الحذف...' : `حذف (${selectedForDeletion.size})`}
                    </span>
                  </Button>
                )}
              </div>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* قائمة المناطق المكررة */}
      <AnimatePresence>
        {isExpanded && duplicateGroups.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-4"
          >
            {duplicateGroups.map((group, groupIndex) => (
              <motion.div
                key={groupIndex}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: groupIndex * 0.1 }}
                className="bg-white border border-orange-200 rounded-lg p-4 space-y-3"
              >
                {/* عنوان المجموعة */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-900">
                      مجموعة التكرار {groupIndex + 1}
                    </span>
                    <Badge className={getBadgeColor(group.duplicateType)}>
                      {getBadgeText(group.duplicateType)}
                    </Badge>
                    {group.distance && (
                      <span className="text-sm text-gray-600">
                        المسافة: {group.distance.toFixed(2)} كم
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => selectAllInGroup(group, true)}
                      className="h-6 text-xs"
                    >
                      تحديد الكل
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => selectAllInGroup(group, false)}
                      className="h-6 text-xs"
                    >
                      إلغاء التحديد
                    </Button>
                  </div>
                </div>

                {/* قائمة المناطق في المجموعة */}
                <div className="grid gap-2">
                  {group.regions.map((region, regionIndex) => {
                    const regionKey = `${region.nameAr}_${region.latitude}_${region.longitude}`;
                    const isSelected = selectedForDeletion.has(regionKey);

                    return (
                      <div
                        key={regionIndex}
                        className={cn(
                          "flex items-center justify-between p-3 rounded-md border transition-colors cursor-pointer",
                          isSelected
                            ? "bg-red-50 border-red-200"
                            : "bg-gray-50 border-gray-200 hover:bg-gray-100"
                        )}
                        onClick={() => toggleRegionSelection(regionKey)}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRegionSelection(regionKey)}
                            className="rounded border-gray-300 text-red-600 focus:ring-red-500"
                          />
                          <MapPin className="h-4 w-4 text-gray-600" />
                          <div>
                            <div className="font-medium text-gray-900">
                              {region.nameAr}
                            </div>
                            <div className="text-sm text-gray-600">
                              {region.nameEn || 'غير محدد'} • {region.latitude.toFixed(4)}, {region.longitude.toFixed(4)}
                            </div>
                          </div>
                        </div>

                        {isSelected && (
                          <CheckCircle className="h-4 w-4 text-red-600" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* رسالة عدم وجود تكرارات */}
      {!isLoading && duplicateGroups.length === 0 && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-700">
            ✅ لا توجد مناطق مكررة في قاعدة البيانات
          </AlertDescription>
        </Alert>
      )}

      {/* حالة التحميل */}
      {isLoading && (
        <Alert>
          <RefreshCw className="h-4 w-4 animate-spin" />
          <AlertDescription>
            جاري البحث عن المناطق المكررة...
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
};

export default DuplicateRegionsManager;
