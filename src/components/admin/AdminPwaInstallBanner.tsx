import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, Smartphone, Share, PlusSquare, ChevronDown, ChevronUp } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

declare global {
  interface Window {
    __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
  }
}

/**
 * Switches the document manifest to `/admin-manifest.json` while on admin pages
 * and registers the lightweight `/admin-sw.js` service worker for PWA installability.
 */
export function useAdminPwaConfig() {
  useEffect(() => {
    const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const prevHref = manifestLink?.getAttribute("href") || "/manifest.json";
    if (manifestLink) {
      manifestLink.setAttribute("href", "/admin-manifest.json");
    }

    let appleTitleMeta = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
    const createdMeta = !appleTitleMeta;
    const prevTitle = appleTitleMeta?.getAttribute("content") || "";
    if (!appleTitleMeta) {
      appleTitleMeta = document.createElement("meta");
      appleTitleMeta.name = "apple-mobile-web-app-title";
      document.head.appendChild(appleTitleMeta);
    }
    appleTitleMeta.content = "رقابة نور خوي";

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/admin-sw.js", { scope: "/" }).catch(() => {
        // Ignore registration errors in unsupported environments
      });
    }

    return () => {
      if (manifestLink) {
        manifestLink.setAttribute("href", prevHref);
      }
      if (createdMeta && appleTitleMeta?.parentNode) {
        appleTitleMeta.parentNode.removeChild(appleTitleMeta);
      } else if (appleTitleMeta) {
        appleTitleMeta.content = prevTitle;
      }
    };
  }, []);
}

const AdminPwaInstallBanner: React.FC = () => {
  useAdminPwaConfig();
  const { language } = useLanguage();
  const isAr = language === "ar";

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showManualSteps, setShowManualSteps] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent || "";
    const iosDevice = /iPad|iPhone|iPod/i.test(ua) && !(window as Window & { MSStream?: unknown }).MSStream;
    setIsIOS(iosDevice);

    if (window.__deferredPwaPrompt) {
      setDeferredPrompt(window.__deferredPwaPrompt);
    }

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      window.__deferredPwaPrompt = e as BeforeInstallPromptEvent;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      window.__deferredPwaPrompt = null;
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    const promptEvent = deferredPrompt || window.__deferredPwaPrompt;
    if (promptEvent) {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
      }
      window.__deferredPwaPrompt = null;
      setDeferredPrompt(null);
    } else {
      setShowManualSteps((prev) => !prev);
    }
  };

  return (
    <div
      className="mt-4 rounded-xl border border-white/20 bg-white/10 backdrop-blur-md p-3.5 text-white space-y-2.5"
      dir={isAr ? "rtl" : "ltr"}
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-noor-purple to-noor-orange flex items-center justify-center shrink-0 shadow-sm">
            <Smartphone className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">
              {isAr ? "تثبيت النظام كتطبيق على الجوال" : "Install as Mobile App"}
            </p>
            <p className="text-[11px] text-white/75 truncate">
              {isAr ? "وصول سريع لإدارة المحطات والرقابة الميدانية" : "Quick access to stations & field monitoring"}
            </p>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={handleInstallClick}
          className="h-8 px-3 text-xs font-bold bg-gradient-to-r from-noor-orange to-amber-500 hover:opacity-95 text-white rounded-lg shrink-0 shadow-sm"
        >
          <Download className="w-3.5 h-3.5 ml-1" />
          <span>{isAr ? "تثبيت الآن" : "Install Now"}</span>
          {!deferredPrompt && !isIOS && (
            showManualSteps ? (
              <ChevronUp className="w-3.5 h-3.5 mr-1" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 mr-1" />
            )
          )}
        </Button>
      </div>

      {(showManualSteps || isIOS) && !deferredPrompt && (
        <div className="pt-2 border-t border-white/15 text-[11px] text-white/90 space-y-1.5 leading-relaxed">
          {isIOS ? (
            <>
              <p className="flex items-center gap-1.5">
                <Share className="w-3.5 h-3.5 text-noor-orange shrink-0" />
                <span>
                  {isAr
                    ? "1. افتح الصفحة في متصفح Safari واضغط على زر المشاركة (Share) بالأسفل."
                    : "1. Open in Safari and tap the Share button at the bottom."}
                </span>
              </p>
              <p className="flex items-center gap-1.5">
                <PlusSquare className="w-3.5 h-3.5 text-noor-orange shrink-0" />
                <span>
                  {isAr
                    ? "2. اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen) ثم اضغط «إضافة»."
                    : "2. Select 'Add to Home Screen' and tap 'Add'."}
                </span>
              </p>
            </>
          ) : (
            <p>
              {isAr
                ? "في متصفح الجوال: افتح قائمة المتصفح (⋮ أو ≡) واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»."
                : "In your mobile browser: open the menu (⋮) and tap 'Install app' or 'Add to Home screen'."}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminPwaInstallBanner;
