import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"
import { useLanguage } from "@/i18n/LanguageContext"
import { CheckCircle2, AlertCircle, AlertTriangle, Info as InfoIcon } from "lucide-react"

export function Toaster() {
  const { toasts } = useToast()
  const { language } = useLanguage()
  const isRTL = language === "ar"

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, variant, ...props }) {
        const Icon = variant === "success"
          ? CheckCircle2
          : variant === "destructive"
            ? AlertCircle
            : variant === "warning"
              ? AlertTriangle
              : variant === "info"
                ? InfoIcon
                : null

        const iconColor = variant === "success"
          ? "text-emerald-500"
          : variant === "destructive"
            ? "text-red-500"
            : variant === "warning"
              ? "text-amber-500"
              : variant === "info"
                ? "text-blue-500"
                : "text-noor-purple"

        return (
          <Toast key={id} variant={variant} {...props} className="group">
            <div className="flex gap-3 w-full items-start">
              {Icon && <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${iconColor}`} />}
              <div className="grid gap-1 flex-1">
                {title && <ToastTitle className="text-sm font-bold">{title}</ToastTitle>}
                {description && (
                  <ToastDescription className="text-xs opacity-90">{description}</ToastDescription>
                )}
              </div>
            </div>
            {action}
            <ToastClose />
          </Toast>
        )
      })}
      {/* Desktop: Top-Corners (RTL Aware), Mobile: Top-Center */}
      <ToastViewport
        className={`fixed z-[100] p-4 flex flex-col gap-3 w-full md:max-w-[400px] 
          top-0 left-1/2 -translate-x-1/2 items-center sm:items-stretch
          ${isRTL
            ? "md:top-4 md:right-4 md:left-auto md:translate-x-0"
            : "md:top-4 md:left-4 md:right-auto md:translate-x-0"
          }`}
      />
    </ToastProvider>
  )
}
