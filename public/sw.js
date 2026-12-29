const CACHE_NAME = 'cricpulse-v4';
const APP_SHELL = ['/', '/matches', '/history', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept Next.js RSC payloads, auth routes, or API routes in cache-first logic
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/auth/') ||
    url.searchParams.has('_rsc') ||
    request.headers.get('RSC') === '1'
  ) {
    return;
  }

  // Let online page navigations go directly through the browser; only serve cache when offline
  if (request.mode === 'navigate') {
    if (!self.navigator.onLine) {
      event.respondWith(
        caches
          .match(request)
          .then((cached) => cached || caches.match('/'))
          .then(
            (res) =>
              res ||
              new Response('Offline — please reconnect and reload.', {
                status: 503,
                headers: { 'Content-Type': 'text/plain' },
              })
          )
      );
    }
    return;
  }

  // Stale-while-revalidate for static assets (/_next/static, icons, manifest)
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname === '/manifest.json' ||
    url.pathname === '/icon.svg'
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.status === 200 && response.type === 'basic') {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached || new Response('', { status: 504 }));
        return cached || networkFetch;
      })
    );
  }
});
