/**
 * Service Worker - محطات نور خوي (Noor Khoy Stations)
 * Version: 1.1.0  —  2026-02-19
 */

const CACHE_VERSION = 'v1.1.1';
const STATIC_CACHE = `noor-static-${CACHE_VERSION}`;
const DYNAMIC_CACHE = `noor-dynamic-${CACHE_VERSION}`;

// ── الأصول الثابتة (تُخزَّن مع أول تثبيت) ──────────────────────────────────
const STATIC_ASSETS = [
  '/',
  '/manifest.json',
  '/favicon.ico',
  '/icon.svg',
  '/sitemap.xml',
  '/robots.txt',
  '/apple-touch-icon.png',
];

// ── النطاقات الديناميكية (Network First) ─────────────────────────────────────
const DYNAMIC_ORIGINS = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'api.mapbox.com',
  'events.mapbox.com',
];

// ─── تثبيت ────────────────────────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      // نُخزّن كل ملف بشكل مستقل حتى لا يوقف فشل ملف واحد التثبيت كلّه
      await Promise.all(
        STATIC_ASSETS.map(asset =>
          cache.add(asset).catch(() => { /* Skip missing assets silently */ })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// ─── تفعيل وحذف الكاش القديم ─────────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(names =>
      Promise.all(
        names
          .filter(n => n !== STATIC_CACHE && n !== DYNAMIC_CACHE)
          .map(n => caches.delete(n))
      )
    ).then(() => self.clients.claim())
  );
});

// ─── اعتراض الطلبات ──────────────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // تجاهل أي شيء ليس HTTP/HTTPS أو POST/PUT/DELETE
  if (!request.url.startsWith('http') || request.method !== 'GET') return;

  // تجاهل طلبات Supabase وFirebase (بيانات حيّة دائماً)
  if (url.hostname.includes('supabase.co') || url.hostname.includes('firebase')) return;

  // ── Cache First للأصول الثابتة (/assets/, /icons, إلخ) ──────────────────
  if (
    url.pathname.startsWith('/assets/') ||
    STATIC_ASSETS.includes(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached;
        return fetch(request).then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then(c => c.put(request, copy));
          }
          return response;
        }).catch(() => caches.match('/'));
      })
    );
    return;
  }

  // ── Network First للخطوط وخرائط Mapbox (cross-origin) ───────────────────
  if (DYNAMIC_ORIGINS.some(origin => url.hostname.includes(origin))) {
    event.respondWith(
      fetch(request)
        .then(response => {
          // نُخزّن الاستجابات الصحيحة (بما فيها opaque من CDN)
          if (response.status === 200 || response.type === 'opaque') {
            const copy = response.clone();
            caches.open(DYNAMIC_CACHE).then(c => c.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // ── Network First للبقية (SPA navigation) ───────────────────────────────
  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(DYNAMIC_CACHE).then(c => c.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then(cached => cached || caches.match('/'))
      )
  );
});

// ─── رسائل من الصفحة الرئيسية ─────────────────────────────────────────────────
self.addEventListener('message', (event) => {
  if (!event.data) return;

  if (event.data.type === 'SKIP_WAITING') self.skipWaiting();

  if (event.data.type === 'GET_VERSION') {
    event.ports[0]?.postMessage({ version: CACHE_VERSION });
  }

  if (event.data.type === 'CLEAR_CACHE') {
    caches.keys()
      .then(names => Promise.all(names.map(n => caches.delete(n))))
      .then(() => event.ports[0]?.postMessage({ success: true }));
  }
});

// ─── Push Notifications ────────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;
  const data = event.data.json();
  event.waitUntil(
    self.registration.showNotification(data.title || 'محطات نور', {
      body: data.body || '',
      icon: '/icon.svg',
      badge: '/favicon.ico',
      vibrate: [100, 50, 100],
      data: { url: data.url || '/' },
    })
  );
});

// ─── نقر على الإشعار ──────────────────────────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const existing = list.find(c => c.url.includes(target));
      return existing ? existing.focus() : clients.openWindow(target);
    })
  );
});

// ─── Background Sync ──────────────────────────────────────────────────────────
self.addEventListener('sync', (event) => {
  if (event.tag === 'performance-sync') {
    event.waitUntil(
      caches.keys().then(names =>
        Promise.all(
          names
            .filter(n => n !== STATIC_CACHE && n !== DYNAMIC_CACHE)
            .map(n => caches.delete(n))
        )
      )
    );
  }
});
