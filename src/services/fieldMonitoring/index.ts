import { supabaseMonitoringProvider } from "./supabaseProvider";
import { iisApiMonitoringProvider } from "./iisApiProvider";
import { MonitoringProvider } from "./types";

export * from "./types";
export { compressMonitoringPhoto } from "./imageCompressor";

/**
 * نقطة الدخول الموحدة لنظام الرقابة الميدانية وتقييم الامتياز:
 * تعمل حالياً على Supabase، وتتحول إلى SQL Server / IIS API عبر متغير VITE_MONITORING_BACKEND=iis
 */
export const fieldMonitoringService: MonitoringProvider =
  import.meta.env.VITE_MONITORING_BACKEND === "iis"
    ? iisApiMonitoringProvider
    : supabaseMonitoringProvider;
