import { compressMonitoringPhoto } from "./imageCompressor";
import {
  FieldFindingRecord,
  FieldInspectionRecord,
  InspectorAssignmentRecord,
  InspectorProfile,
  MonitoringProvider,
  PreContractEvaluationRecord,
} from "./types";

/**
 * مزوّد جاهز للاتصال بـ IIS Web API + SQL Server عبر DynDNS لاحقاً
 * يفعّل بضبط VITE_MONITORING_BACKEND=iis و VITE_IIS_API_BASE_URL=https://your-host.dyndns.org/api
 */
const getBaseUrl = () => (import.meta.env.VITE_IIS_API_BASE_URL || "").replace(/\/$/, "");

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const baseUrl = getBaseUrl();
  if (!baseUrl) {
    throw new Error("VITE_IIS_API_BASE_URL is not configured");
  }
  const token = typeof window !== "undefined" ? localStorage.getItem("noor_iis_token") : null;
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    throw new Error(`IIS API Error (${res.status}): ${await res.text()}`);
  }
  return res.json() as Promise<T>;
}

export const iisApiMonitoringProvider: MonitoringProvider = {
  listInspections: () => apiRequest<FieldInspectionRecord[]>("/monitoring/inspections"),
  createInspection: (payload) =>
    apiRequest<FieldInspectionRecord>("/monitoring/inspections", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateInspectionApproval: (id, status, approverSignature) =>
    apiRequest<void>(`/monitoring/inspections/${id}/approval`, {
      method: "PATCH",
      body: JSON.stringify({ status, approverSignature }),
    }),
  listFindings: () => apiRequest<FieldFindingRecord[]>("/monitoring/findings"),
  updateFindingStatus: (id, closureStatus) =>
    apiRequest<void>(`/monitoring/findings/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ closureStatus }),
    }),
  listPreContractEvaluations: () =>
    apiRequest<PreContractEvaluationRecord[]>("/monitoring/pre-contract"),
  createPreContractEvaluation: (payload) =>
    apiRequest<PreContractEvaluationRecord>("/monitoring/pre-contract", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updatePreContractEvaluation: (id, updates) =>
    apiRequest<PreContractEvaluationRecord>(`/monitoring/pre-contract/${id}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    }),
  promotePreContractToStation: (evaluationId) =>
    apiRequest<string>(`/monitoring/pre-contract/${evaluationId}/promote`, {
      method: "POST",
    }),
  listInspectors: () => apiRequest<InspectorProfile[]>("/monitoring/inspectors"),
  listInspectorAssignments: (inspectorId) =>
    apiRequest<InspectorAssignmentRecord[]>(
      inspectorId
        ? `/monitoring/assignments?inspectorId=${encodeURIComponent(inspectorId)}`
        : "/monitoring/assignments"
    ),
  assignStationsToInspector: (inspectorId, stationIds) =>
    apiRequest<void>(`/monitoring/assignments/${inspectorId}`, {
      method: "PUT",
      body: JSON.stringify({ stationIds }),
    }),
  async uploadEvidencePhoto(file, folder) {
    const compressed = await compressMonitoringPhoto(file);
    const formData = new FormData();
    formData.append("file", compressed, `evidence.${compressed.type === "image/webp" ? "webp" : "jpg"}`);
    formData.append("folder", folder);

    const baseUrl = getBaseUrl();
    const token = typeof window !== "undefined" ? localStorage.getItem("noor_iis_token") : null;
    const res = await fetch(`${baseUrl}/monitoring/upload`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });
    if (!res.ok) throw new Error(`IIS Upload Error: ${res.status}`);
    const data = await res.json();
    return data.url as string;
  },
};
