/* SKP service worker — app shell caching with a network-first strategy.
   Network-first is deliberate: an outdated app.js in the cache previously kept
   serving an old, broken homepage to users after a fix was deployed. API
   responses, uploads and the admin console are never cached. */

const CACHE = 'skp-shell-v3';
const SHELL = [
  '/',
  '/styles.css',
  '/app.js',
  '/assets/logo.svg',
  '/assets/icon.svg',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/') || url.pathname.startsWith('/shahin28')) {
    return;
  }

  const isShell =
    SHELL.includes(url.pathname) ||
    url.pathname.startsWith('/assets/') ||
    request.mode === 'navigate';

  if (!isShell) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => {
          if (cached) return cached;
          if (request.mode === 'navigate') return caches.match('/');
          return Response.error();
        })
      )
  );
});
