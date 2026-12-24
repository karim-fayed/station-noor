import { FieldAnswerEntry, InspectionResultValue } from "@/constants/fieldMonitoringTemplates";

export interface PumpInventoryItem {
  pumpNumber: number;
  canopyLocation: string;
  products: string;
  nozzlesCount: number;
  brandModel: string;
  installYear: string;
  status: "تعمل" | "معطلة";
  notes?: string;
}

export interface TankInventoryItem {
  tankNumber: number;
  product: string;
  capacityLiters: number;
  tankType: "تحت الأرض" | "فوق الأرض";
  status: "سليم" | "يحتاج صيانة" | "معطل";
  notes?: string;
}

export interface LicensesSummary {
  baladyNo?: string;
  baladyExpiry?: string;
  energyNo?: string;
  energyExpiry?: string;
  civilDefenseNo?: string;
  civilDefenseExpiry?: string;
  taqyeesNo?: string;
  taqyeesExpiry?: string;
}

export interface FieldInspectionRecord {
  id: string;
  station_id: string;
  station_name?: string;
  station_region?: string;
  inspector_id?: string | null;
  inspector_name: string;
  visit_type: "periodic" | "surprise" | "follow_up" | "reopen";
  station_category: string;
  operation_type?: string | null;
  visit_date: string;
  compliance_rate: number;
  total_applicable: number;
  compliant_count: number;
  non_compliant_count: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  licenses_json: LicensesSummary;
  answers_json: Record<number, FieldAnswerEntry>;
  summary_notes?: string;
  inspector_signature?: string;
  approver_signature?: string;
  approval_status: "submitted" | "supervisor_approved" | "approved" | "rejected";
  gps_lat?: number | null;
  gps_lng?: number | null;
  created_at?: string;
}

export interface FieldFindingRecord {
  id: string;
  inspection_id: string;
  station_id: string;
  station_name?: string;
  item_number: number;
  section: string;
  item_title: string;
  severity: string;
  evidence_note?: string;
  photo_url?: string;
  corrective_deadline?: string;
  responsible_party?: string;
  due_date?: string;
  closure_status: "open" | "in_progress" | "closed";
  closed_at?: string | null;
  created_at?: string;
}

export interface PreContractEvaluationRecord {
  id: string;
  candidate_name: string;
  administrative_region?: string;
  region: string;
  sub_region?: string;
  latitude?: number | null;
  longitude?: number | null;
  station_category: string;
  operator_name?: string;
  operator_cr?: string;
  evaluator_id?: string | null;
  evaluator_name: string;
  visit_date: string;
  station_weighted_score: number;
  operator_score: number;
  blockers_count: number;
  conditions_count: number;
  rehab_count: number;
  auto_decision: "eligible" | "conditional" | "rejected" | "pending";
  final_recommendation?: string;
  estimated_rehab_cost?: number | null;
  estimated_rehab_days?: number | null;
  equipment_json: {
    pumps: PumpInventoryItem[];
    tanks: TankInventoryItem[];
    sitePlan?: Record<string, any>;
    siteRepName?: string;
  };
  operator_eval_json: Record<string, number>;
  answers_json: Record<number, { result: InspectionResultValue; note?: string }>;
  evaluator_signature?: string;
  promoted_station_id?: string | null;
  created_at?: string;
}

export interface InspectorProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
}

export interface InspectorAssignmentRecord {
  id: string;
  inspector_id: string;
  station_id: string;
  assigned_by?: string | null;
  created_at?: string;
}

export interface MonitoringProvider {
  listInspections(): Promise<FieldInspectionRecord[]>;
  createInspection(
    payload: Omit<FieldInspectionRecord, "id" | "created_at">
  ): Promise<FieldInspectionRecord>;
  updateInspectionApproval(
    id: string,
    status: FieldInspectionRecord["approval_status"],
    approverSignature?: string
  ): Promise<void>;
  listFindings(): Promise<FieldFindingRecord[]>;
  updateFindingStatus(
    id: string,
    closureStatus: FieldFindingRecord["closure_status"]
  ): Promise<void>;
  listPreContractEvaluations(): Promise<PreContractEvaluationRecord[]>;
  createPreContractEvaluation(
    payload: Omit<PreContractEvaluationRecord, "id" | "created_at">
  ): Promise<PreContractEvaluationRecord>;
  updatePreContractEvaluation(
    id: string,
    updates: Partial<
      Pick<
        PreContractEvaluationRecord,
        | "operator_eval_json"
        | "operator_score"
        | "auto_decision"
        | "final_recommendation"
        | "estimated_rehab_cost"
        | "estimated_rehab_days"
      >
    >
  ): Promise<PreContractEvaluationRecord>;
  promotePreContractToStation(evaluationId: string): Promise<string>;
  listInspectors(): Promise<InspectorProfile[]>;
  listInspectorAssignments(inspectorId?: string): Promise<InspectorAssignmentRecord[]>;
  assignStationsToInspector(inspectorId: string, stationIds: string[]): Promise<void>;
  uploadEvidencePhoto(file: File, folder: string): Promise<string>;
}
