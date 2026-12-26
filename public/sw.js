/* VerifQuest service worker — caches the app shell, fonts and the hashed JS/CSS bundle so the browser version opens offline. */
const CACHE = 'verifquest-v3';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './fonts/ibm-plex-sans-latin.woff2',
  './fonts/space-grotesk-latin.woff2',
  './fonts/jetbrains-mono-latin.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(CORE);
      // The JS/CSS bundle names are hashed on every build, so read them out of index.html
      // and precache them too. Without this, a first visit followed by going offline
      // (before a second online load) would have the HTML but not the scripts.
      try {
        const html = await (await cache.match('./index.html')).text();
        const assets = [...new Set([...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)].map((m) => './' + m[1]))];
        if (assets.length) {
          await cache.addAll(assets);
          // Drop bundles from older deployments so the cache never grows without bound.
          const scope = self.registration.scope;
          const keep = new Set(assets.map((a) => new URL(a, scope).href));
          for (const request of await cache.keys()) {
            if (new URL(request.url).pathname.includes('/assets/') && !keep.has(request.url)) {
              await cache.delete(request);
            }
          }
        }
      } catch {
        /* app still works online; hashed assets are cached on first use instead */
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Pages: network first so updates arrive, cached shell as the offline fallback.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }

  // Static assets (hashed JS/CSS, icons, fonts): cache first, fill the cache on first use.
  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
