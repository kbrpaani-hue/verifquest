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
      if (cur !== '${theme}') { document.querySelector('.topbar .icon-btn')?.click(); await new Promise((r) => setTimeout(r, 350)); }
      return document.documentElement.dataset.theme;
    `);
  }

  // Give the app a completed lesson + flashcard history so states with badges/scores are audited too.
  await evaluate(`${PAGE_HELPERS}
    location.hash = '#/lessons/numbers-gates-boolean'; await sleep(600);
    const qs = [...document.querySelectorAll('.quiz-q')];
    for (const q of qs) { q.querySelector('.quiz-opt').click(); await sleep(15); }
    await sleep(250);
    byText('.lesson-aside button', 'Mark lesson complete')?.click(); await sleep(250);
  `);

  await injectAxe();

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

  // Mobile viewport.
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  for (const theme of ['dark', 'light']) {
    for (const [hash, name] of [['#/', 'Dashboard'], ['#/lessons', 'Lessons'], ['#/lessons/uvm-ral', 'Lesson detail'], ['#/settings', 'Settings'], ['#/lab?tab=snippets', 'Lab · snippets']]) {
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
