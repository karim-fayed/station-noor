export type AdminRole = "owner" | "admin" | "viewer" | "inspector" | "user";

export type AdminTabId =
  | "management"
  | "field-monitoring"
  | "notifications"
  | "users-security"
  | "database"
  | "feedback"
  | "data-operations"
  | "messages"
  | "network-map";

export interface PermissionItem {
  id: string;
  labelAr: string;
  labelEn: string;
  isView?: boolean;
}

export interface PermissionGroup {
  groupAr: string;
  groupEn: string;
  tabId?: AdminTabId;
  permissions: PermissionItem[];
}

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    groupAr: "لوحة التحكم والمحطات",
    groupEn: "Dashboard & Stations",
    tabId: "management",
    permissions: [
      { id: "view_dashboard", labelAr: "عرض لوحة التحكم", labelEn: "View Dashboard", isView: true },
      { id: "view_stations", labelAr: "عرض جدول المحطات", labelEn: "View Stations", isView: true },
      { id: "add_station", labelAr: "إضافة محطة", labelEn: "Add Station" },
      { id: "edit_station", labelAr: "تعديل محطة", labelEn: "Edit Station" },
      { id: "delete_station", labelAr: "حذف محطة", labelEn: "Delete Station" },
    ],
  },
  {
    groupAr: "المناطق والمدن",
    groupEn: "Regions & Cities",
    tabId: "management",
    permissions: [
      { id: "view_regions", labelAr: "عرض المناطق", labelEn: "View Regions", isView: true },
      { id: "add_region", labelAr: "إضافة منطقة", labelEn: "Add Region" },
      { id: "edit_region", labelAr: "تعديل منطقة", labelEn: "Edit Region" },
      { id: "delete_region", labelAr: "حذف منطقة", labelEn: "Delete Region" },
    ],
  },
  {
    groupAr: "خريطة الشبكة (GIS)",
    groupEn: "Network Map (GIS)",
    tabId: "network-map",
    permissions: [
      { id: "view_network_map", labelAr: "عرض خريطة الشبكة", labelEn: "View Network Map", isView: true },
    ],
  },
  {
    groupAr: "الإشعارات",
    groupEn: "Notifications",
    tabId: "notifications",
    permissions: [
      { id: "view_notifications", labelAr: "عرض الإشعارات", labelEn: "View Notifications", isView: true },
      { id: "send_notification", labelAr: "إرسال إشعار", labelEn: "Send Notification" },
      { id: "delete_notification", labelAr: "حذف إشعار", labelEn: "Delete Notification" },
    ],
  },
  {
    groupAr: "المستخدمين والأمان",
    groupEn: "Users & Security",
    tabId: "users-security",
    permissions: [
      { id: "view_users", labelAr: "عرض المستخدمين", labelEn: "View Users", isView: true },
      { id: "add_user", labelAr: "إضافة مستخدم", labelEn: "Add User" },
      { id: "edit_user", labelAr: "تعديل مستخدم", labelEn: "Edit User" },
      { id: "delete_user", labelAr: "حذف مستخدم", labelEn: "Delete User" },
    ],
  },
  {
    groupAr: "قواعد البيانات والاستيراد",
    groupEn: "Database & Import",
    tabId: "database",
    permissions: [
      { id: "view_database", labelAr: "عرض قواعد البيانات", labelEn: "View Database", isView: true },
    ],
  },
  {
    groupAr: "بلاغات وتقييمات المحطات",
    groupEn: "Feedbacks & GPS Reports",
    tabId: "feedback",
    permissions: [
      { id: "view_feedbacks", labelAr: "عرض البلاغات والتقييمات", labelEn: "View Feedbacks", isView: true },
      { id: "delete_feedback", labelAr: "حذف أو معالجة بلاغ", labelEn: "Manage / Delete Feedback" },
    ],
  },
  {
    groupAr: "النظام والبيانات",
    groupEn: "System & Data",
    tabId: "data-operations",
    permissions: [
      { id: "view_system_data", labelAr: "عرض النظام والبيانات", labelEn: "View System & Data", isView: true },
    ],
  },
  {
    groupAr: "الرقابة الميدانية وتقييم الامتياز",
    groupEn: "Field Monitoring & Franchise Eval",
    tabId: "field-monitoring",
    permissions: [
      { id: "view_field_monitoring", labelAr: "عرض الرقابة الميدانية", labelEn: "View Field Monitoring", isView: true },
      { id: "conduct_inspection", labelAr: "تنفيذ زيارة ميدانية / تقييم", labelEn: "Conduct Inspection" },
      { id: "approve_inspection", labelAr: "اعتماد الزيارات وإغلاق المخالفات", labelEn: "Approve & Close Findings" },
    ],
  },
  {
    groupAr: "الرسائل",
    groupEn: "Contact Messages",
    tabId: "messages",
    permissions: [
      { id: "view_messages", labelAr: "عرض الرسائل", labelEn: "View Messages", isView: true },
      { id: "reply_message", labelAr: "الرد على رسالة", labelEn: "Reply to Message" },
      { id: "archive_message", labelAr: "أرشفة رسالة", labelEn: "Archive Message" },
      { id: "delete_message", labelAr: "حذف رسالة", labelEn: "Delete Message" },
    ],
  },
];

export const ALL_VIEW_PERMISSION_IDS: string[] = PERMISSION_GROUPS.flatMap((g) =>
  g.permissions.filter((p) => p.isView || p.id.startsWith("view_")).map((p) => p.id)
);

// Backward-compatible legacy permission aliases
const PERMISSION_ALIASES: Record<string, string[]> = {
  view_notifications: ["notifications"],
  view_users: ["users"],
  view_database: ["database"],
  view_system_data: ["system_data"],
  view_messages: ["messages"],
  view_feedbacks: ["feedback", "feedbacks"],
  view_network_map: ["network_map"],
};

export function isReadOnlyRole(role?: string | null): boolean {
  return role === "viewer" || role === "user";
}

export function sanitizePermissionsForRole(role: string, permissions: string[]): string[] {
  if (role === "viewer") {
    return permissions.filter((p) => p.startsWith("view_"));
  }
  return permissions;
}

export function hasPermission(
  role: string | null | undefined,
  permissions: string[] | undefined,
  permissionId: string
): boolean {
  if (role === "owner") return true;

  // Read-only viewer can ONLY hold view_* permissions; all write permissions are strictly blocked
  if (isReadOnlyRole(role) && !permissionId.startsWith("view_")) {
    return false;
  }

  const list = permissions || [];
  if (list.includes(permissionId)) return true;

  const aliases = PERMISSION_ALIASES[permissionId];
  if (aliases && aliases.some((a) => list.includes(a))) return true;

  return false;
}

export function canAccessAdminTab(
  role: string | null | undefined,
  permissions: string[] | undefined,
  tabId: AdminTabId
): boolean {
  if (role === "owner") return true;
  if (!role || (role !== "admin" && role !== "viewer" && role !== "inspector")) return false;

  switch (tabId) {
    case "management":
      if (role === "inspector") return false;
      if (role === "viewer") {
        return (
          hasPermission(role, permissions, "view_stations") ||
          hasPermission(role, permissions, "view_regions") ||
          hasPermission(role, permissions, "view_dashboard")
        );
      }
      // Admins see management if they have view_stations, view_regions, view_dashboard, or station/region write perms
      return (
        hasPermission(role, permissions, "view_stations") ||
        hasPermission(role, permissions, "view_regions") ||
        hasPermission(role, permissions, "view_dashboard") ||
        hasPermission(role, permissions, "add_station") ||
        hasPermission(role, permissions, "edit_station")
      );
    case "field-monitoring":
      if (role === "inspector") return true;
      return (
        hasPermission(role, permissions, "view_field_monitoring") ||
        hasPermission(role, permissions, "conduct_inspection") ||
        hasPermission(role, permissions, "approve_inspection")
      );
    case "notifications":
      return hasPermission(role, permissions, "view_notifications");
    case "users-security":
      return hasPermission(role, permissions, "view_users");
    case "database":
      return hasPermission(role, permissions, "view_database");
    case "feedback":
      return hasPermission(role, permissions, "view_feedbacks");
    case "data-operations":
      return role === "owner";
    case "messages":
      return hasPermission(role, permissions, "view_messages");
    case "network-map":
      return hasPermission(role, permissions, "view_network_map");
    default:
      return false;
  }
}

export const ADMIN_TAB_ORDER: AdminTabId[] = [
  "management",
  "field-monitoring",
  "notifications",
  "users-security",
  "database",
  "feedback",
  "data-operations",
  "messages",
  "network-map",
];

export function getFirstAccessibleTab(
  role: string | null | undefined,
  permissions: string[] | undefined
): AdminTabId {
  for (const tab of ADMIN_TAB_ORDER) {
    if (canAccessAdminTab(role, permissions, tab)) {
      return tab;
    }
  }
  return "management";
}
