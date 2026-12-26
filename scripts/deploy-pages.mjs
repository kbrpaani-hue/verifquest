#!/usr/bin/env node
/**
 * Publishes the built web app (dist/) to GitHub Pages.
 *
 *   npm run deploy                  build the web app, then publish
 *   npm run deploy -- --skip-build  publish the current dist/ as-is
 *
 * Target: the gh-pages branch of https://github.com/kbrpaani-hue/verifquest
 * Live at: https://kbrpaani-hue.github.io/verifquest/
 *
 * Needs git push access to the repo — on this PC the Windows Credential Manager
 * already stores a GitHub credential for https://github.com. To publish to your
 * own fork instead, set VQ_PAGES_REMOTE (and optionally VQ_PAGES_BRANCH).
 *
 * The gh-pages branch is generated (built files only) and force-pushed on every
 * deploy; the source lives on main. The build is fully relative (Vite base './'),
 * so the same dist/ works at any URL path, localhost, or inside the APK.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REMOTE = process.env.VQ_PAGES_REMOTE || 'https://github.com/kbrpaani-hue/verifquest.git';
const BRANCH = process.env.VQ_PAGES_BRANCH || 'gh-pages';
const DIST = path.join(ROOT, 'dist');
const SITE = 'https://kbrpaani-hue.github.io/verifquest/';
const skipBuild = process.argv.includes('--skip-build');

function run(cmd, args, cwd) {
  const res = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  if (res.error) throw res.error;
  if (res.status !== 0) {
    console.error(`\n[deploy] ERROR: \`${cmd} ${args.join(' ')}\` exited with code ${res.status}`);
    if (cmd === 'git' && args.includes('push')) {
      console.error('[deploy] Check that this PC has push access to ' + REMOTE + '.');
    }
    process.exit(res.status ?? 1);
  }
}

// GitHub Actions runners have no git user.name/email configured, so `git commit` fails there.
// Fall back to a CI-friendly identity when the machine has none (local machines keep theirs).
function gitIdentity() {
  const name = spawnSync('git', ['config', 'user.name'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
  const email = spawnSync('git', ['config', 'user.email'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
  if (name && email) return [];
  const ci = Boolean(process.env.GITHUB_ACTIONS || process.env.CI);
  return [
    '-c',
    `user.name=${ci ? 'github-actions[bot]' : 'VerifQuest Deploy'}`,
    '-c',
    `user.email=${ci ? '41898282+github-actions[bot]@users.noreply.github.com' : 'verifquest-deploy@users.noreply.github.com'}`,
  ];
}

/** Run git with CRLF translation off so the committed build is byte-identical to dist/. */
function git(args, cwd) {
  run('git', ['-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', ...gitIdentity(), ...args], cwd);
}

if (!skipBuild) {
  console.log('[deploy] Building the web app (tsc --noEmit && vite build)…');
  const node = process.execPath;
  run(node, [path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit'], ROOT);
  run(node, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], ROOT);
}
if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('[deploy] ERROR: dist/index.html not found — run without --skip-build first.');
  process.exit(1);
}

const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'verifquest-pages-'));
try {
  console.log('[deploy] Staging dist/ as the ' + BRANCH + ' branch…');
  fs.cpSync(DIST, stage, { recursive: true });
  fs.writeFileSync(path.join(stage, '.nojekyll'), '');

  git(['init', '-q', '-b', BRANCH], stage);
  git(['add', '-A'], stage);
  git(['commit', '-q', '-m', `Deploy VerifQuest web app (${new Date().toISOString().slice(0, 10)})`], stage);
  git(['push', '--force', REMOTE, `HEAD:refs/heads/${BRANCH}`], stage);

  console.log(`[deploy] Published. GitHub Pages usually updates in 20–60 s: ${SITE}`);
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
