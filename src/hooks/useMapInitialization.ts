
import { useEffect, useRef, useState } from 'react';
import { getMapboxGL, initializeMapbox } from '@/utils/mapboxConfig';
import { useToast } from "@/hooks/use-toast";

// Detect if device is likely low performance
const detectLowPerformanceDevice = (): boolean => {
  // Check for various indicators of low-performance devices
  const isSlowCPU = navigator.hardwareConcurrency !== undefined && navigator.hardwareConcurrency <= 4;
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

  return isSlowCPU || isMobile;
};

// Detect browser type
const isSafari = (): boolean => /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
const isIOS = (): boolean => /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;

export const useMapInitialization = (language: 'ar' | 'en') => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const { toast } = useToast();
  const controlsAddedRef = useRef(false);

  // Initialize map with optimized settings
  useEffect(() => {
    if (map.current) return; // Avoid re-initialization

    let loadTimeout: NodeJS.Timeout;

    const initializeMap = async () => {
      console.log('🔄 بدء تهيئة الخريطة...');
      console.log('📍 عنصر الخريطة:', mapContainer.current ? 'موجود' : 'غير موجود');

      if (mapContainer.current) {
        // Center initially on Saudi Arabia
        const initialCenter: [number, number] = [45.079, 23.885]; // Center of Saudi Arabia
        const initialZoom = 5;

        console.log('🗺️ إعدادات الخريطة الأولية:', { center: initialCenter, zoom: initialZoom });

        // تهيئة Mapbox
        console.log('🔄 بدء تهيئة Mapbox...');
        try {
          const mapboxInitialized = await initializeMapbox();
          if (!mapboxInitialized) {
            console.error('❌ فشل في تهيئة Mapbox');
            toast({
              title: language === 'ar' ? 'خطأ في الخريطة' : 'Map Error',
              description: language === 'ar' ? 'فشل في تهيئة Mapbox. تحقق من مفتاح الوصول.' : 'Failed to initialize Mapbox. Check access token.',
              variant: 'destructive'
            });
            return;
          }

          // الحصول على Mapbox GL
          console.log('🔄 الحصول على Mapbox GL...');
          const mapboxgl = await getMapboxGL();
          if (!mapboxgl) {
            console.error('❌ فشل في الحصول على Mapbox GL');
            toast({
              title: language === 'ar' ? 'خطأ في الخريطة' : 'Map Error',
              description: language === 'ar' ? 'فشل في الحصول على Mapbox GL' : 'Failed to get Mapbox GL',
              variant: 'destructive'
            });
            return;
          }
          console.log('✅ تم الحصول على Mapbox GL بنجاح');

          try {
            // Check device capabilities
            const safari = isSafari();
            const iOS = isIOS();
            const lowPerformance = detectLowPerformanceDevice();

            // Create optimized map configuration
            console.log('⚙️ إنشاء إعدادات الخريطة...');
            const mapConfig: any = {
              container: mapContainer.current,
              style: 'mapbox://styles/mapbox/streets-v11', // Use stable v11 instead of v12
              center: initialCenter,
              zoom: initialZoom,
              attributionControl: false,
              // Performance optimizations
              fadeDuration: (iOS || safari) ? 0 : 300,
              preserveDrawingBuffer: iOS || safari,
              failIfMajorPerformanceCaveat: false, // Ensure map loads even on restricted devices
              antialias: !lowPerformance && !safari, // Safari often performs better with antialias off
              maxZoom: lowPerformance ? 16 : 18, // Lower max zoom for better performance
              minZoom: 3,
              renderWorldCopies: !lowPerformance, // Disable for low-performance devices
              localIdeographFontFamily: "'Noto Sans', 'Noto Sans Arabic', sans-serif",
              // Additional performance optimizations
              trackResize: true,
              boxZoom: !lowPerformance,
              dragRotate: !lowPerformance,
              pitchWithRotate: !lowPerformance,
              // Network optimizations
              collectResourceTiming: false,
              crossSourceCollisions: false,
              // Safari specific
              workerCount: (iOS || safari) ? 2 : undefined, // Limit workers on mobile Safari
            };

            // تفعيل إضافة النصوص العربية RTL في Mapbox لمنع تقطع وانعكاس أسماء المدن والشوارع
            try {
              if (
                typeof mapboxgl.getRTLTextPluginStatus === 'function' &&
                mapboxgl.getRTLTextPluginStatus() === 'unavailable'
              ) {
                mapboxgl.setRTLTextPlugin(
                  'https://api.mapbox.com/mapbox-gl-js/plugins/mapbox-gl-rtl-text/v0.2.3/mapbox-gl-rtl-text.js',
                  null,
                  true
                );
              }
            } catch (rtlError) {
              console.warn('⚠️ تعذر تحميل إضافة RTL للنصوص العربية:', rtlError);
            }

            // Initialize map with optimized settings
            console.log('🔄 إنشاء خريطة Mapbox...', mapConfig);
            map.current = new mapboxgl.Map(mapConfig);
            console.log('✅ تم إنشاء خريطة Mapbox بنجاح');

            // Add ResizeObserver to handle Safari/iOS fluid container sizes correctly
            if (typeof window !== 'undefined' && 'ResizeObserver' in window && mapContainer.current) {
              const resizeObserver = new ResizeObserver(() => {
                if (map.current) {
                  map.current.resize();
                }
              });
              resizeObserver.observe(mapContainer.current);
              (map.current as any)._resizeObserver = resizeObserver;
            }

            // Add a timeout to detect if map fails to load
            const startTimeout = () => {
              loadTimeout = setTimeout(() => {
                if (!mapLoaded) {
                  console.warn('⚠️ تحذير: الخريطة تستغرق وقتاً أطول من المتوقع في التحميل');
                  toast({
                    title: language === 'ar' ? 'تحميل بطيء' : 'Slow Loading',
                    description: language === 'ar' ? 'الخريطة تستغرق وقتاً أطول من المتوقع. يرجى الانتظار...' : 'Map is taking longer than expected. Please wait...',
                    variant: 'default'
                  });
                }
              }, 15000); // 15 seconds timeout
            };

            // Start timeout only once
            startTimeout();

            // Add essential event listeners with better error handling
            map.current.on('error', (e) => {
              console.error('❌ Mapbox error:', e);
              // Don't show toast for network errors as they're often temporary
              if (!e.error?.message?.includes('signal is aborted') &&
                !e.error?.message?.includes('Network Error')) {
                toast({
                  title: language === 'ar' ? 'خطأ في الخريطة' : 'Map Error',
                  description: language === 'ar' ? 'حدث خطأ في تحميل الخريطة' : 'An error occurred loading the map',
                  variant: 'destructive'
                });
              }
            });

            // Handle style loading errors
            map.current.on('styleimagemissing', (e) => {
              console.warn('Missing style image:', e.id);
            });

            // Handle source errors
            map.current.on('sourcedata', (e) => {
              if (e.isSourceLoaded && e.source && e.source.type === 'vector') {
                // Source loaded successfully
                console.log('Vector source loaded:', e.sourceId);
              }
            });

            // Defer adding controls until after map is loaded for faster initial render
            map.current.on('load', () => {
              console.log("✅ تم تحميل نمط الخريطة بالكامل");
              if (loadTimeout) clearTimeout(loadTimeout); // Clear the timeout since map loaded successfully
              setMapLoaded(true);

              // Add controls after map is loaded to improve initial load time
              if (!controlsAddedRef.current && map.current) {
                // Add minimal controls for better performance
                map.current.addControl(new mapboxgl.NavigationControl({
                  showCompass: !lowPerformance,
                  showZoom: true,
                  visualizePitch: !lowPerformance
                }), 'top-right');

                // Only add fullscreen control on desktop
                if (!iOS && !lowPerformance) {
                  map.current.addControl(new mapboxgl.FullscreenControl(), 'top-right');
                }

                // Add scale control
                map.current.addControl(new mapboxgl.ScaleControl({
                  maxWidth: 100,
                  unit: language === 'ar' ? 'metric' : 'imperial'
                }), 'bottom-right');

                controlsAddedRef.current = true;
              }

              // Welcome toast removed - using dedicated WelcomeMessage component instead
            });

            // Optimize Safari/iOS rendering
            if (iOS || safari) {
              // Trigger a repaint after any movement or zoom to ensure markers appear
              map.current.on('moveend', () => {
                map.current?.triggerRepaint();
              });

              // Increase repaint frequency during rendering for better visibility
              let lastRepaint = 0;
              map.current.on('render', () => {
                const now = Date.now();
                // Safari needs more frequent repaints during idle to ensure DOM markers sync
                if (map.current && now - lastRepaint > 500) {
                  lastRepaint = now;
                  map.current.triggerRepaint();
                }
              });
            }

          } catch (mapboxError) {
            console.error("❌ خطأ في تهيئة Mapbox:", mapboxError);
            toast({
              title: language === 'ar' ? 'خطأ في Mapbox' : 'Mapbox Error',
              description: language === 'ar' ? 'فشل في تهيئة Mapbox. تحقق من مفتاح الوصول.' : 'Failed to initialize Mapbox. Check access token.',
              variant: 'destructive'
            });
          }
        } catch (error) {
          console.error("❌ خطأ في تهيئة الخريطة:", error);
          toast({
            title: language === 'ar' ? 'خطأ في تحميل الخريطة' : 'Error loading map',
            description: language === 'ar' ? 'يرجى التحقق من الاتصال بالإنترنت وإعادة تحميل الصفحة' : 'Please check your internet connection and refresh the page',
            variant: 'destructive'
          });
        }
      } else {
        console.log('❌ عنصر الخريطة غير موجود في DOM');
      }
    };

    // استدعاء دالة التهيئة
    initializeMap();

    return () => {
      if (loadTimeout) clearTimeout(loadTimeout);
      if (map.current) {
        if ((map.current as any)._resizeObserver) {
          (map.current as any)._resizeObserver.disconnect();
        }
        map.current.remove();
        map.current = null;
      }
    };
  }, [language, toast]);

  return { mapContainer, map, mapLoaded };
};
