export type OperationType = "COCO" | "Franchise" | "Partners";
export type OperationStatus = "Operated" | "Under Construction" | "Under Licensing" | "Suspended";

export interface StationFieldOption<T extends string> {
  value: T;
  labelAr: string;
  labelEn: string;
  fullLabelAr: string;
  color: string;
  badgeClass: string;
  dotClass: string;
}

export const OPERATION_TYPE_OPTIONS: StationFieldOption<OperationType>[] = [
  {
    value: "COCO",
    labelAr: "تشغيل ذاتي (COCO)",
    labelEn: "COCO",
    fullLabelAr: "تشغيل ذاتي (COCO)",
    color: "#50266F",
    badgeClass: "bg-purple-100 text-[#50266F] border-purple-200 hover:bg-purple-100",
    dotClass: "bg-[#50266F]",
  },
  {
    value: "Franchise",
    labelAr: "امتياز تجاري (Franchise)",
    labelEn: "Franchise",
    fullLabelAr: "امتياز تجاري (Franchise)",
    color: "#F17B21",
    badgeClass: "bg-orange-100 text-[#c2590a] border-orange-200 hover:bg-orange-100",
    dotClass: "bg-[#F17B21]",
  },
  {
    value: "Partners",
    labelAr: "شركاء (Partners)",
    labelEn: "Partners",
    fullLabelAr: "شركاء (Partners)",
    color: "#0ea5e9",
    badgeClass: "bg-sky-100 text-sky-700 border-sky-200 hover:bg-sky-100",
    dotClass: "bg-sky-500",
  },
];

export const OPERATION_STATUS_OPTIONS: StationFieldOption<OperationStatus>[] = [
  {
    value: "Operated",
    labelAr: "تعمل (Operated)",
    labelEn: "Operated",
    fullLabelAr: "تعمل (Operated)",
    color: "#10b981",
    badgeClass: "bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
    dotClass: "bg-emerald-500",
  },
  {
    value: "Under Construction",
    labelAr: "تحت الإنشاء (Under Construction)",
    labelEn: "Under Construction",
    fullLabelAr: "تحت الإنشاء (Under Construction)",
    color: "#f59e0b",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100",
    dotClass: "bg-amber-500",
  },
  {
    value: "Under Licensing",
    labelAr: "تحت الترخيص (Under Licensing)",
    labelEn: "Under Licensing",
    fullLabelAr: "تحت الترخيص (Under Licensing)",
    color: "#3b82f6",
    badgeClass: "bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-100",
    dotClass: "bg-blue-500",
  },
  {
    value: "Suspended",
    labelAr: "موقوف (Suspended)",
    labelEn: "Suspended",
    fullLabelAr: "موقوف (Suspended)",
    color: "#ef4444",
    badgeClass: "bg-red-100 text-red-700 border-red-200 hover:bg-red-100",
    dotClass: "bg-red-500",
  },
];

export function parseStationAdditionalInfo(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === "object") return raw as Record<string, unknown>;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
    } catch {
      return { text: raw };
    }
  }
  return {};
}

export function normalizeOperationType(
  raw: unknown,
  additionalInfo?: unknown
): OperationType | null {
  const info = parseStationAdditionalInfo(additionalInfo);
  const candidate = String(
    raw ?? info.operation_type ?? info.operationType ?? info.ownership_type ?? info.type ?? ""
  )
    .trim()
    .toLowerCase();

  if (!candidate) return null;
  if (candidate.includes("coco") || candidate.includes("ذاتي") || candidate.includes("company")) {
    return "COCO";
  }
  if (
    candidate.includes("franchise") ||
    candidate.includes("امتياز") ||
    candidate.includes("فرنشايز")
  ) {
    return "Franchise";
  }
  if (candidate.includes("partner") || candidate.includes("شركاء") || candidate.includes("شريك")) {
    return "Partners";
  }
  return null;
}

export function normalizeOperationStatus(
  raw: unknown,
  additionalInfo?: unknown
): OperationStatus | null {
  const info = parseStationAdditionalInfo(additionalInfo);
  const candidate = String(raw ?? info.operation_status ?? info.operationStatus ?? "")
    .trim()
    .toLowerCase();

  if (!candidate) return null;
  if (
    candidate === "operated" ||
    candidate === "active" ||
    candidate === "open" ||
    candidate.includes("تعمل") ||
    candidate.includes("تشغيل") ||
    candidate.includes("مفتوح")
  ) {
    return "Operated";
  }
  if (
    candidate.includes("construction") ||
    candidate.includes("إنشاء") ||
    candidate.includes("انشاء") ||
    candidate.includes("تأسيس")
  ) {
    return "Under Construction";
  }
  if (
    candidate.includes("licens") ||
    candidate.includes("ترخيص") ||
    candidate.includes("تراخيص") ||
    candidate.includes("موافق")
  ) {
    return "Under Licensing";
  }
  if (
    candidate.includes("suspend") ||
    candidate.includes("stop") ||
    candidate.includes("inactive") ||
    candidate.includes("موقوف") ||
    candidate.includes("متوقف") ||
    candidate.includes("معطل")
  ) {
    return "Suspended";
  }
  return null;
}

export function getOperationTypeMeta(
  value: unknown,
  additionalInfo?: unknown
): StationFieldOption<OperationType> | null {
  const normalized = normalizeOperationType(value, additionalInfo);
  if (!normalized) return null;
  return OPERATION_TYPE_OPTIONS.find((o) => o.value === normalized) ?? null;
}

export function getOperationStatusMeta(
  value: unknown,
  additionalInfo?: unknown
): StationFieldOption<OperationStatus> | null {
  const normalized = normalizeOperationStatus(value, additionalInfo);
  if (!normalized) return null;
  return OPERATION_STATUS_OPTIONS.find((o) => o.value === normalized) ?? null;
}
