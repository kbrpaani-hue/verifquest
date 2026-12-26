#!/usr/bin/env node
// Runs the VerifQuest end-to-end suites in order against the production build in dist/.
//
//   npm run test:e2e                smoke → auth → pwa → native → a11y  (local, no network)
//   npm run test:e2e -- --live      also verify the deployed GitHub Pages site
//   npm run test:e2e -- --only pwa  run a subset (comma-separated names)
//
// Environment:
//   VQ_E2E_LIVE=1            same as --live
//   VQ_SITE_URL=https://…    site checked by tests/e2e/live.mjs (default: GitHub Pages)
//   CHROME_PATH=…            Chrome/Chromium/Edge binary (auto-detected otherwise)
//
// Requires `npm run build` first (dist/index.html).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const DIST = path.join(ROOT, 'dist');

const args = process.argv.slice(2);
const live = args.includes('--live') || process.env.VQ_E2E_LIVE === '1';
const onlyArg = args.find((a) => a.startsWith('--only'));
let only = null;
if (onlyArg) {
  only = (onlyArg.includes('=') ? onlyArg.split('=')[1] : args[args.indexOf(onlyArg) + 1] || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

const ALL = [
  { name: 'smoke', file: 'smoke.mjs', desc: 'desktop app + disk sync' },
  { name: 'auth', file: 'auth.mjs', desc: 'welcome, profile, PIN lock, cloud sign-in (mocked Supabase)' },
  { name: 'pwa', file: 'pwa.mjs', desc: 'static host, manifest, service worker, offline' },
  { name: 'native', file: 'native.mjs', desc: 'Android WebView bridge mode' },
  { name: 'a11y', file: 'a11y.mjs', desc: 'axe-core across routes and themes' },
  { name: 'live', file: 'live.mjs', desc: 'deployed site (https)', needsLive: true },
];

const suite = ALL.filter((s) => (only ? only.includes(s.name) : !s.needsLive || live));
if (only) {
  const unknown = only.filter((n) => !ALL.some((s) => s.name === n));
  if (unknown.length) {
    console.error(`Unknown suite(s): ${unknown.join(', ')}. Available: ${ALL.map((s) => s.name).join(', ')}`);
    process.exit(2);
  }
}

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/index.html not found — run "npm run build" first');
  process.exit(1);
}

console.log(`VerifQuest E2E · ${suite.map((s) => s.name).join(' → ')}`);
const results = [];
const started = Date.now();

for (const s of suite) {
  const t0 = Date.now();
  console.log(`\n════════ ${s.name} · ${s.desc} ════════`);
  const res = spawnSync(process.execPath, [path.join(HERE, s.file)], {
    cwd: ROOT,
    stdio: 'inherit',
    env: process.env,
    timeout: 10 * 60 * 1000,
  });
  const seconds = ((Date.now() - t0) / 1000).toFixed(1);
  const ok = res.status === 0 && !res.error;
  results.push({ name: s.name, ok, status: res.status, signal: res.signal, seconds, error: res.error });
  console.log(`──────── ${s.name}: ${ok ? 'PASS' : 'FAIL'} (${seconds}s)${res.error ? ' — ' + res.error.message : ''}`);
}

const total = ((Date.now() - started) / 1000).toFixed(1);
console.log('\n════════ summary ════════');
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(7)} ${r.seconds}s${r.ok ? '' : `  (exit ${r.status ?? r.signal ?? 'error'})`}`);
}
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} suites passed in ${total}s`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
