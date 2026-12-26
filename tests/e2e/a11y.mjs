// Accessibility audit with axe-core across the main routes, in both themes, desktop and mobile.
// Fails on any critical/serious violation; moderate/minor issues are reported as warnings.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createChecker, launchChrome, PAGE_HELPERS, removeDir, ROOT, sleep, startLocalServer } from './lib.mjs';

const AXE_SOURCE = fs.readFileSync(path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');

const ROUTES = [
  ['#/', 'Dashboard'],
  ['#/lessons', 'Lessons'],
  ['#/lessons/numbers-gates-boolean', 'Lesson detail'],
  ['#/lessons/sva-coverage-deep-dive', 'Deep-dive lesson (SVA)'],
  ['#/lessons/uvm-ral', 'Deep-dive lesson (RAL)'],
  ['#/lessons/capstone-uvm-axi-lite', 'Capstone lesson'],
  ['#/practice', 'Practice'],
  ['#/lab?tab=gates', 'Lab · gates'],
  ['#/lab?tab=base', 'Lab · base converter'],
  ['#/lab?tab=snippets', 'Lab · snippets'],
  ['#/focus', 'Focus'],
  ['#/roadmap', 'Roadmap'],
  ['#/login', 'Account & sync'],
  ['#/settings', 'Settings'],
];

const { check, finish } = createChecker();
const server = await startLocalServer();
let chrome;
let totalViolations = 0;
const report = [];
try {
  chrome = await launchChrome({ width: 1440, height: 1000 });
  const { send, evaluate } = chrome;
  await send('Page.navigate', { url: server.url + '/#/' });
  await sleep(1400);

  async function injectAxe() {
    const ok = await evaluate(`if (!window.axe) { ${AXE_SOURCE}\n } return typeof window.axe === 'object';`);
    if (!ok) throw new Error('axe-core failed to load');
  }

  async function audit(label) {
    const res = await evaluate(`
      const r = await window.axe.run(document, { resultTypes: ['violations'] });
      return r.violations.map((v) => ({
        id: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl,
        nodes: v.nodes.slice(0, 4).map((n) => ({ target: n.target.join(' '), summary: (n.failureSummary || '').split('\\n').slice(0, 3).join(' | ') })),
        count: v.nodes.length,
        html: v.nodes[0]?.html?.slice(0, 200) || '',
      }));
    `);
    for (const v of res) report.push({ label, ...v });
    for (const v of res) {
      totalViolations += v.count;
      const detail = v.nodes.map((n) => `${n.target} → ${n.summary}`).join(' ;; ').slice(0, 420);
      check(`[${label}] ${v.id} (${v.impact}) ×${v.count}: ${v.help}`, false, detail);
    }
    if (res.length === 0) check(`[${label}] axe: no violations`, true);
    return res;
  }

  async function setTheme(theme) {
    await evaluate(`
      const cur = document.documentElement.dataset.theme;
      if (cur !== '${theme}') { document.querySelector('.topbar button.icon-btn[aria-label="Toggle light or dark theme"]')?.click(); await new Promise((r) => setTimeout(r, 350)); }
      return document.documentElement.dataset.theme;
    `);
  }

  async function gateTheme(theme) {
    await evaluate(`
      const cur = document.documentElement.dataset.theme;
      if (cur !== '${theme}') { document.querySelector('.gate .icon-btn')?.click(); await new Promise((r) => setTimeout(r, 350)); }
      return document.documentElement.dataset.theme;
    `);
  }

  // First run: the welcome gate is the first screen a new student sees — audit it before onboarding.
  await injectAxe();
  await evaluate(`await (async () => { const t0 = Date.now(); while (!document.querySelector('.welcome-card') && Date.now() - t0 < 8000) await new Promise((r) => setTimeout(r, 100)); })();`);
  await gateTheme('dark');
  await audit('dark · Welcome');
  await gateTheme('light');
  await audit('light · Welcome');
  await gateTheme('dark');
  await evaluate(`${PAGE_HELPERS}
    setInput(document.getElementById('welcome-name'), 'A11y Tester');
    byText('.welcome-form button', 'Start learning')?.click();
    await waitFor(() => document.querySelector('.hero-title'), 8000);
    await sleep(350);
  `);

  // Give the app a completed lesson + flashcard history so states with badges/scores are audited too.
  await evaluate(`${PAGE_HELPERS}
    location.hash = '#/lessons/numbers-gates-boolean'; await sleep(600);
    const qs = [...document.querySelectorAll('.quiz-q')];
    for (const q of qs) { q.querySelector('.quiz-opt').click(); await sleep(15); }
    await sleep(250);
    byText('.lesson-aside button', 'Mark lesson complete')?.click(); await sleep(250);
  `);

  for (const theme of ['dark', 'light']) {
    for (const [hash, name] of ROUTES) {
      await evaluate(`location.hash = '${hash}'; await new Promise((r) => setTimeout(r, 650)); window.scrollTo(0, 0);`);
      await setTheme(theme);
      await sleep(150);
      await audit(`${theme} · ${name}`);
    }
  }

  // Settings with the paste-import panel open (new UI).
  await evaluate(`location.hash = '#/settings'; await new Promise((r) => setTimeout(r, 500));`);
  await setTheme('dark');
  await evaluate(`${PAGE_HELPERS}
    byText('.settings-actions button', 'Import from text')?.click(); await sleep(250);
    byText('.settings-actions button', 'Import pasted backup')?.click(); await sleep(250);
  `);
  await audit('dark · Settings (paste panel open + validation message)');
  await setTheme('light');
  await audit('light · Settings (paste panel open + validation message)');

  // Focus page while the timer is running (aria-live countdown, ring).
  await evaluate(`${PAGE_HELPERS}
    location.hash = '#/focus'; await sleep(600);
    byText('.focus-actions button', 'Start focus')?.click(); await sleep(1200);
  `);
  await setTheme('dark');
  await audit('dark · Focus (running)');
  await evaluate(`${PAGE_HELPERS} byText('.focus-actions button', 'Pause')?.click(); await sleep(150); byText('.focus-actions button', 'Reset')?.click();`);
  await setTheme('light');

  // Account page with the setup walkthrough (SQL snippet) expanded.
  await evaluate(`${PAGE_HELPERS}
    location.hash = '#/login'; await sleep(650);
    document.querySelector('.auth-help summary')?.click(); await sleep(300);
    window.scrollTo(0, 0);
  `);
  await setTheme('dark');
  await audit('dark · Account & sync (setup walkthrough open)');
  await setTheme('light');
  await audit('light · Account & sync (setup walkthrough open)');

  // Device lock screen: set a PIN in Settings, lock, audit both themes (plus the error state), then unlock.
  await setTheme('dark');
  await evaluate(`${PAGE_HELPERS}
    location.hash = '#/settings'; await sleep(650);
    byText('#security .settings-actions button', 'Set up PIN')?.click(); await sleep(300);
    setInput(document.getElementById('settings-pin-new'), '2468');
    setInput(document.getElementById('settings-pin-confirm'), '2468');
    await sleep(120);
    byText('#security .pin-form-actions button', 'Turn on PIN lock')?.click();
    await waitFor(() => /PIN lock is on/.test(document.querySelector('#security .security-status')?.textContent || ''), 8000);
    await sleep(200);
    document.querySelector('.topbar button[aria-label="Lock VerifQuest now"]')?.click();
    await waitFor(() => document.querySelector('.lock-card'), 5000);
    await sleep(250);
  `);
  await gateTheme('dark');
  await audit('dark · Lock screen');
  await gateTheme('light');
  await audit('light · Lock screen');
  await gateTheme('dark');
  await evaluate(`${PAGE_HELPERS}
    setInput(document.getElementById('lock-pin'), '0000');
    document.querySelector('.lock-form button[type="submit"]')?.click();
    await waitFor(() => document.querySelector('.lock-error'), 5000);
    await sleep(250);
  `);
  await audit('dark · Lock screen (wrong PIN error)');
  await evaluate(`${PAGE_HELPERS}
    setInput(document.getElementById('lock-pin'), '2468');
    document.querySelector('.lock-form button[type="submit"]')?.click();
    await waitFor(() => document.querySelector('.app-shell'), 8000);
    await sleep(600);
  `);
  await setTheme('dark');

  // Mobile viewport.
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  for (const theme of ['dark', 'light']) {
    for (const [hash, name] of [['#/', 'Dashboard'], ['#/lessons', 'Lessons'], ['#/lessons/uvm-ral', 'Lesson detail'], ['#/login', 'Account & sync'], ['#/settings', 'Settings'], ['#/lab?tab=snippets', 'Lab · snippets']]) {
      await evaluate(`location.hash = '${hash}'; await new Promise((r) => setTimeout(r, 650)); window.scrollTo(0, 0);`);
      await setTheme(theme);
      await sleep(150);
      await audit(`mobile ${theme} · ${name}`);
    }
  }
  await send('Emulation.clearDeviceMetricsOverride');
} catch (err) {
  check('a11y run completed', false, String(err.message || err).slice(0, 300));
} finally {
  if (chrome) await chrome.close();
  server.stop();
  removeDir(server.dataDir);
  const failed = finish();
  console.log(`\nAxe violation nodes: ${totalViolations}`);
  const reportFile = path.join(os.tmpdir(), 'vq-a11y-report.json');
  fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
  console.log(`Report: ${reportFile}`);
  process.exit(failed.length ? 1 : 0);
}
