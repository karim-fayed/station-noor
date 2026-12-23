/**
 * شريط التوجيه والملاحة الحية (Live Navigation HUD Overlay)
 * يعرض إرشادات التوجه اللحظية، والمسافة المتبقية للمحطة المستهدفة، وزر الوصول السريع
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Navigation,
  MapPin,
  ExternalLink,
  X,
  CheckCircle2,
  Clock,
  Compass
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { navigationGeofenceService, NavigationState } from '@/services/navigationGeofenceService';
import { useLanguage } from '@/i18n/LanguageContext';

interface LiveNavigationOverlayProps {
  onArrivalTrigger?: () => void;
}

export const LiveNavigationOverlay: React.FC<LiveNavigationOverlayProps> = ({ onArrivalTrigger }) => {
  const [navState, setNavState] = useState<NavigationState>(navigationGeofenceService.getState());
  const { language } = useLanguage();
  const isAr = language === 'ar';

  useEffect(() => {
    const unsubscribe = navigationGeofenceService.subscribe((state) => {
      setNavState(state);
    });
    return unsubscribe;
  }, []);

  if (!navState.isNavigating || !navState.targetStation || navState.hasArrived) {
    return null;
  }

  const { targetStation, distanceMeters } = navState;

  const formatRemainingDistance = () => {
    if (distanceMeters === null) return isAr ? 'جاري تحديد المسافة...' : 'Calculating distance...';
    if (distanceMeters >= 1000) {
      return `${(distanceMeters / 1000).toFixed(1)} ${isAr ? 'كم' : 'km'}`;
    }
    return `${distanceMeters} ${isAr ? 'متر' : 'meters'}`;
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-6 sm:w-96 z-40 pointer-events-auto"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div className="bg-slate-900/95 text-white backdrop-blur-md p-4 rounded-2xl border border-purple-500/30 shadow-2xl space-y-3 ring-1 ring-purple-500/20">
          {/* Top Bar: Station Name & Close */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex h-3 w-3 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {isAr ? 'جاري التوجيه إلى المحطة' : 'Navigating to Station'}
                </p>
                <h4 className="font-bold text-sm text-white truncate">{targetStation.name}</h4>
              </div>
            </div>

            <button
              onClick={() => navigationGeofenceService.stopNavigation()}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title={isAr ? 'إلغاء التوجيه' : 'Cancel Navigation'}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Distance and ETA */}
          <div className="flex items-center justify-between p-2.5 bg-slate-800/80 rounded-xl border border-slate-700/60">
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-noor-orange animate-spin-slow" style={{ animationDuration: '15s' }} />
              <div>
                <span className="text-[10px] text-slate-400 block font-medium">
                  {isAr ? 'المسافة المتبقية' : 'Distance Remaining'}
                </span>
                <span className="font-black text-sm text-emerald-400 font-mono">
                  {formatRemainingDistance()}
                </span>
              </div>
            </div>

            <span className="text-[10px] text-purple-300 font-bold bg-purple-500/20 px-2 py-0.5 rounded-full border border-purple-400/20">
              {isAr ? 'نظام GPS مباشر' : 'Live GPS'}
            </span>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigationGeofenceService.openExternalGoogleMaps(targetStation)}
              className="bg-slate-800/80 hover:bg-slate-700 text-white border-slate-700 rounded-xl h-9 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="h-3.5 w-3.5 text-blue-400" />
              <span>{isAr ? 'خرائط Google' : 'Google Maps'}</span>
            </Button>

            <Button
              size="sm"
              onClick={() => {
                if (onArrivalTrigger) onArrivalTrigger();
              }}
              className="bg-gradient-to-r from-noor-purple to-noor-orange hover:opacity-95 text-white rounded-xl h-9 text-xs font-bold shadow-xs flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{isAr ? 'وصلت للمحطة' : 'I Arrived'}</span>
            </Button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default LiveNavigationOverlay;
