#!/usr/bin/env node
/**
 * VerifQuest local server
 * ───────────────────────
 * Serves the production build from ./dist and stores study progress in
 * ./data/progress.json so it survives browser data clears and can be
 * opened from any browser on this machine.
 *
 *   node server.mjs            start on http://localhost:4173 and open the browser
 *   node server.mjs --no-open  start without opening the browser
 *   PORT=5000 node server.mjs  use a different port
 *   VQ_DATA_DIR=/tmp/x node server.mjs   store progress.json somewhere else (tests use this)
 *
 * No dependencies — Node.js built-ins only. Binds to localhost only.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
// VQ_DATA_DIR lets automated tests use a throwaway folder instead of your real progress.
const DATA_DIR = process.env.VQ_DATA_DIR ? path.resolve(process.env.VQ_DATA_DIR) : path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'progress.json');
const HOST = '127.0.0.1';
const PORT = Number.parseInt(process.env.PORT ?? '', 10) || 4173;
const NO_OPEN = process.argv.includes('--no-open') || process.env.VERIFQUEST_NO_OPEN === '1';

const MAX_BODY_BYTES = 4 * 1024 * 1024; // progress JSON is tiny; 4 MB is generous
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

/* ────────────────────────── Progress sanitising ────────────────────────── */

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// Profile + PIN + cloud settings: only the profile (display name, badge) lives in progress.json.
// The PIN hash and cloud session/config never leave the browser's own storage.
const AVATARS = new Set(['chip', 'bug', 'wave', 'rocket', 'target', 'cap', 'radar', 'atom']);

function normalizeProfile(raw) {
  const rp = isObj(raw) ? raw : null;
  // Saves created before profiles were added are treated as already onboarded.
  const onboarded = rp && typeof rp.onboarded === 'boolean' ? rp.onboarded : true;
  const name =
    rp && typeof rp.name === 'string'
      ? rp.name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
      : '';
  return {
    name: name || (onboarded ? 'Engineer' : ''),
    avatar: rp && typeof rp.avatar === 'string' && AVATARS.has(rp.avatar) ? rp.avatar : 'chip',
    onboarded,
  };
}

function normalizeProgress(raw) {
  if (!isObj(raw)) return null;
  const now = new Date().toISOString();
  const num = (v, lo, hi, fallback) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.round(clamp(v, lo, hi)) : fallback;

  const lessons = {};
  if (isObj(raw.lessons)) {
    for (const [id, lp] of Object.entries(raw.lessons)) {
      if (!isObj(lp)) continue;
      lessons[id] = {
        completed: lp.completed === true,
        ...(typeof lp.completedAt === 'string' ? { completedAt: lp.completedAt } : {}),
        ...(typeof lp.notes === 'string' ? { notes: lp.notes.slice(0, 50_000) } : {}),
        ...(typeof lp.lastScore === 'number' ? { lastScore: Math.max(0, Math.round(lp.lastScore)) } : {}),
        ...(typeof lp.lastTotal === 'number' ? { lastTotal: Math.max(0, Math.round(lp.lastTotal)) } : {}),
      };
    }
  }

  const quizzes = Array.isArray(raw.quizzes)
    ? raw.quizzes
        .filter((q) => isObj(q) && typeof q.quizId === 'string')
        .slice(-500)
        .map((q) => ({
          id: typeof q.id === 'string' ? q.id : `quiz_${Math.random().toString(36).slice(2, 10)}`,
          quizId: q.quizId,
          ...(typeof q.lessonId === 'string' ? { lessonId: q.lessonId } : {}),
          title: typeof q.title === 'string' ? q.title : 'Quiz',
          score: Math.max(0, Math.round(Number(q.score) || 0)),
          total: Math.max(0, Math.round(Number(q.total) || 0)),
          at: typeof q.at === 'string' ? q.at : now,
          mode: q.mode === 'lesson' || q.mode === 'practice' || q.mode === 'mixed' ? q.mode : 'practice',
        }))
    : [];

  const flashcards = {};
  if (isObj(raw.flashcards)) {
    for (const [id, fc] of Object.entries(raw.flashcards)) {
      if (!isObj(fc)) continue;
      flashcards[id] = {
        box: clamp(Math.round(Number(fc.box) || 0), 0, 3),
        lastSeen: typeof fc.lastSeen === 'string' ? fc.lastSeen : '',
      };
    }
  }

  const sessions = Array.isArray(raw.sessions)
    ? raw.sessions
        .filter((s) => isObj(s) && typeof s.at === 'string' && Number.isFinite(Number(s.minutes)))
        .slice(-2000)
        .map((s) => ({
          id: typeof s.id === 'string' ? s.id : `sess_${Math.random().toString(36).slice(2, 10)}`,
          at: s.at,
          minutes: clamp(Math.round(Number(s.minutes)), 1, 1440),
          label: typeof s.label === 'string' ? s.label.slice(0, 120) : 'Focus session',
        }))
    : [];

  const tasks = {};
  if (isObj(raw.tasks)) {
    for (const [id, at] of Object.entries(raw.tasks)) {
      if (typeof at === 'string') tasks[id] = at;
    }
  }

  return {
    version: 1,
    startDate: typeof raw.startDate === 'string' && DATE_RE.test(raw.startDate) ? raw.startDate : '2027-01-01',
    dailyGoalMinutes: num(raw.dailyGoalMinutes, 15, 720, 150),
    theme: raw.theme === 'light' ? 'light' : 'dark',
    profile: normalizeProfile(raw.profile),
    lessons,
    quizzes,
    flashcards,
    sessions,
    tasks,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
  };
}

function readProgressFromDisk() {
  try {
    const text = fs.readFileSync(DATA_FILE, 'utf8');
    return normalizeProgress(JSON.parse(text));
  } catch {
    return null;
  }
}

function writeProgressToDisk(progress) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(progress, null, 2), 'utf8');
  fs.renameSync(tmp, DATA_FILE);
}

/* ───────────────────────────── HTTP helpers ────────────────────────────── */

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }

  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }
  if (rel === '/' || rel === '') rel = '/index.html';

  const filePath = path.resolve(DIST, `.${path.posix.normalize(rel)}`);
  const distWithSep = DIST.endsWith(path.sep) ? DIST : DIST + path.sep;
  if (filePath !== DIST && !filePath.startsWith(distWithSep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      // Unknown file without extension → let the client-side router handle it.
      if (!path.extname(filePath)) {
        return sendFile(req, res, path.join(DIST, 'index.html'), false);
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const immutable = filePath.includes(`${path.sep}assets${path.sep}`);
    sendFile(req, res, filePath, immutable);
  });
}

function sendFile(req, res, filePath, immutable) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const isHtml = ext === '.html';
    res.writeHead(200, {
      'Content-Type': MIME[ext] ?? 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

async function handleApi(req, res, pathname) {
  if (pathname !== '/api/progress') {
    return sendJson(res, 404, { ok: false, error: 'Unknown API endpoint' });
  }

  if (req.method === 'GET') {
    return sendJson(res, 200, { ok: true, progress: readProgressFromDisk() });
  }

  if (req.method === 'POST' || req.method === 'PUT') {
    let text;
    try {
      text = await readBody(req);
    } catch (err) {
      return sendJson(res, err.status ?? 400, { ok: false, error: err.message });
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Request body must be valid JSON' });
    }
    const candidate = isObj(parsed) && 'progress' in parsed ? parsed.progress : parsed;
    const normalized = normalizeProgress(candidate);
    if (!normalized) return sendJson(res, 400, { ok: false, error: 'Invalid progress payload' });
    try {
      writeProgressToDisk(normalized);
    } catch (err) {
      console.error('[verifquest] Could not write progress:', err.message);
      return sendJson(res, 500, { ok: false, error: 'Could not save progress to disk' });
    }
    return sendJson(res, 200, { ok: true, savedAt: new Date().toISOString() });
  }

  res.writeHead(405, { Allow: 'GET, POST' });
  res.end();
}

/* ──────────────────────────────── Server ───────────────────────────────── */

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('\n[verifquest] dist/index.html was not found.');
  console.error('             Run "npm.cmd run build" once (or use start.bat), then start again.\n');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const started = Date.now();
  let pathname = '/';
  try {
    pathname = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`).pathname;
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  const isApi = pathname.startsWith('/api/');
  const done = () => {
    if (isApi || process.env.VERIFQUEST_QUIET !== '1') {
      const ms = Date.now() - started;
      console.log(`  ${req.method?.padEnd(4)} ${pathname} → ${res.statusCode} (${ms} ms)`);
    }
  };
  res.on('finish', done);

  if (isApi) {
    handleApi(req, res, pathname).catch((err) => {
      console.error('[verifquest] API error:', err);
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: 'Internal server error' });
      else res.end();
    });
    return;
  }
  serveStatic(req, res, pathname);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n[verifquest] Port ${PORT} is already in use.`);
    console.error(`             VerifQuest may already be running — open http://localhost:${PORT}`);
    console.error('             or start on another port:  set PORT=4180 && node server.mjs\n');
  } else {
    console.error('[verifquest] Server error:', err);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const url = `http://localhost:${PORT}`;
  console.log('');
  console.log('  ┌──────────────────────────────────────────────────────┐');
  console.log('  │  VerifQuest — VLSI Verification Academy              │');
  console.log('  ├──────────────────────────────────────────────────────┤');
  console.log(`  │  App:      ${url.padEnd(40)} │`);
  console.log(`  │  Progress: ${path.relative(ROOT, DATA_FILE).padEnd(40)} │`);
  console.log('  │  Stop:     press Ctrl+C                              │');
  console.log('  └──────────────────────────────────────────────────────┘');
  console.log('');

  if (!NO_OPEN) {
    const opener =
      process.platform === 'win32'
        ? { cmd: 'cmd', args: ['/c', 'start', '', url] }
        : process.platform === 'darwin'
          ? { cmd: 'open', args: [url] }
          : { cmd: 'xdg-open', args: [url] };
    try {
      const child = spawn(opener.cmd, opener.args, { stdio: 'ignore', detached: true });
      child.on('error', () => {});
      child.unref();
    } catch {
      /* opening the browser is optional */
    }
  }
});

const shutdown = () => {
  console.log('\n[verifquest] Shutting down — your progress is saved. See you soon!');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 800).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
