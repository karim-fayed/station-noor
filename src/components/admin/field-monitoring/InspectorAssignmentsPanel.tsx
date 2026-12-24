import React, { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GasStation } from "@/types/station";
import {
  InspectorAssignmentRecord,
  InspectorProfile,
  fieldMonitoringService,
} from "@/services/fieldMonitoring";
import { useToast } from "@/hooks/use-toast";
import { toEnglishDigits } from "./EnglishDateAndNumber";
import {
  CheckCircle2,
  CheckSquare,
  Loader2,
  MapPin,
  Search,
  Square,
  UserCheck,
  Users,
  X,
} from "lucide-react";

interface InspectorAssignmentsPanelProps {
  stations: GasStation[];
  inspectors: InspectorProfile[];
  assignments: InspectorAssignmentRecord[];
  onUpdated: () => void;
}

const InspectorAssignmentsPanel: React.FC<InspectorAssignmentsPanelProps> = ({
  stations,
  inspectors,
  assignments,
  onUpdated,
}) => {
  const { toast } = useToast();
  const [editingInspector, setEditingInspector] = useState<InspectorProfile | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [stationSearch, setStationSearch] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const stationById = useMemo(() => {
    const map = new Map<string, GasStation>();
    for (const s of stations) {
      map.set(String(s.id), s);
    }
    return map;
  }, [stations]);

  const assignmentsByInspector = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const a of assignments) {
      const list = map.get(a.inspector_id) || [];
      list.push(String(a.station_id));
      map.set(a.inspector_id, list);
    }
    return map;
  }, [assignments]);

  const stationsByAdminRegion = useMemo(() => {
    const map = new Map<string, GasStation[]>();
    for (const s of stations) {
      const key = s.administrative_region || "أخرى";
      const list = map.get(key) || [];
      list.push(s);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [stations]);

  const filteredModalStations = useMemo(() => {
    const q = stationSearch.trim().toLowerCase();
    if (!q) return stations;
    return stations.filter((s) => {
      const code = String((s as any).station_code || "").toLowerCase();
      return (
        (s.name || "").toLowerCase().includes(q) ||
        (s.region || "").toLowerCase().includes(q) ||
        (s.administrative_region || "").toLowerCase().includes(q) ||
        (s.sub_region || "").toLowerCase().includes(q) ||
        code.includes(q)
      );
    });
  }, [stations, stationSearch]);

  const openEditor = (inspector: InspectorProfile) => {
    const currentIds = assignmentsByInspector.get(inspector.id) || [];
    setSelectedIds(new Set(currentIds));
    setStationSearch("");
    setEditingInspector(inspector);
  };

  const toggleStation = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleRegionStations = (regionStations: GasStation[]) => {
    const regionIds = regionStations.map((s) => String(s.id));
    const allSelected = regionIds.length > 0 && regionIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of regionIds) {
        if (allSelected) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!editingInspector) return;
    try {
      setIsSaving(true);
      await fieldMonitoringService.assignStationsToInspector(
        editingInspector.id,
        Array.from(selectedIds)
      );
      toast({
        title: "تم حفظ توزيع المحطات بنجاح",
        description: `${editingInspector.name}: ${toEnglishDigits(selectedIds.size)} محطة مسندة`,
      });
      setEditingInspector(null);
      onUpdated();
    } catch (err: any) {
      toast({
        title: "تعذر حفظ الإسناد",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      {inspectors.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-slate-500 space-y-2">
            <Users className="h-8 w-8 mx-auto text-slate-300" />
            <p>
              لا يوجد مستخدمون بصلاحية مراقب ميداني (`inspector` أو `conduct_inspection`) حالياً.
            </p>
            <p className="text-xs text-slate-400">
              يمكنك إضافة حساب مراقب أو منحه الصلاحية من شاشة إدارة المستخدمين.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {inspectors.map((insp) => {
            const assignedIds = assignmentsByInspector.get(insp.id) || [];
            const assignedRegions = Array.from(
              new Set(
                assignedIds
                  .map((sid) => stationById.get(sid)?.administrative_region || stationById.get(sid)?.region)
                  .filter(Boolean)
              )
            ) as string[];

            return (
              <Card
                key={insp.id}
                onClick={() => openEditor(insp)}
                className="border-slate-200 hover:border-purple-300 transition-all cursor-pointer"
              >
                <CardContent className="p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-purple-50 text-noor-purple shrink-0">
                          <UserCheck className="h-4 w-4" />
                        </div>
                        <span className="font-bold text-slate-900 truncate">{insp.name}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {insp.role}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 font-mono truncate" dir="ltr" lang="en">
                        {insp.email}
                      </p>
                    </div>

                    <Badge
                      className={`text-xs font-mono shrink-0 ${
                        assignedIds.length > 0
                          ? "bg-noor-purple text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                      lang="en"
                    >
                      {toEnglishDigits(assignedIds.length)} محطة
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap gap-1">
                      {assignedRegions.length === 0 ? (
                        <span className="text-[11px] text-slate-400">لم تُسند مناطق بعد</span>
                      ) : (
                        assignedRegions.slice(0, 3).map((reg) => (
                          <Badge
                            key={reg}
                            variant="outline"
                            className="text-[10px] bg-purple-50/70 text-noor-purple border-purple-200"
                          >
                            {reg}
                          </Badge>
                        ))
                      )}
                      {assignedRegions.length > 3 && (
                        <Badge variant="outline" className="text-[10px]" lang="en">
                          +{toEnglishDigits(assignedRegions.length - 3)}
                        </Badge>
                      )}
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditor(insp);
                      }}
                      className="h-8 text-xs border-purple-200 text-noor-purple hover:bg-purple-50 font-bold"
                    >
                      تعديل الإسناد
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* نافذة إسناد المحطات والمناطق للمراقب */}
      <Dialog open={Boolean(editingInspector)} onOpenChange={() => setEditingInspector(null)}>
        <DialogContent className="rtl w-screen h-[100dvh] max-w-none rounded-none sm:max-w-3xl sm:w-[95vw] sm:h-auto sm:max-h-[90vh] sm:rounded-2xl p-0 gap-0 overflow-hidden bg-white flex flex-col [&>button:last-child]:hidden">
          <DialogHeader className="bg-gradient-to-r from-noor-purple via-purple-700 to-noor-orange px-4 sm:px-5 py-3.5 text-white text-right shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <DialogTitle className="text-sm sm:text-base font-bold text-white truncate">
                  توزيع المحطات للمراقب: {editingInspector?.name}
                </DialogTitle>
                <DialogDescription className="text-[11px] sm:text-xs text-white/85">
                  اختر منطقة كاملة بضغطة واحدة أو حدّد محطات فردية
                </DialogDescription>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge className="bg-white text-noor-purple font-bold font-mono text-xs" lang="en">
                  {toEnglishDigits(selectedIds.size)} / {toEnglishDigits(stations.length)}
                </Badge>
                <button
                  type="button"
                  onClick={() => setEditingInspector(null)}
                  aria-label="إغلاق"
                  className="p-2 rounded-xl bg-white/15 hover:bg-white/30 text-white transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* الإسناد السريع حسب المنطقة الإدارية */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-noor-purple flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-noor-orange" />
                  تحديد سريع حسب المنطقة الإدارية:
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedIds(new Set(stations.map((s) => String(s.id))))}
                    className="h-7 text-[11px]"
                  >
                    تحديد الكل
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedIds(new Set())}
                    className="h-7 text-[11px] text-rose-600"
                  >
                    إلغاء الكل
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {stationsByAdminRegion.map(([regionName, regStations]) => {
                  const selectedInReg = regStations.filter((s) =>
                    selectedIds.has(String(s.id))
                  ).length;
                  const allSelected = selectedInReg === regStations.length && regStations.length > 0;
                  return (
                    <button
                      key={regionName}
                      type="button"
                      onClick={() => toggleRegionStations(regStations)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1.5 ${
                        allSelected
                          ? "bg-noor-purple text-white border-noor-purple"
                          : selectedInReg > 0
                          ? "bg-purple-50 text-noor-purple border-purple-300"
                          : "bg-white text-slate-700 border-slate-200 hover:border-purple-200"
                      }`}
                    >
                      <span>{regionName}</span>
                      <span className="font-mono text-[10px] opacity-85" lang="en">
                        ({toEnglishDigits(selectedInReg)}/{toEnglishDigits(regStations.length)})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* البحث في المحطات الفردية */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={stationSearch}
                  onChange={(e) => setStationSearch(e.target.value)}
                  placeholder="ابحث باسم المحطة أو الكود أو المدينة..."
                  className="h-10 pr-9 text-xs rounded-xl"
                />
              </div>

              <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                {filteredModalStations.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    لا توجد محطات مطابقة للبحث
                  </div>
                ) : (
                  filteredModalStations.slice(0, 200).map((s) => {
                    const idStr = String(s.id);
                    const checked = selectedIds.has(idStr);
                    const code = (s as any).station_code;
                    return (
                      <button
                        key={idStr}
                        type="button"
                        onClick={() => toggleStation(idStr)}
                        className={`w-full text-right px-3 py-2.5 text-xs flex items-center justify-between gap-2 transition-colors ${
                          checked ? "bg-purple-50/70" : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {checked ? (
                            <CheckSquare className="h-4 w-4 text-noor-purple shrink-0" />
                          ) : (
                            <Square className="h-4 w-4 text-slate-300 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              {code ? (
                                <span className="font-mono text-noor-orange ml-1.5" lang="en">
                                  [{toEnglishDigits(code)}]
                                </span>
                              ) : null}
                              {s.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {s.administrative_region ? `${s.administrative_region} • ` : ""}
                              {s.region}
                            </div>
                          </div>
                        </div>
                        {s.operation_type && (
                          <Badge variant="outline" className="text-[10px] shrink-0">
                            {s.operation_type}
                          </Badge>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="bg-white border-t border-slate-200 px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <span className="text-xs text-slate-500 font-mono" lang="en">
              المحطات المحددة: <strong className="text-noor-purple">{toEnglishDigits(selectedIds.size)}</strong>
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditingInspector(null)}
                disabled={isSaving}
                className="h-9 text-xs rounded-xl"
              >
                إلغاء
              </Button>
              <Button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="h-9 px-4 text-xs rounded-xl bg-gradient-to-r from-noor-purple to-noor-orange text-white font-bold gap-1.5"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>جاري الحفظ...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>حفظ التوزيع</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default InspectorAssignmentsPanel;
