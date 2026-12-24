import { supabase } from "@/integrations/supabase/client";
import { FIELD_INSPECTION_ITEMS } from "@/constants/fieldMonitoringTemplates";
import { compressMonitoringPhoto } from "./imageCompressor";
import {
  FieldFindingRecord,
  FieldInspectionRecord,
  InspectorAssignmentRecord,
  InspectorProfile,
  MonitoringProvider,
  PreContractEvaluationRecord,
} from "./types";

const db = supabase as any;

export const supabaseMonitoringProvider: MonitoringProvider = {
  async listInspections() {
    const { data, error } = await db
      .from("field_inspections")
      .select("*, stations(name, region)")
      .order("visit_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) throw error;
    return (data || []).map((row: any) => ({
      ...row,
      station_name: row.stations?.name || row.station_name || "",
      station_region: row.stations?.region || row.station_region || "",
    }));
  },

  async createInspection(payload) {
    const { data, error } = await db
      .from("field_inspections")
      .insert([payload])
      .select()
      .single();

    if (error) throw error;

    // إنشاء صفوف متابعة للمخالفات فقط (CAPA) لتجنب تضخم قاعدة البيانات
    const findings: any[] = [];
    for (const item of FIELD_INSPECTION_ITEMS) {
      const ans = payload.answers_json?.[item.id];
      if (ans && ans.result === "غير مطابق") {
        findings.push({
          inspection_id: data.id,
          station_id: payload.station_id,
          item_number: item.id,
          section: item.section,
          item_title: item.title,
          severity: item.severity,
          evidence_note: ans.note || "",
          photo_url: ans.photoUrl || null,
          corrective_deadline: ans.deadline || item.suggestedDeadline || "",
          responsible_party: ans.responsible || "",
          closure_status: "open",
        });
      }
    }

    if (findings.length > 0) {
      const { error: fErr } = await db.from("field_monitoring_findings").insert(findings);
      if (fErr) console.warn("Failed to insert findings:", fErr);
    }

    return data as FieldInspectionRecord;
  },

  async updateInspectionApproval(id, status, approverSignature) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const updateObj: Record<string, any> = {
      approval_status: status,
      updated_at: new Date().toISOString(),
    };
    if (approverSignature) updateObj.approver_signature = approverSignature;
    if (status === "approved") {
      updateObj.approved_by = user?.id || null;
      updateObj.approved_at = new Date().toISOString();
    }

    const { error } = await db.from("field_inspections").update(updateObj).eq("id", id);
    if (error) throw error;
  },

  async listFindings() {
    const { data, error } = await db
      .from("field_monitoring_findings")
      .select("*, stations(name)")
      .order("created_at", { ascending: false })
      .limit(300);

    if (error) throw error;
    return (data || []).map((row: any) => ({
      ...row,
      station_name: row.stations?.name || "",
    })) as FieldFindingRecord[];
  },

  async updateFindingStatus(id, closureStatus) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const updateObj: Record<string, any> = {
      closure_status: closureStatus,
    };
    if (closureStatus === "closed") {
      updateObj.closed_at = new Date().toISOString();
      updateObj.closed_by = user?.id || null;
    }

    const { error } = await db
      .from("field_monitoring_findings")
      .update(updateObj)
      .eq("id", id);
    if (error) throw error;
  },

  async listPreContractEvaluations() {
    const { data, error } = await db
      .from("pre_contract_evaluations")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) throw error;
    return (data || []) as PreContractEvaluationRecord[];
  },

  async createPreContractEvaluation(payload) {
    const { data, error } = await db
      .from("pre_contract_evaluations")
      .insert([payload])
      .select()
      .single();

    if (error) throw error;
    return data as PreContractEvaluationRecord;
  },

  async updatePreContractEvaluation(id, updates) {
    const { data, error } = await db
      .from("pre_contract_evaluations")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as PreContractEvaluationRecord;
  },

  async promotePreContractToStation(evaluationId) {
    const { data: evalRow, error: fetchErr } = await db
      .from("pre_contract_evaluations")
      .select("*")
      .eq("id", evaluationId)
      .single();

    if (fetchErr || !evalRow) throw fetchErr || new Error("Evaluation not found");
    if (evalRow.promoted_station_id) return evalRow.promoted_station_id;

    const newStationPayload: Record<string, any> = {
      name: evalRow.candidate_name,
      administrative_region: evalRow.administrative_region || null,
      region: evalRow.region,
      sub_region: evalRow.sub_region || evalRow.region,
      latitude: evalRow.latitude || 24.7136,
      longitude: evalRow.longitude || 46.6753,
      operation_type: "Franchise",
      status: "Under Licensing",
      additional_info: `مضافة من تقييم الامتياز (${evalRow.station_weighted_score}%)`,
    };

    const { data: createdStation, error: stErr } = await db
      .from("stations")
      .insert([newStationPayload])
      .select("id")
      .single();

    if (stErr || !createdStation) throw stErr || new Error("Failed to create station");

    await db
      .from("pre_contract_evaluations")
      .update({ promoted_station_id: createdStation.id, updated_at: new Date().toISOString() })
      .eq("id", evaluationId);

    return createdStation.id as string;
  },

  async listInspectors() {
    const { data, error } = await db
      .from("admin_users")
      .select("id, name, email, role, permissions")
      .order("name", { ascending: true });

    if (error) throw error;
    return ((data || []) as any[])
      .filter(
        (u) =>
          u.role === "inspector" ||
          (Array.isArray(u.permissions) && u.permissions.includes("conduct_inspection"))
      )
      .map((u) => ({
        id: String(u.id),
        name: u.name || u.email || "مراقب",
        email: u.email || "",
        role: u.role || "inspector",
        permissions: Array.isArray(u.permissions) ? u.permissions : [],
      })) as InspectorProfile[];
  },

  async listInspectorAssignments(inspectorId) {
    let query = db
      .from("inspector_station_assignments")
      .select("*")
      .order("created_at", { ascending: false });

    if (inspectorId) {
      query = query.eq("inspector_id", inspectorId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as InspectorAssignmentRecord[];
  },

  async assignStationsToInspector(inspectorId, stationIds) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error: delErr } = await db
      .from("inspector_station_assignments")
      .delete()
      .eq("inspector_id", inspectorId);

    if (delErr) throw delErr;

    const uniqueIds = Array.from(new Set(stationIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;

    const chunkSize = 500;
    for (let i = 0; i < uniqueIds.length; i += chunkSize) {
      const chunk = uniqueIds.slice(i, i + chunkSize).map((stationId) => ({
        inspector_id: inspectorId,
        station_id: stationId,
        assigned_by: user?.id || null,
      }));
      const { error: insErr } = await db.from("inspector_station_assignments").insert(chunk);
      if (insErr) throw insErr;
    }
  },

  async uploadEvidencePhoto(file, folder) {
    const compressed = await compressMonitoringPhoto(file);
    const ext = compressed.type === "image/webp" ? "webp" : "jpg";
    const filePath = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error } = await supabase.storage
      .from("field-monitoring-evidence")
      .upload(filePath, compressed, { contentType: compressed.type, upsert: false });

    if (error) throw error;

    const { data } = await supabase.storage
      .from("field-monitoring-evidence")
      .createSignedUrl(filePath, 60 * 60 * 24 * 30);

    return data?.signedUrl || filePath;
  },
};
