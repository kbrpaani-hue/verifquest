// PWA check: serves the production build as a plain static host (like GitHub Pages —
// no /api routes), verifies the manifest, the service worker cache and first-visit offline.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createChecker, DIST, launchChrome, PAGE_HELPERS as HELPERS, sleep } from './lib.mjs';

const SW_CACHE = 'verifquest-v4';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/index.html not found — run "npm run build" first');
  process.exit(1);
}

// Plain static server: any unknown file (including /api/*) is a 404. This is what the
// GitHub Pages deployment looks like, so the app must never call the disk API here.
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  if (rel === '') rel = 'index.html';
  if (rel.includes('..')) { res.writeHead(403); res.end('Forbidden'); return; }
  const file = path.join(DIST, rel);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
// Use a non-localhost hostname (resolved to 127.0.0.1 by Chrome) so the app sees a "static
// host" exactly like GitHub Pages: no /api/progress probe, browser storage only. The origin
// is marked secure so the service worker can still register over plain http.
const BASE = `http://vq-static.test:${server.address().port}`;

const { check, finish } = createChecker();
let chrome;
try {
  chrome = await launchChrome({
    width: 1280,
    height: 900,
    extraArgs: [
      '--host-resolver-rules=MAP vq-static.test 127.0.0.1',
      `--unsafely-treat-insecure-origin-as-secure=${BASE}`,
    ],
  });
  const { send, evaluate, issues, setOffline } = chrome;
  await send('Page.navigate', { url: BASE + '/#/' });
  await sleep(1800);

  // Brand-new static-host visitor: the welcome screen creates a local profile with no account/API.
  const welcome = await evaluate(`${HELPERS}
    await waitFor(() => document.querySelector('.welcome-card'), 8000);
    const title = document.querySelector('.welcome-title')?.textContent || '';
    setInput(document.getElementById('welcome-name'), 'Static Tester');
    byText('.welcome-form button', 'Start learning')?.click();
    await waitFor(() => document.querySelector('.hero-title'), 8000);
    await sleep(400);
    return { title, hero: !!document.querySelector('.hero-title'), profile: JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}').profile };
  `);
  check('first-visit welcome creates a local profile without an account', /verification bench is ready/i.test(welcome.title) && welcome.hero && welcome.profile?.name === 'Static Tester' && welcome.profile?.onboarded === true, JSON.stringify(welcome.profile));

  const manifest = await send('Page.getAppManifest');
  check('manifest parsed with no errors', !manifest.errors || manifest.errors.length === 0, JSON.stringify(manifest.errors || []).slice(0, 120));
  let parsed = null;
  try { parsed = JSON.parse(manifest.data || '{}'); } catch { /* handled by the check below */ }
  check(
    'manifest name + display standalone + icons',
    parsed?.short_name === 'VerifQuest' && parsed?.display === 'standalone' && parsed?.icons?.length >= 3,
    `${parsed?.icons?.length} icons`,
  );
  check(
    'manifest colors match Silicon Bench shell',
    parsed?.theme_color === '#050910' && parsed?.background_color === '#050910',
    `${parsed?.theme_color} / ${parsed?.background_color}`,
  );

  const sw = await evaluate(`
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 8000))]);
    await new Promise((r) => setTimeout(r, 700));
    const keys = await caches.keys();
    const cache = await caches.open('${SW_CACHE}');
    const cached = (await cache.keys()).map((r) => new URL(r.url).pathname);
    return { active: !!reg?.active, scope: reg?.scope || '', keys, cached };
  `);
  check('service worker active', sw.active === true, sw.scope);
  check(
    `only the current cache (${SW_CACHE}) is kept`,
    sw.keys.includes(SW_CACHE) && !sw.keys.includes('verifquest-v3') && !sw.keys.includes('verifquest-v2') && !sw.keys.includes('verifquest-v1'),
    sw.keys.join(','),
  );

  // Hashed bundles must be precached at install time so the very first offline visit works.
  const distAssets = fs.readdirSync(path.join(DIST, 'assets')).filter((f) => /\.(js|css)$/.test(f));
  const cachedAssets = sw.cached.filter((p) => p.startsWith('/assets/')).map((p) => p.split('/').pop());
  check(
    'install-time precache includes the current hashed JS and CSS',
    distAssets.length >= 2 && distAssets.every((f) => cachedAssets.includes(f)),
    `cached=[${cachedAssets.join(', ')}] dist=[${distAssets.join(', ')}]`,
  );
  check(
    'no stale hashed assets remain in the cache',
    cachedAssets.every((f) => distAssets.includes(f)),
    cachedAssets.filter((f) => !distAssets.includes(f)).join(', ') || 'none stale',
  );
  const fontCached = ['ibm-plex-sans-latin.woff2', 'space-grotesk-latin.woff2', 'jetbrains-mono-latin.woff2'].every((f) =>
    sw.cached.some((p) => p.endsWith('/fonts/' + f)),
  );
  check('offline fonts precached', fontCached, `${sw.cached.length} entries`);

  // Go offline straight away (first visit, no second online load) and reload.
  await setOffline(true);
  await send('Page.reload', { ignoreCache: true });
  await sleep(1800);
  const offline = await evaluate(`
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    await sleep(600);
    return {
      mounted: !!document.querySelector('.app-shell'),
      text: (document.querySelector('.topbar-title')?.textContent || document.querySelector('h1')?.textContent || '') +
        ' | lessons=' + document.querySelectorAll('.lesson-card, a[href^="#/lessons/"]').length,
      sync: document.querySelector('.sync-line')?.textContent || '',
      mono: document.fonts.check('600 16px "JetBrains Mono"'),
      display: document.fonts.check('700 24px "Space Grotesk"'),
    };
  `);
  check('first-visit offline reload still renders the app', offline.mounted === true && offline.text.includes('Dashboard'), offline.text.slice(0, 90));
  check('offline falls back to browser storage', /Saved in browser/i.test(offline.sync), offline.sync.trim());
  check(
    'self-hosted fonts load offline',
    offline.mono === true && offline.display === true,
    `mono=${offline.mono} display=${offline.display}`,
  );

  // A lesson page renders offline too (hash routing + lazy data are all in the bundle).
  const offlineLesson = await evaluate(`
    location.hash = '#/lessons/uvm-ral';
    await new Promise((r) => setTimeout(r, 700));
    return { title: document.querySelector('.lesson-title')?.textContent || '', blocks: document.querySelectorAll('.lesson-body .block, .lesson-main > *').length };
  `);
  check('a deep-dive lesson opens offline', /RAL/i.test(offlineLesson.title) && offlineLesson.blocks > 0, offlineLesson.title);

  await setOffline(false);
  const bad = issues.bad.filter((b) => !/favicon\.ico/i.test(b));
  check('no /api/progress (or other 4xx/5xx) request on a static host', bad.length === 0, bad.slice(0, 4).join(' | '));
  const consoleErrors = issues.console.filter((c) => !/favicon/i.test(c));
  check('no console errors on the static host', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' || '));
} catch (err) {
  check('pwa test threw', false, String(err.message || err).slice(0, 240));
} finally {
  if (chrome) await chrome.close();
  server.close();
  const failed = finish();
  process.exit(failed.length ? 1 : 0);
}
