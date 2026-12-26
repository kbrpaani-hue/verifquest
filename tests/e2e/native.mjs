// Android (APK) mode check. Emulates MainActivity: static assets served by a tiny
// http server, the window.VerifQuestAndroid JS bridge and the injected link handler.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createChecker, DIST, launchChrome, PAGE_HELPERS as HELPERS, sleep } from './lib.mjs';

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/index.html not found — run "npm run build" first');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

// Same logic as MainActivity.serveAsset()
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);
  if (p === '/' || p === '') p = '/index.html';
  if (p.startsWith('/api/')) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end('{"ok":false,"progress":null,"error":"No disk API in the Android app"}');
    return;
  }
  const rel = p.replace(/^\/+/, '');
  if (rel.includes('..')) { res.writeHead(403); res.end('Forbidden'); return; }
  let file = path.join(DIST, rel);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    if (!rel.includes('.')) file = path.join(DIST, 'index.html');
    else { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); return; }
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

// Must match android/app/java/com/verifquest/app/MainActivity.java BRIDGE_JS / link handler.
const ANDROID_LINK_JS =
  '(function(){'
  + 'if (window.__vqNativeLinks) return; window.__vqNativeLinks = true;'
  + "function ext(href){ return typeof href === 'string' && /^https?:\\/\\//i.test(href); }"
  + "document.addEventListener('click', function(e){"
  + '  var el = e.target;'
  + "  while (el && el !== document && !(el.tagName === 'A')) el = el.parentNode;"
  + "  if (!el || el.tagName !== 'A') return;"
  + "  var href = el.getAttribute('href') || '';"
  + '  if (ext(href)) { e.preventDefault(); window.location.href = href; }'
  + '}, true);'
  + 'var nativeOpen = window.open;'
  + 'window.open = function(u){ if (ext(String(u))) { window.location.href = String(u); return null; }'
  + '  return nativeOpen ? nativeOpen.apply(window, arguments) : null; };'
  + '})();';

const BRIDGE_JS = `
  window.__bridge = { copies: [], exports: [] };
  window.VerifQuestAndroid = {
    platform: function () { return 'android'; },
    copyToClipboard: function (t) { window.__bridge.copies.push(t); return true; },
    exportBackup: function (name, json) { window.__bridge.exports.push({ name: name, json: json }); return 'Download/VerifQuest/' + name; }
  };
`;

const { check, finish } = createChecker();
let chrome;
try {
  chrome = await launchChrome({ width: 412, height: 915 });
  const { send, evaluate, issues } = chrome;
  await send('Page.addScriptToEvaluateOnNewDocument', { source: BRIDGE_JS });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: ANDROID_LINK_JS });
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: `${BASE}/index.html#/` });
  await sleep(1600);

  // 0. First run: welcome screen creates the local profile (no account, no network)
  let r = await evaluate(`${HELPERS}
    await waitFor(() => document.querySelector('.welcome-card'), 8000);
    await sleep(200);
    const options = document.querySelectorAll('.avatar-option').length;
    const overflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    setInput(document.getElementById('welcome-name'), 'Android Tester');
    document.querySelector('.avatar-option[aria-label="Rocket"]')?.click();
    await sleep(150);
    byText('.welcome-form button', 'Start learning')?.click();
    await waitFor(() => document.querySelector('.hero-title'), 8000);
    await sleep(400);
    const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
    return { options, overflowX, profile: stored.profile, lock: localStorage.getItem('verifquest:lock:v1') };
  `);
  check('first-run welcome works on a phone screen', r.options === 8 && r.overflowX <= 1 && r.profile?.name === 'Android Tester' && r.profile?.avatar === 'rocket' && r.profile?.onboarded === true, `${JSON.stringify(r.profile)} overflow=${r.overflowX}px`);
  check('phone onboarding needs no PIN and no account', r.lock === null);

  // 1. Boot & device-storage status
  r = await evaluate(`${HELPERS}
    await waitFor(() => document.querySelector('.hero-title'), 8000);
    await sleep(300);
    return {
      hero: document.querySelector('.hero-title')?.textContent || '',
      sync: document.querySelector('.sync-line')?.textContent || '',
      cards: document.querySelectorAll('.stat-card').length,
      sw: 'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : -1,
    };
  `);
  check('app boots in Android mode', /starts in \d+ days/i.test(r.hero), r.hero);
  check('sync status says "Saved on device"', /Saved on device/i.test(r.sync), r.sync.trim());
  check('no service worker registered in APK mode', r.sw === 0, `registrations=${r.sw}`);

  // 2. Lesson completion persists (localStorage only); code copy uses the bridge
  r = await evaluate(`${HELPERS}
    location.hash = '#/lessons/numbers-gates-boolean';
    await sleep(700);
    const title = document.querySelector('.lesson-title')?.textContent || '';
    const codes = document.querySelectorAll('.code-block').length;
    const copyBtn = document.querySelector('.code-copy');
    const codeText = copyBtn.closest('.code-block').querySelector('code').textContent;
    copyBtn.click();
    await sleep(250);
    const copyLabel = copyBtn.textContent;
    const qs = [...document.querySelectorAll('.quiz-q')];
    for (const q of qs) { q.querySelector('.quiz-opt').click(); await sleep(25); }
    await sleep(300);
    setInput(document.querySelector('.notes-area'), 'Android notes: keep it offline.');
    await sleep(500);
    byText('.lesson-aside button', 'Mark lesson complete')?.click();
    await sleep(400);
    const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
    return {
      title, codes, copyLabel, copyCount: window.__bridge.copies.length, copiedCode: window.__bridge.copies[0],
      codeText, done: stored.lessons?.['numbers-gates-boolean']?.completed,
      notes: stored.lessons?.['numbers-gates-boolean']?.notes, quizzes: stored.quizzes?.length || 0,
      summary: !!document.querySelector('.quiz-summary'),
    };
  `);
  check('lesson renders with code blocks', r.title === 'Number Systems, Gates & Boolean Algebra' && r.codes >= 1, `${r.codes} code blocks`);
  check('copy button uses native clipboard bridge', r.copyCount === 1 && r.copiedCode === r.codeText && /Copied/.test(r.copyLabel), r.copyLabel.trim());
  check('quiz works on mobile', r.quizzes >= 1 && r.summary);
  check('notes + completion saved to device storage', r.done === true && r.notes === 'Android notes: keep it offline.');

  // 3. Base converter copy through bridge
  r = await evaluate(`${HELPERS}
    location.hash = '#/lab?tab=base';
    await sleep(600);
    const before = window.__bridge.copies.length;
    document.querySelector('.base-out button')?.click();
    await sleep(250);
    return { before, after: window.__bridge.copies.length, last: window.__bridge.copies.at(-1), isCopied: !!document.querySelector('.base-out svg.lucide-check') };
  `);
  check('base converter copy uses native bridge', r.after === r.before + 1 && typeof r.last === 'string' && r.isCopied, `${r.last} copied=${r.isCopied}`);

  // 4. Settings: storage text, copy backup + export via bridge, pasted import
  r = await evaluate(`${HELPERS}
    location.hash = '#/settings';
    await sleep(700);
    const storageText = document.querySelector('#data .storage-status')?.textContent || '';
    const before = window.__bridge.copies.length;
    byText('.settings-actions button', 'Copy backup')?.click();
    await sleep(350);
    const copied = window.__bridge.copies.at(-1) || '';
    const copyFlash = document.querySelector('.settings-actions .inline-msg')?.textContent || '';
    let copyParsed = null; try { copyParsed = JSON.parse(copied); } catch {}
    byText('.settings-actions button', 'Export backup')?.click();
    await sleep(400);
    const flash = document.querySelector('.settings-actions .inline-msg')?.textContent || '';
    const exp = window.__bridge.exports.at(-1) || {};
    let parsed = null; try { parsed = JSON.parse(exp.json); } catch {}
    return {
      storageText: storageText.replace(/\\s+/g, ' ').trim(),
      copyCount: window.__bridge.copies.length - before,
      copyFlash: copyFlash.trim(), copyGoal: copyParsed?.dailyGoalMinutes, copyDone: copyParsed?.lessons?.['numbers-gates-boolean']?.completed,
      flash: flash.trim(),
      exportName: exp.name, parsedOk: !!parsed, exportDone: parsed?.lessons?.['numbers-gates-boolean']?.completed,
    };
  `);
  check('settings shows "Saved on this device"', /Saved on this device/i.test(r.storageText) && !/this browser only/i.test(r.storageText), r.storageText.slice(0, 70));
  check('copy backup uses the native clipboard bridge with full progress JSON', r.copyCount === 1 && /Backup copied/i.test(r.copyFlash) && r.copyDone === true && typeof r.copyGoal === 'number', r.copyFlash);
  check('export backup goes through native bridge', /^verifquest-backup-\d{4}-\d{2}-\d{2}\.json$/.test(r.exportName || '') && /Backup saved to Downloads\/VerifQuest/.test(r.flash), r.exportName);
  check('exported JSON contains progress', r.parsedOk && r.exportDone === true);

  // 5. Reload: progress survives, still native mode
  await send('Page.reload', { ignoreCache: true });
  await sleep(1500);
  r = await evaluate(`${HELPERS}
    await waitFor(() => document.querySelector('.hero-title'), 8000);
    await sleep(300);
    return {
      sync: document.querySelector('.sync-line')?.textContent || '',
      stored: JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}').lessons?.['numbers-gates-boolean']?.completed,
      bridge: !!window.VerifQuestAndroid,
    };
  `);
  check('progress survives reload in APK mode', r.stored === true && /Saved on device/i.test(r.sync) && r.bridge === true);

  // 6. Theme toggle & flashcards still work
  r = await evaluate(`${HELPERS}
    const before = document.documentElement.dataset.theme;
    document.querySelector('.topbar button.icon-btn[aria-label="Toggle light or dark theme"]')?.click();
    await sleep(350);
    const after = document.documentElement.dataset.theme;
    location.hash = '#/practice?tab=flashcards';
    await sleep(600);
    byText('.flash-actions button', 'Show answer')?.click();
    await sleep(200);
    byText('.flash-actions button', 'Got it')?.click();
    await sleep(300);
    return { before, after, back: !!document.querySelector('.flash-back'), progress: document.querySelector('.flash-progress-row')?.textContent?.trim() };
  `);
  check('theme toggle works', r.before !== r.after && ['light', 'dark'].includes(r.after), `${r.before} → ${r.after}`);
  check('flashcards work', /Card 2 of 80/.test(r.progress || ''), r.progress);

  // 7. Mobile layout on every main route: no horizontal overflow
  r = await evaluate(`${HELPERS}
    const routes = ['#/', '#/lessons', '#/lessons/uvm-ral', '#/lessons/capstone-uvm-axi-lite', '#/practice', '#/lab', '#/lab?tab=snippets', '#/focus', '#/settings', '#/login'];
    const bad = [];
    for (const route of routes) {
      location.hash = route;
      await sleep(450);
      const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      if (overflow > 1) bad.push(route + ' overflow=' + overflow);
    }
    return { bad };
  `);
  check('no horizontal overflow on mobile routes', r.bad.length === 0, r.bad.slice(0, 3).join(' | ') || '10 routes clean');

  // 8. External link handler (target=_blank → location.href → WebView shouldOverrideUrlLoading)
  r = await evaluate(`${HELPERS}
    location.hash = '#/lab?tab=snippets';
    await sleep(600);
    const a = document.querySelector('a[href="https://www.edaplayground.com/"]');
    return { exists: !!a, target: a?.getAttribute('target') };
  `);
  check('EDA Playground link exists (target=_blank)', r.exists && r.target === '_blank');

  const shotDir = path.join(os.tmpdir(), 'vq-native-shots');
  fs.mkdirSync(shotDir, { recursive: true });
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(shotDir, 'dashboard.png'), Buffer.from(shot.data, 'base64'));

  const consoleErrors = issues.console.filter((c) => !/favicon/i.test(c));
  check('no console errors or uncaught exceptions', consoleErrors.length === 0, consoleErrors.slice(0, 4).join(' || '));
} catch (err) {
  check('native test threw', false, String(err.message || err).slice(0, 300));
} finally {
  if (chrome) await chrome.close();
  server.close();
  const failed = finish();
  process.exit(failed.length ? 1 : 0);
}
