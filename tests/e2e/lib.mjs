// Shared helpers for the VerifQuest end-to-end tests.
// Raw Chrome DevTools Protocol over Node 24's built-in WebSocket/fetch — no test dependencies.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DIST = path.join(ROOT, 'dist');

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** In-page helpers injected into evaluated snippets. */
export const PAGE_HELPERS = `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (fn, ms = 10000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (fn()) return true; } catch (e) {} await sleep(100); } return false; };
  const byText = (sel, text) => [...document.querySelectorAll(sel)].find((el) => (el.textContent || '').includes(text));
  const setInput = (el, value) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
`;

/** Find a Chrome/Chromium/Edge binary on Windows, macOS or Linux. Override with CHROME_PATH. */
export function findChrome() {
  const candidates = [];
  if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);
  if (process.platform === 'win32') {
    const pf = process.env.ProgramFiles || 'C:\\Program Files';
    const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const local = process.env.LOCALAPPDATA || '';
    candidates.push(
      path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      ...(local ? [path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe')] : []),
      path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    );
  } else {
    const names = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'];
    for (const dir of (process.env.PATH || '').split(path.delimiter)) {
      if (!dir) continue;
      for (const name of names) candidates.push(path.join(dir, name));
    }
  }
  const found = candidates.find((p) => p && fs.existsSync(p));
  if (!found) {
    throw new Error('Chrome/Chromium not found. Set CHROME_PATH to a Chrome or Edge executable.');
  }
  return found;
}

/** Ask the OS for a free localhost TCP port. */
export function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

export function createChecker() {
  const results = [];
  function check(name, ok, detail = '') {
    results.push({ name, ok: !!ok, detail });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
    return !!ok;
  }
  function finish() {
    const failed = results.filter((r) => !r.ok);
    console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
    return failed;
  }
  return { check, finish, results };
}

/**
 * Launch headless Chrome/Edge, connect a raw CDP session and return helpers.
 * Always call `close()` in a finally block.
 */
export async function launchChrome({ width = 1440, height = 1000, extraArgs = [] } = {}) {
  const chromePath = findChrome();
  const cdpPort = await getFreePort();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'vq-e2e-profile-'));
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${profile}`,
    `--window-size=${width},${height}`,
    ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-dev-shm-usage'] : []),
    ...extraArgs,
    'about:blank',
  ];
  const chrome = spawn(chromePath, args, { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 80 && !wsUrl; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) wsUrl = page.webSocketDebuggerUrl;
    } catch {
      /* devtools not listening yet */
    }
    if (!wsUrl) await sleep(250);
  }
  if (!wsUrl) {
    try { chrome.kill(); } catch { /* ignore */ }
    throw new Error('Chrome DevTools endpoint did not come up');
  }

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let seq = 0;
  const pending = new Map();
  const issues = { console: [], bad: [], failed: [] };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
      return;
    }
    if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
      issues.console.push(`[${msg.params.type}] ` + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    } else if (msg.method === 'Runtime.exceptionThrown') {
      issues.console.push('[exception] ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
    } else if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) {
      issues.bad.push(`${msg.params.response.status} ${msg.params.response.url}`);
    } else if (msg.method === 'Network.loadingFailed') {
      issues.failed.push(`${msg.params.errorText} ${msg.params.type || ''}`);
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      issues.console.push('[log] ' + msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
    }
  };

  function send(method, params = {}) {
    const id = ++seq;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(body) {
    const r = await send('Runtime.evaluate', {
      expression: `(async () => { ${body} })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error('Eval error: ' + (d.exception?.description || d.text));
    }
    return r.result?.value;
  }

  async function shot(filePath) {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, Buffer.from(r.data, 'base64'));
  }

  function setOffline(offline) {
    return send('Network.emulateNetworkConditions', {
      offline,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
  }

  async function close() {
    try { ws.close(); } catch { /* ignore */ }
    try { chrome.kill(); } catch { /* ignore */ }
    await sleep(200);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }); } catch { /* profile may be locked briefly */ }
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Log.enable');

  return { send, evaluate, shot, setOffline, close, issues };
}

/**
 * Start server.mjs (the desktop disk-sync server) on a free port with a throwaway data folder.
 * Requires `dist/index.html` to exist (run `npm run build` first).
 */
export async function startLocalServer({ dataDir } = {}) {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('dist/index.html not found — run "npm run build" before the E2E tests');
  }
  const port = await getFreePort();
  const dir = dataDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'vq-e2e-data-'));
  const child = spawn(process.execPath, [path.join(ROOT, 'server.mjs'), '--no-open'], {
    env: {
      ...process.env,
      PORT: String(port),
      VQ_DATA_DIR: dir,
      VERIFQUEST_NO_OPEN: '1',
      VERIFQUEST_QUIET: '1',
    },
    stdio: 'ignore',
  });
  const url = `http://localhost:${port}`;
  let up = false;
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw new Error('server.mjs exited early');
    try {
      const res = await fetch(`${url}/api/progress`);
      if (res.ok) { up = true; break; }
    } catch {
      /* not listening yet */
    }
    await sleep(120);
  }
  if (!up) {
    try { child.kill(); } catch { /* ignore */ }
    throw new Error('server.mjs did not start in time');
  }
  return {
    url,
    port,
    dataDir: dir,
    dataFile: path.join(dir, 'progress.json'),
    stop() {
      try { child.kill(); } catch { /* ignore */ }
    },
  };
}

/** Delete a temp directory, ignoring locks. */
export function removeDir(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }); } catch { /* ignore */ }
}
