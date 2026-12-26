#!/usr/bin/env node
/**
 * Lighthouse audit for the production build (mobile + desktop).
 *
 *   npm run build && npm run lighthouse
 *
 * Serves ./dist as a plain static host on a loopback alias (127.0.0.2) with gzip, so the app
 * behaves like it does on GitHub Pages (browser storage, no /api/progress call, compressed
 * assets), then runs Lighthouse with the bundled Chrome. Writes JSON + HTML reports to the OS
 * temp folder (override with VQ_LIGHTHOUSE_OUT) and exits non-zero if a category drops below
 * its floor. Set VQ_LIGHTHOUSE_URL=https://… to audit a deployed site instead (HTTPS audits
 * are only enforced in that mode).
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const OUT = process.env.VQ_LIGHTHOUSE_OUT || path.join(os.tmpdir(), 'vq-lighthouse');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

// Floors per category (0..1). Accessibility must stay at 100; the rest have a little slack
// for CI machines, which are slower than a typical laptop.
const FLOORS = {
  mobile: { performance: 0.9, accessibility: 1, 'best-practices': 0.95, seo: 0.95 },
  desktop: { performance: 0.95, accessibility: 1, 'best-practices': 0.95, seo: 0.95 },
};

const LIVE_URL = process.env.VQ_LIGHTHOUSE_URL || '';
if (!LIVE_URL && !fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/index.html not found — run "npm run build" first');
  process.exit(1);
}

// GitHub Pages serves gzip/brotli, so the audit server compresses text assets the same way.
// Without this, Lighthouse would simulate downloading the raw 670 KB JS bundle on slow 4G.
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt']);
const gzipCache = new Map();
function sendFile(req, res, file) {
  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding' };
  if (COMPRESSIBLE.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    let body = gzipCache.get(file);
    if (!body) {
      body = zlib.gzipSync(fs.readFileSync(file), { level: 9 });
      gzipCache.set(file, body);
    }
    headers['Content-Encoding'] = 'gzip';
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers);
    res.end(body);
    return;
  }
  res.writeHead(200, headers);
  fs.createReadStream(file).pipe(res);
}
const server = LIVE_URL ? null : http.createServer((req, res) => {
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
  sendFile(req, res, file);
});
if (server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.2', resolve);
  });
}
const BASE = LIVE_URL || `http://127.0.0.2:${server.address().port}/`;

/**
 * Brand-new profiles land on the first-run welcome gate. Seed an already-onboarded local profile
 * over CDP (with the same origin Lighthouse will open) so the audit measures the real dashboard,
 * including its LCP/CLS behaviour. Paired with `disableStorageReset: true` below.
 */
async function seedOnboardedProfile(port, url) {
  const created = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(created.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('Could not connect to Chrome DevTools for profile seeding'));
  });
  let seq = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const origin = new URL(url).origin;
  const seed = {
    version: 1,
    startDate: '2027-01-01',
    dailyGoalMinutes: 150,
    theme: 'dark',
    profile: { name: 'Lighthouse', avatar: 'chip', onboarded: true },
    lessons: {},
    quizzes: [],
    flashcards: {},
    sessions: [],
    tasks: {},
    updatedAt: new Date().toISOString(),
  };
  try {
    await send('Page.enable');
    await send('Page.navigate', { url });
    let ready = false;
    for (let i = 0; i < 100 && !ready; i++) {
      const r = await send('Runtime.evaluate', {
        expression: `location.origin === ${JSON.stringify(origin)} && document.readyState === 'complete'`,
        returnByValue: true,
      });
      ready = r?.result?.value === true;
      if (!ready) await new Promise((res) => setTimeout(res, 200));
    }
    if (!ready) throw new Error(`Timed out waiting for ${origin} before seeding the profile`);
    const put = await send('Runtime.evaluate', {
      expression: `localStorage.setItem('verifquest:progress:v1', ${JSON.stringify(JSON.stringify(seed))}); localStorage.getItem('verifquest:progress:v1') !== null`,
      returnByValue: true,
    });
    if (put?.result?.value !== true) throw new Error('Could not write the onboarded profile to localStorage');
  } finally {
    try { ws.close(); } catch { /* ignore */ }
    try { await fetch(`http://127.0.0.1:${port}/json/close/${created.id}`); } catch { /* ignore */ }
  }
}

fs.mkdirSync(OUT, { recursive: true });
const chrome = await chromeLauncher.launch({
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});

let failed = false;
try {
  await seedOnboardedProfile(chrome.port, BASE);
  for (const formFactor of ['mobile', 'desktop']) {
    const isDesktop = formFactor === 'desktop';
    // HTTPS-only audits (is-on-https, redirects-http) do not apply to a local http server;
    // they are skipped here and verified against the live HTTPS site instead.
    const skipAudits = BASE.startsWith('https://') ? [] : ['is-on-https', 'redirects-http'];
    const config = isDesktop
      ? {
          extends: 'lighthouse:default',
          settings: {
            formFactor: 'desktop',
            screenEmulation: { mobile: false, width: 1440, height: 900, deviceScaleFactor: 1, disabled: false },
            throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0 },
            skipAudits,
            disableStorageReset: true,
          },
        }
      : { extends: 'lighthouse:default', settings: { formFactor: 'mobile', skipAudits, disableStorageReset: true } };
    const flags = { port: chrome.port, output: ['json', 'html'], logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] };
    const result = await lighthouse(BASE, flags, config);
    const lhr = result.lhr;
    const json = JSON.stringify(lhr, null, 2);
    const html = Array.isArray(result.report) ? result.report[1] : result.report;
    fs.writeFileSync(path.join(OUT, `lighthouse-${formFactor}.json`), json);
    fs.writeFileSync(path.join(OUT, `lighthouse-${formFactor}.html`), html);

    console.log(`\n── Lighthouse · ${formFactor} · ${BASE} ──`);
    for (const [id, cat] of Object.entries(lhr.categories)) {
      const score = cat.score ?? 0;
      const floor = FLOORS[formFactor][id] ?? 0;
      const ok = score >= floor;
      if (!ok) failed = true;
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${cat.title.padEnd(16)} ${Math.round(score * 100)}  (floor ${Math.round(floor * 100)})`);
    }
    const m = (k) => lhr.audits[k];
    console.log(
      `  metrics: FCP ${m('first-contentful-paint').displayValue} · LCP ${m('largest-contentful-paint').displayValue} · TBT ${m('total-blocking-time').displayValue} · CLS ${m('cumulative-layout-shift').displayValue} · SI ${m('speed-index').displayValue}`,
    );
    // Surface anything that did not score 1 so regressions are easy to read in CI logs.
    for (const [id, cat] of Object.entries(lhr.categories)) {
      const imperfect = cat.auditRefs
        .filter((ref) => ref.weight > 0)
        .map((ref) => lhr.audits[ref.id])
        .filter((a) => a && a.score !== null && a.score < 1);
      for (const a of imperfect) {
        console.log(`  · [${id}] ${a.id}: score ${a.score}${a.displayValue ? ' — ' + a.displayValue : ''}${a.score < 1 ? ' — ' + a.title : ''}`);
      }
    }
  }
} finally {
  try { await chrome.kill(); } catch { /* ignore */ }
  server?.close();
}
console.log(`\nReports written to ${OUT}`);
process.exit(failed ? 1 : 0);
