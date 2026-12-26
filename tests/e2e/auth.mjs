// Login / profile / device PIN lock / optional cloud sync end-to-end checks.
// Cloud calls go to a stubbed Supabase REST API injected before the app loads — no real network.
import { createChecker, launchChrome, PAGE_HELPERS as HELPERS, removeDir, sleep, startLocalServer } from './lib.mjs';

const CLOUD_URL = 'https://mock.supabase.co';
const CLOUD_KEY = 'sb_publishable_1234567890abcdefghijklmnop';

// In-page fetch stub for the Supabase auth + REST endpoints. `window.__cloudMock.requests` records every
// call (method, path, query, parsed body, headers) so the checks can assert exactly what the app sent.
const CLOUD_MOCK_JS = `
(() => {
  const realFetch = window.fetch.bind(window);
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
  const state = { requests: [], mode: 'ok', remoteState: null, user: { id: 'user-1', email: 'student@example.com' }, latency: 25 };
  try { state.mode = localStorage.getItem('vq-mock-mode') || 'ok'; } catch (e) {}
  window.__cloudMock = state;
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : (input && input.url) || String(input);
    if (!url.startsWith('${CLOUD_URL}/')) return realFetch(input, init);
    const u = new URL(url);
    const method = String(init.method || 'GET').toUpperCase();
    let body = null;
    try { body = init.body ? JSON.parse(init.body) : null; } catch (e) {}
    const headers = {};
    try { new Headers(init.headers || {}).forEach((v, k) => { headers[k] = v; }); } catch (e) {}
    state.requests.push({ method, path: u.pathname, query: u.search, body, headers });
    await new Promise((r) => setTimeout(r, state.latency));
    if (state.mode === 'network-error') throw new TypeError('Failed to fetch');
    const p = u.pathname;
    if (method === 'POST' && p === '/auth/v1/otp') {
      if (state.mode === 'otp-rate-limit') return json({ msg: 'email rate limit exceeded' }, 429);
      return json({});
    }
    if (method === 'POST' && p === '/auth/v1/verify') {
      if (!body || body.token !== '123456') return json({ error_description: 'Invalid OTP' }, 403);
      const email = body.email || state.user.email;
      return json({ access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3600, user: { id: state.user.id, email } });
    }
    if (method === 'POST' && p === '/auth/v1/token') {
      if (state.mode === 'refresh-error') return json({ error_description: 'Invalid Refresh Token' }, 400);
      return json({ access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 3600, user: { id: state.user.id, email: state.user.email } });
    }
    if (method === 'POST' && p === '/auth/v1/logout') return new Response(null, { status: 204 });
    if (method === 'GET' && p === '/rest/v1/progress') {
      if (state.mode === 'pull-error') return json({ message: 'database unavailable' }, 500);
      return json(state.remoteState ? [{ state: state.remoteState }] : []);
    }
    if (method === 'POST' && p === '/rest/v1/progress') {
      if (state.mode === 'push-error') return json({ message: 'database unavailable' }, 500);
      state.remoteState = body && body.state;
      return new Response(null, { status: 201 });
    }
    return json({ message: 'not mocked' }, 404);
  };
})();
`;

const { check, finish } = createChecker();
const server = await startLocalServer();
let chrome;

async function runTest(name, fn) {
  try {
    await fn();
  } catch (err) {
    check(name + ' (threw)', false, String(err.message || err).slice(0, 320));
  }
}

function remoteState(overrides = {}) {
  return {
    version: 1,
    startDate: '2027-01-01',
    dailyGoalMinutes: 90,
    theme: 'dark',
    profile: { name: 'Riya Cloud', avatar: 'atom', onboarded: true },
    lessons: {
      'numbers-gates-boolean': {
        completed: true,
        completedAt: '2026-12-24T10:00:00.000Z',
        notes: 'from the cloud copy',
        lastScore: 5,
        lastTotal: 6,
      },
    },
    quizzes: [
      {
        id: 'q-cloud',
        quizId: 'numbers-gates-boolean',
        lessonId: 'numbers-gates-boolean',
        score: 5,
        total: 6,
        at: '2026-12-24T10:00:00.000Z',
      },
    ],
    flashcards: {},
    sessions: [],
    tasks: {},
    updatedAt: new Date(Date.now() + 900).toISOString(),
    ...overrides,
  };
}

try {
  chrome = await launchChrome({ width: 1440, height: 1000 });
  const { send, evaluate, issues } = chrome;
  await send('Page.addScriptToEvaluateOnNewDocument', { source: CLOUD_MOCK_JS });
  await send('Page.navigate', { url: server.url + '/#/' });
  await sleep(1500);

  /* ── 1. Welcome gate → local profile ─────────────────────────── */
  await runTest('welcome screen: local profile with no account', async () => {
    const r = await evaluate(`${HELPERS}
      await waitFor(() => document.querySelector('.welcome-card'), 8000);
      await waitFor(() => document.title === 'Welcome · VerifQuest', 4000);
      const title = document.title;
      const themeBefore = document.documentElement.dataset.theme;
      document.querySelector('.gate .icon-btn')?.click();
      await sleep(320);
      const themeAfter = document.documentElement.dataset.theme;
      document.querySelector('.gate .icon-btn')?.click();
      await sleep(320);
      const options = [...document.querySelectorAll('.avatar-option')].map((b) => b.getAttribute('aria-label'));
      document.querySelector('.avatar-option[aria-label="Radar"]')?.click();
      await sleep(120);
      const checked = document.querySelector('.avatar-option[aria-checked="true"]')?.getAttribute('aria-label');
      const appHidden = !document.querySelector('.app-shell');
      setInput(document.getElementById('welcome-name'), '  Riya   Sharma  ');
      byText('.welcome-form button', 'Start learning')?.click();
      await waitFor(() => document.querySelector('.hero-title'), 8000);
      await sleep(450);
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      return {
        title, themeBefore, themeAfter, options, checked, appHidden,
        profile: stored.profile,
        chip: document.querySelector('.profile-chip-name')?.textContent || '',
        lock: localStorage.getItem('verifquest:lock:v1'),
        bodyText: document.body.innerText.includes('Settings'),
      };
    `);
    check('brand-new profile lands on the welcome screen', /Welcome · VerifQuest/.test(r.title) && r.appHidden === true, r.title);
    check('welcome theme toggle works before any sign-in', r.themeBefore === 'dark' && r.themeAfter === 'light' && r.bodyText === true, `${r.themeBefore} → ${r.themeAfter}`);
    check('welcome offers 8 badge options', r.options.length === 8 && r.options.includes('Silicon chip') && r.options.includes('Radar'), r.options.join(', '));
    check('welcome saves the sanitized name + chosen badge', r.checked === 'Radar' && r.profile?.name === 'Riya Sharma' && r.profile?.avatar === 'radar' && r.profile?.onboarded === true, JSON.stringify(r.profile));
    check('sidebar profile chip shows the new profile', r.chip === 'Riya Sharma', r.chip);
    check('onboarding needs no PIN, no account and no cloud project', r.lock === null);
  });

  /* ── 2. Profile editor ───────────────────────────────────────── */
  await runTest('settings: profile editor updates name + badge', async () => {
    const r = await evaluate(`${HELPERS}
      location.hash = '#/settings'; await sleep(700);
      const before = document.getElementById('settings-profile-name')?.value || '';
      setInput(document.getElementById('settings-profile-name'), 'Riya S.');
      document.querySelector('#profile .avatar-option[aria-label="Rocket"]')?.click();
      await sleep(150);
      byText('#profile .profile-actions button', 'Save profile')?.click();
      await sleep(350);
      const flash = document.querySelector('#profile .inline-msg.ok')?.textContent || '';
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      return {
        before, flash: flash.trim(), profile: stored.profile,
        chip: document.querySelector('.profile-chip-name')?.textContent || '',
        topbar: document.querySelector('.topbar-profile-name')?.textContent || '',
      };
    `);
    check('profile editor loads the current name', r.before === 'Riya Sharma', r.before);
    check('saving a new name + badge updates progress and the shell', /Profile saved/.test(r.flash) && r.profile?.name === 'Riya S.' && r.profile?.avatar === 'rocket' && r.chip === 'Riya S.' && r.topbar === 'Riya', `${r.chip} / ${r.topbar}`);
  });

  /* ── 3. PIN setup validation + hashed storage ────────────────── */
  await runTest('PIN setup: validation and hashed storage', async () => {
    const r = await evaluate(`${HELPERS}
      byText('#security .settings-actions button', 'Set up PIN')?.click(); await sleep(250);
      const setInputs = (a, b) => { setInput(document.getElementById('settings-pin-new'), a); setInput(document.getElementById('settings-pin-confirm'), b); };
      setInputs('12ab', '12ab'); await sleep(80);
      byText('#security .pin-form-actions button', 'Turn on PIN lock')?.click(); await sleep(300);
      const shortMsg = document.querySelector('#security .inline-msg-box')?.textContent?.trim() || '';
      setInputs('2468', '2469'); await sleep(80);
      byText('#security .pin-form-actions button', 'Turn on PIN lock')?.click(); await sleep(300);
      const mismatchMsg = document.querySelector('#security .inline-msg-box')?.textContent?.trim() || '';
      const noRecord = localStorage.getItem('verifquest:lock:v1');
      setInputs('2468', '2468'); await sleep(80);
      byText('#security .pin-form-actions button', 'Turn on PIN lock')?.click();
      await waitFor(() => /PIN lock is on/.test(document.querySelector('#security .security-status')?.textContent || ''), 8000);
      await sleep(200);
      const lockRaw = localStorage.getItem('verifquest:lock:v1') || '';
      const lock = JSON.parse(lockRaw || '{}');
      const progressRaw = localStorage.getItem('verifquest:progress:v1') || '';
      return {
        shortMsg, mismatchMsg, noRecord, lock, lockRaw, progressRaw,
        status: document.querySelector('#security .security-status')?.textContent || '',
        lockBtn: !!document.querySelector('.topbar button[aria-label="Lock VerifQuest now"]'),
        actions: [...document.querySelectorAll('#security .settings-actions button')].map((b) => b.textContent.trim()),
      };
    `);
    check('PIN form rejects a too-short PIN', /4 to 8 digits/.test(r.shortMsg), r.shortMsg);
    check('PIN form rejects mismatched PINs and stores nothing yet', /do not match/.test(r.mismatchMsg) && r.noRecord === null, r.mismatchMsg);
    check(
      'valid PIN is stored as a salted PBKDF2 hash (no plaintext PIN)',
      r.lock.version === 1 && r.lock.iterations === 120000 && /^[0-9a-f]{32}$/.test(r.lock.salt || '') && /^[0-9a-f]{64}$/.test(r.lock.hash || '') &&
        !r.lockRaw.includes('2468') && !r.progressRaw.includes(r.lock.hash || 'no-hash') && !r.progressRaw.includes('2468'),
      `iterations=${r.lock.iterations}`,
    );
    check('settings reports PIN lock on and offers lock / change / remove', /PIN lock is on/.test(r.status) && r.lockBtn && r.actions.some((a) => /Change PIN/.test(a)) && r.actions.some((a) => /Remove PIN/.test(a)), r.actions.join(' | '));
  });

  /* ── 4. Reload → locked; wrong PIN, cooldown, correct PIN unlocks ── */
  await runTest('lock screen: reload locked, wrong PIN, cooldown, unlock', async () => {
    await send('Page.reload', { ignoreCache: true });
    await sleep(1600);
    let r = await evaluate(`${HELPERS}
      await waitFor(() => document.querySelector('.lock-card'), 8000);
      await waitFor(() => document.title === 'Locked · VerifQuest', 4000);
      await sleep(250);
      return {
        title: document.title,
        lockTitle: document.querySelector('.lock-title')?.textContent || '',
        lockSub: document.querySelector('.lock-sub')?.textContent || '',
        avatar: document.querySelector('.lock-avatar .vq-avatar')?.dataset.avatar || '',
        appHidden: !document.querySelector('.app-shell'),
      };
    `);
    check('reload shows the lock screen before the app', /Locked · VerifQuest/.test(r.title) && r.appHidden && /Welcome back, Riya S\./.test(r.lockTitle) && r.avatar === 'rocket', `${r.title} · ${r.lockTitle}`);
    check('lock screen explains the PIN stays on this device', /safe on this device/i.test(r.lockSub), r.lockSub);

    r = await evaluate(`${HELPERS}
      const submit = async (pin, wait) => {
        setInput(document.getElementById('lock-pin'), pin);
        await sleep(60);
        document.querySelector('.lock-form button[type="submit"]')?.click();
        await sleep(wait || 550);
        const input = document.getElementById('lock-pin');
        return {
          err: document.querySelector('.lock-error')?.textContent?.trim() || '',
          value: input?.value || '',
          disabled: !!input?.disabled,
          btn: document.querySelector('.lock-form button[type="submit"]')?.textContent?.trim() || '',
        };
      };
      const e1 = await submit('0000');
      const e2 = await submit('1111');
      const e3 = await submit('2222');
      const e4 = await submit('3333');
      let cooldown = { err: '', disabled: false, btn: '' };
      for (let i = 0; i < 12; i++) {
        cooldown = await submit('4444', 700);
        if (cooldown.disabled) break;
      }
      return { e1, e2, e3, e4, cooldown, stillLocked: !!document.querySelector('.lock-card') };
    `);
    check('wrong PIN shows remaining attempts and clears the field', /Incorrect PIN\. 4 attempts left/.test(r.e1.err) && r.e1.value === '', r.e1.err);
    check('attempt counter counts down', /3 attempts left/.test(r.e2.err) && /2 attempts left/.test(r.e3.err) && /1 attempt left before a short pause/.test(r.e4.err), [r.e2.err, r.e3.err, r.e4.err].join(' | '));
    check('5 wrong attempts trigger a 10-second cooldown and disable entry', /Too many attempts\. Try again in \d+ seconds?/i.test(r.cooldown.err) && r.cooldown.disabled === true && /Wait \d+s/.test(r.cooldown.btn) && r.stillLocked === true, `${r.cooldown.err} · ${r.cooldown.btn}`);

    // Reloading clears the in-memory cooldown; the correct PIN then unlocks.
    await send('Page.reload', { ignoreCache: true });
    await sleep(1500);
    r = await evaluate(`${HELPERS}
      await waitFor(() => document.querySelector('.lock-card'), 8000);
      await sleep(200);
      setInput(document.getElementById('lock-pin'), '2468');
      await sleep(60);
      document.querySelector('.lock-form button[type="submit"]')?.click();
      await waitFor(() => document.querySelector('.app-shell'), 8000);
      await sleep(450);
      return {
        title: document.title,
        shell: !!document.querySelector('.app-shell'),
        locked: !!document.querySelector('.lock-card'),
        hash: location.hash,
        chip: document.querySelector('.profile-chip-name')?.textContent || '',
        pinStatus: document.querySelector('#security .security-status')?.textContent || '',
      };
    `);
    check('correct PIN unlocks to the page underneath with progress intact', r.shell && !r.locked && /Settings/.test(r.title) && r.hash === '#/settings' && r.chip === 'Riya S.' && /PIN lock is on/.test(r.pinStatus), `${r.title} · ${r.hash} · ${r.chip}`);
  });

  /* ── 5. Lock now + forgot PIN (reset lock without losing progress) ── */
  await runTest('lock now + forgot PIN clears only the lock', async () => {
    const r = await evaluate(`${HELPERS}
      document.querySelector('.topbar button[aria-label="Lock VerifQuest now"]')?.click();
      await waitFor(() => document.querySelector('.lock-card'), 5000);
      await sleep(250);
      const lockedNow = !!document.querySelector('.lock-card');
      byText('.lock-form button', 'Forgot PIN?')?.click();
      await sleep(250);
      const panelText = document.querySelector('.lock-forgot-panel')?.textContent || '';
      const hasPinInput = !!document.getElementById('lock-pin');
      byText('.lock-forgot-actions button', 'Clear PIN & unlock')?.click();
      await waitFor(() => document.querySelector('.app-shell'), 6000);
      await sleep(500);
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      return {
        lockedNow, panelText, hasPinInput,
        unlocked: !!document.querySelector('.app-shell') && !document.querySelector('.lock-card'),
        lockRemoved: localStorage.getItem('verifquest:lock:v1') === null,
        lockBtnGone: !document.querySelector('.topbar button[aria-label="Lock VerifQuest now"]'),
        status: document.querySelector('#security .security-status')?.textContent || '',
        profile: stored.profile,
      };
    `);
    check('topbar lock button locks instantly (no reload)', r.lockedNow === true && r.hasPinInput === false);
    check('Forgot PIN? explains the lock and offers to clear it', /does not encrypt your progress/i.test(r.panelText) && /Clear PIN & unlock/.test(r.panelText), r.panelText.replace(/\s+/g, ' ').slice(0, 100));
    check('clearing the PIN unlocks, removes only the lock record and keeps the profile', r.unlocked && r.lockRemoved && r.lockBtnGone && /No PIN set/.test(r.status) && r.profile?.name === 'Riya S.' && r.profile?.avatar === 'rocket', `${r.status.trim().slice(0, 40)} · ${JSON.stringify(r.profile)}`);
  });

  /* ── 6. Set → change (5-digit) → remove PIN ──────────────────── */
  await runTest('PIN change + removal flows', async () => {
    const r = await evaluate(`${HELPERS}
      byText('#security .settings-actions button', 'Set up PIN')?.click(); await sleep(250);
      setInput(document.getElementById('settings-pin-new'), '1357');
      setInput(document.getElementById('settings-pin-confirm'), '1357');
      await sleep(80);
      byText('#security .pin-form-actions button', 'Turn on PIN lock')?.click();
      await waitFor(() => /PIN lock is on/.test(document.querySelector('#security .security-status')?.textContent || ''), 8000);
      await sleep(200);

      byText('#security .settings-actions button', 'Change PIN')?.click(); await sleep(250);
      setInput(document.getElementById('settings-pin-current'), '0000');
      setInput(document.getElementById('settings-pin-new'), '97531');
      setInput(document.getElementById('settings-pin-confirm'), '97531');
      await sleep(80);
      byText('#security .pin-form-actions button', 'Update PIN')?.click();
      await waitFor(() => /Current PIN is incorrect/.test(document.querySelector('#security .inline-msg-box')?.textContent || ''), 8000);
      const wrongMsg = document.querySelector('#security .inline-msg-box')?.textContent?.trim() || '';
      setInput(document.getElementById('settings-pin-current'), '1357');
      await sleep(80);
      byText('#security .pin-form-actions button', 'Update PIN')?.click();
      await waitFor(() => /PIN updated/.test(document.querySelector('#security .inline-msg-box')?.textContent || ''), 8000);
      const updatedMsg = document.querySelector('#security .inline-msg-box')?.textContent?.trim() || '';

      document.querySelector('.topbar button[aria-label="Lock VerifQuest now"]')?.click();
      await waitFor(() => document.querySelector('.lock-card'), 5000);
      await sleep(220);
      setInput(document.getElementById('lock-pin'), '1357');
      await sleep(60);
      document.querySelector('.lock-form button[type="submit"]')?.click();
      await waitFor(() => !!document.querySelector('.lock-error'), 8000);
      await sleep(150);
      const oldErr = document.querySelector('.lock-error')?.textContent?.trim() || '';
      setInput(document.getElementById('lock-pin'), '97531');
      await sleep(60);
      document.querySelector('.lock-form button[type="submit"]')?.click();
      await waitFor(() => document.querySelector('.app-shell'), 8000);
      await sleep(450);
      const unlocked = !document.querySelector('.lock-card');

      byText('#security .settings-actions button', 'Remove PIN')?.click(); await sleep(250);
      setInput(document.getElementById('settings-pin-current'), '1111');
      await sleep(80);
      byText('#security .pin-form-actions button', 'Remove PIN lock')?.click();
      await waitFor(() => (document.querySelector('#security .inline-msg-box')?.textContent || '').includes('Incorrect PIN. The lock was not removed'), 8000);
      const wrongRemove = document.querySelector('#security .inline-msg-box')?.textContent?.trim() || '';
      setInput(document.getElementById('settings-pin-current'), '97531');
      await sleep(80);
      byText('#security .pin-form-actions button', 'Remove PIN lock')?.click();
      await waitFor(() => /PIN lock removed/.test(document.querySelector('#security .inline-msg-box')?.textContent || ''), 8000);
      await sleep(300);
      return {
        wrongMsg, updatedMsg, oldErr, unlocked, wrongRemove,
        removedMsg: document.querySelector('#security .inline-msg-box')?.textContent?.trim() || '',
        lockRemoved: localStorage.getItem('verifquest:lock:v1') === null,
        status: document.querySelector('#security .security-status')?.textContent || '',
        setBtn: !!byText('#security .settings-actions button', 'Set up PIN'),
        hasTopbarLock: !!document.querySelector('.topbar button[aria-label="Lock VerifQuest now"]'),
      };
    `);
    check('Change PIN rejects a wrong current PIN', /Current PIN is incorrect/.test(r.wrongMsg), r.wrongMsg);
    check('Change PIN updates the hash so the new 5-digit PIN unlocks and the old one does not', /PIN updated/.test(r.updatedMsg) && /Incorrect PIN/.test(r.oldErr) && r.unlocked === true, `${r.updatedMsg} | old PIN: ${r.oldErr}`);
    check('Remove PIN requires the current PIN', /Incorrect PIN\. The lock was not removed/.test(r.wrongRemove), r.wrongRemove);
    check('Remove PIN clears the lock and restores the Set up PIN button', /PIN lock removed/.test(r.removedMsg) && r.lockRemoved && r.hasTopbarLock === false && /No PIN set/.test(r.status) && r.setBtn === true, r.removedMsg);
  });

  /* ── 7. Account page: cloud connect validation + walkthrough ─── */
  await runTest('account page: connect validation + setup walkthrough', async () => {
    const r = await evaluate(`${HELPERS}
      document.querySelector('.profile-chip')?.click();
      await waitFor(() => document.querySelector('.login-layout'), 6000);
      await sleep(450);
      const title = document.title;
      const topTitle = document.querySelector('.topbar-title')?.textContent || '';
      const banner = document.querySelector('.auth-banner')?.textContent || '';
      const navActive = !!document.querySelector('.profile-chip.active') && !!document.querySelector('.topbar-profile.active');
      const side = document.querySelector('.login-side')?.textContent || '';
      byText('.auth-connect button', 'Connect project')?.click(); await sleep(280);
      const errEmpty = document.querySelector('.auth-connect .inline-msg-box')?.textContent?.trim() || '';
      setInput(document.getElementById('login-project-url'), 'not a url');
      setInput(document.getElementById('login-anon-key'), 'shortkey');
      await sleep(80);
      byText('.auth-connect button', 'Connect project')?.click(); await sleep(280);
      const errUrl = document.querySelector('.auth-connect .inline-msg-box')?.textContent?.trim() || '';
      setInput(document.getElementById('login-project-url'), 'https://mock.supabase.co/some/path');
      setInput(document.getElementById('login-anon-key'), 'short');
      await sleep(80);
      byText('.auth-connect button', 'Connect project')?.click(); await sleep(280);
      const errKey = document.querySelector('.auth-connect .inline-msg-box')?.textContent?.trim() || '';
      const storedConfig = localStorage.getItem('verifquest:cloud:config:v1');
      document.querySelector('.auth-help summary')?.click(); await sleep(300);
      const sql = document.querySelector('.auth-help .code-block code')?.textContent || '';
      const steps = document.querySelectorAll('.auth-steps li').length;
      return { title, topTitle, banner, navActive, side, errEmpty, errUrl, errKey, storedConfig, sql, steps };
    `);
    check('profile chip opens the Account & sync page', /Account & sync/.test(r.title) && r.topTitle === 'Account & sync' && r.navActive === true, `${r.title} / ${r.topTitle}`);
    check('unconfigured page explains cloud is optional and shows the local device', /Cloud sync isn't connected yet/i.test(r.banner) && /Off \(optional\)/.test(r.side) && /PIN lock/.test(r.side) && /Riya S\./.test(r.side), r.banner.replace(/\s+/g, ' ').slice(0, 70));
    check('connect form validates empty, malformed URL and short key without saving', /Enter your Supabase project URL/.test(r.errEmpty) && /valid URL/.test(r.errUrl) && /too short/.test(r.errKey) && r.storedConfig === null, [r.errEmpty, r.errUrl, r.errKey].join(' | '));
    check('setup walkthrough lists steps + the RLS SQL schema', r.steps >= 4 && /create table if not exists public\.progress/i.test(r.sql) && /enable row level security/i.test(r.sql) && /auth\.uid\(\) = user_id/i.test(r.sql), `${r.steps} steps, SQL ${r.sql.length} chars`);
  });

  /* ── 8. Connect a project + email one-time-code sign in + first sync ── */
  await runTest('email OTP sign-in and first cloud sync', async () => {
    const r = await evaluate(`${HELPERS}
      await waitFor(() => document.getElementById('login-project-url'), 5000);
      setInput(document.getElementById('login-project-url'), '  https://mock.supabase.co/some/path  ');
      setInput(document.getElementById('login-anon-key'), '  ${CLOUD_KEY}  ');
      await sleep(80);
      byText('.auth-connect button', 'Connect project')?.click();
      await waitFor(() => document.getElementById('login-email'), 5000);
      await sleep(350);
      const config = JSON.parse(localStorage.getItem('verifquest:cloud:config:v1') || 'null');
      const notice1 = document.querySelector('.auth-signin .inline-msg-box')?.textContent?.trim() || '';
      const chipSub = document.querySelector('.profile-chip-sub')?.textContent?.trim() || '';

      setInput(document.getElementById('login-email'), 'not-an-email');
      await sleep(80);
      document.querySelector('.auth-form button[type="submit"]')?.click();
      await waitFor(() => /valid email address/i.test(document.querySelector('.auth-signin .inline-msg-box')?.textContent || ''), 4000);
      const badEmail = document.querySelector('.auth-signin .inline-msg-box')?.textContent?.trim() || '';
      const otpCallsAfterBadEmail = window.__cloudMock.requests.filter((x) => x.path === '/auth/v1/otp').length;

      setInput(document.getElementById('login-email'), '  Student@Example.com ');
      await sleep(80);
      document.querySelector('.auth-form button[type="submit"]')?.click();
      await waitFor(() => document.getElementById('login-code'), 6000);
      await sleep(350);
      const otpReq = window.__cloudMock.requests.find((x) => x.path === '/auth/v1/otp');
      const codeHead = document.querySelector('.auth-code-head')?.textContent?.trim() || '';

      setInput(document.getElementById('login-code'), '000000');
      await sleep(80);
      document.querySelector('.auth-form button[type="submit"]')?.click();
      await waitFor(() => /invalid or has expired/i.test(document.querySelector('.auth-signin .inline-msg-box')?.textContent || ''), 6000);
      const wrongCode = document.querySelector('.auth-signin .inline-msg-box')?.textContent?.trim() || '';
      const stillCode = !!document.getElementById('login-code');

      setInput(document.getElementById('login-code'), '123456');
      await sleep(80);
      document.querySelector('.auth-form button[type="submit"]')?.click();
      await waitFor(() => document.querySelector('.auth-signed-in'), 6000);
      await waitFor(() => /Synced/.test(document.querySelector('.auth-identity .pill')?.textContent || ''), 8000);
      await sleep(450);

      const reqs = window.__cloudMock.requests;
      const verifyReqs = reqs.filter((x) => x.path === '/auth/v1/verify');
      const verifyReq = verifyReqs[verifyReqs.length - 1];
      const verifyCount = verifyReqs.length;
      const pullReq = reqs.find((x) => x.method === 'GET' && x.path === '/rest/v1/progress');
      const pushReq = [...reqs].reverse().find((x) => x.method === 'POST' && x.path === '/rest/v1/progress');
      const session = JSON.parse(localStorage.getItem('verifquest:cloud:session:v1') || 'null');
      const facts = [...document.querySelectorAll('.auth-facts dd')].map((d) => d.textContent.trim());
      return {
        config, notice1, chipSub, badEmail, otpCallsAfterBadEmail, otpReq, codeHead, wrongCode, stillCode,
        verifyReq, verifyCount, pullReq, pushReq, session,
        email: document.querySelector('.auth-identity-text strong')?.textContent || '',
        host: document.querySelector('.auth-identity-text span')?.textContent || '',
        pill: document.querySelector('.auth-identity .pill')?.textContent?.trim() || '',
        facts,
        chipSubAfter: document.querySelector('.profile-chip-sub')?.textContent?.trim() || '',
        mockRemote: window.__cloudMock.remoteState,
      };
    `);
    check('valid project URL + anon key connects and normalises the URL to its origin', r.config?.url === CLOUD_URL && r.config?.anonKey === CLOUD_KEY && /Cloud project connected/.test(r.notice1), JSON.stringify(r.config));
    check('profile chip invites sign-in once a project is connected', r.chipSub === 'Sign in to sync', r.chipSub);
    check('invalid email is rejected before any network call', /valid email address/i.test(r.badEmail) && r.otpCallsAfterBadEmail === 0, r.badEmail);
    check(
      'email code request is normalised and sent to Supabase /auth/v1/otp',
      r.otpReq?.method === 'POST' && r.otpReq?.body?.email === 'student@example.com' && r.otpReq?.body?.create_user === true && r.otpReq?.headers?.apikey === CLOUD_KEY,
      JSON.stringify(r.otpReq?.body),
    );
    check('code step addresses the email and explains the code', /student@example\.com/.test(r.codeHead) && /sign-in code/i.test(r.codeHead), r.codeHead.replace(/\s+/g, ' ').slice(0, 90));
    check('wrong code shows the friendly invalid/expired message and stays on the code step', /invalid or has expired/i.test(r.wrongCode) && r.stillCode === true, r.wrongCode);
    check(
      'correct code exchanges for a session via /auth/v1/verify (after the rejected attempt)',
      r.verifyCount === 2 && r.verifyReq?.method === 'POST' && r.verifyReq?.body?.type === 'email' && r.verifyReq?.body?.email === 'student@example.com' && r.verifyReq?.body?.token === '123456' &&
        r.session?.accessToken === 'access-1' && r.session?.refreshToken === 'refresh-1' && r.session?.userId === 'user-1' && r.session?.email === 'student@example.com' && typeof r.session?.expiresAt === 'number' && r.session.expiresAt > Date.now(),
      JSON.stringify({ token: r.verifyReq?.body?.token, userId: r.session?.userId }),
    );
    check('signed-in panel shows identity, project host and Synced status', r.email === 'student@example.com' && /mock\.supabase\.co/.test(r.host) && r.pill === 'Synced', `${r.email} · ${r.pill}`);
    check(
      'first sync pulls the (empty) row then pushes local progress with the user JWT',
      r.pullReq?.method === 'GET' && /select=state/.test(r.pullReq.query) && /user_id=eq\.user-1/.test(r.pullReq.query) && r.pullReq?.headers?.authorization === 'Bearer access-1' && r.pullReq?.headers?.apikey === CLOUD_KEY &&
        r.pushReq?.method === 'POST' && /on_conflict=user_id/.test(r.pushReq.query) && r.pushReq?.body?.user_id === 'user-1' && r.pushReq?.body?.state?.profile?.name === 'Riya S.' && r.pushReq?.body?.updated_at === r.pushReq?.body?.state?.updatedAt &&
        r.pushReq?.headers?.authorization === 'Bearer access-1' && /resolution=merge-duplicates/.test(r.pushReq?.headers?.prefer || '') && r.pushReq?.headers?.apikey === CLOUD_KEY,
      `push profile=${r.pushReq?.body?.state?.profile?.name} prefer=${r.pushReq?.headers?.prefer}`,
    );
    check('cloud status is reflected in the sidebar chip', r.chipSubAfter === 'Cloud synced', r.chipSubAfter);
  });

  /* ── 9. Remote-newer pull, local push, server/network errors, sign out ── */
  await runTest('cloud pull / push / error handling / sign out / rate limit', async () => {
    const remote = remoteState();
    let r = await evaluate(`${HELPERS}
      window.__cloudMock.remoteState = ${JSON.stringify(remote)};
      byText('.auth-signed-in button', 'Sync now')?.click();
      await waitFor(() => /Pulled newer progress/.test(document.querySelector('.auth-signed-in .inline-msg-box')?.textContent || ''), 8000);
      await waitFor(() => /Synced/.test(document.querySelector('.auth-identity .pill')?.textContent || ''), 8000);
      await sleep(350);
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      return {
        stored,
        msg: document.querySelector('.auth-signed-in .inline-msg-box')?.textContent?.trim() || '',
        pill: document.querySelector('.auth-identity .pill')?.textContent?.trim() || '',
        chip: document.querySelector('.profile-chip-name')?.textContent || '',
        avatar: document.querySelector('.profile-chip .vq-avatar')?.dataset.avatar || '',
        sideName: document.querySelector('.login-side-title')?.textContent || '',
        sideAvatar: document.querySelector('.login-device-head .vq-avatar')?.dataset.avatar || '',
        goal: document.getElementById('daily-goal')?.value,
      };
    `);
    check(
      'newer cloud progress is pulled and adopted (profile, goal, lesson notes)',
      r.stored.profile?.name === 'Riya Cloud' && r.stored.profile?.avatar === 'atom' && r.stored.dailyGoalMinutes === 90 &&
        r.stored.lessons?.['numbers-gates-boolean']?.notes === 'from the cloud copy' && r.stored.lessons?.['numbers-gates-boolean']?.completed === true &&
        /Pulled newer progress/.test(r.msg) && r.pill === 'Synced',
      `${r.stored.profile?.name}/${r.stored.profile?.avatar} goal=${r.stored.dailyGoalMinutes} · ${r.msg}`,
    );
    check('adopted cloud state updates the sidebar chip and the account page', r.chip === 'Riya Cloud' && r.avatar === 'atom' && r.sideName === 'Riya Cloud' && r.sideAvatar === 'atom', `${r.chip}/${r.avatar}`);

    // Wait past the remote copy's timestamp, then make a local change: it must win and be pushed.
    await sleep(1200);
    r = await evaluate(`${HELPERS}
      location.hash = '#/practice?tab=flashcards'; await sleep(650);
      byText('.flash-actions button', 'Show answer')?.click(); await sleep(180);
      byText('.flash-actions button', 'Got it')?.click();
      await sleep(2400);
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      const pushes = window.__cloudMock.requests.filter((x) => x.method === 'POST' && x.path === '/rest/v1/progress');
      const last = pushes[pushes.length - 1];
      return {
        localFlash: stored.flashcards || {},
        remoteFlash: (window.__cloudMock.remoteState && window.__cloudMock.remoteState.flashcards) || {},
        pushCount: pushes.length,
        lastPushFlash: (last && last.body && last.body.state && last.body.state.flashcards) || {},
        reqs: window.__cloudMock.requests.map((x) => x.method + ' ' + x.path),
      };
    `);
    check(
      'local change after a pull wins (newest updatedAt) and is pushed to the cloud row',
      Object.keys(r.localFlash).length >= 1 && JSON.stringify(r.remoteFlash) === JSON.stringify(r.localFlash) && JSON.stringify(r.lastPushFlash) === JSON.stringify(r.localFlash),
      `local=${Object.keys(r.localFlash).length} remote=${Object.keys(r.remoteFlash).length} pushes=${r.pushCount}`,
    );

    // Network failure → Sync problem + friendly message; retry recovers.
    r = await evaluate(`${HELPERS}
      window.__cloudMock.mode = 'network-error';
      location.hash = '#/practice?tab=flashcards'; await sleep(650);
      byText('.flash-actions button', 'Show answer')?.click(); await sleep(180);
      byText('.flash-actions button', 'Got it')?.click();
      await sleep(2100);
      location.hash = '#/login'; await sleep(650);
      const offlinePill = document.querySelector('.auth-identity .pill')?.textContent?.trim() || '';
      const offlineMsg = document.querySelector('.auth-signed-in .inline-msg-box')?.textContent?.trim() || '';
      const offlineClass = document.querySelector('.auth-signed-in .inline-msg-box')?.className || '';

      window.__cloudMock.mode = 'pull-error';
      byText('.auth-signed-in button', 'Sync now')?.click();
      await waitFor(() => /database unavailable/.test(document.querySelector('.auth-signed-in .inline-msg-box')?.textContent || ''), 6000);
      const serverPill = document.querySelector('.auth-identity .pill')?.textContent?.trim() || '';
      const serverMsg = document.querySelector('.auth-signed-in .inline-msg-box')?.textContent?.trim() || '';

      window.__cloudMock.mode = 'ok';
      byText('.auth-signed-in button', 'Sync now')?.click();
      await waitFor(() => /Synced/.test(document.querySelector('.auth-identity .pill')?.textContent || ''), 8000);
      await sleep(350);
      return {
        offlinePill, offlineMsg, offlineClass, serverPill, serverMsg,
        recoveredPill: document.querySelector('.auth-identity .pill')?.textContent?.trim() || '',
        recoveredBox: !!document.querySelector('.auth-signed-in .inline-msg-box'),
      };
    `);
    check('network failure shows "Sync problem" with a plain-language message', r.offlinePill === 'Sync problem' && /Could not reach the cloud service/.test(r.offlineMsg) && /bad/.test(r.offlineClass), r.offlineMsg);
    check('server 500 on pull shows "Sync problem" and the server message', r.serverPill === 'Sync problem' && /database unavailable/.test(r.serverMsg), r.serverMsg);
    check('Sync now recovers to "Synced" once the service is back', r.recoveredPill === 'Synced' && r.recoveredBox === false, r.recoveredPill);

    // Sign out: revokes the token, clears the session, keeps the local project + progress.
    r = await evaluate(`${HELPERS}
      byText('.auth-signed-in button', 'Sign out')?.click();
      await waitFor(() => document.getElementById('login-email'), 6000);
      await sleep(400);
      const logout = window.__cloudMock.requests.filter((x) => x.path === '/auth/v1/logout').pop();
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      return {
        logout,
        session: localStorage.getItem('verifquest:cloud:session:v1'),
        config: JSON.parse(localStorage.getItem('verifquest:cloud:config:v1') || 'null'),
        notice: document.querySelector('.auth-signin .inline-msg-box')?.textContent?.trim() || '',
        emailForm: !!document.getElementById('login-email'),
        storedName: stored.profile?.name,
        flashCount: Object.keys(stored.flashcards || {}).length,
        chipSub: document.querySelector('.profile-chip-sub')?.textContent?.trim() || '',
        sideCloud: [...document.querySelectorAll('.login-status-list dd')].map((d) => d.textContent.trim())[1] || '',
      };
    `);
    check(
      'Sign out calls /auth/v1/logout, clears the session but keeps project + local progress',
      r.logout?.method === 'POST' && r.logout?.headers?.authorization === 'Bearer access-1' && r.session === null && r.config?.url === CLOUD_URL &&
        r.emailForm === true && /Signed out on this device/.test(r.notice) && r.storedName === 'Riya Cloud' && r.flashCount >= 1 && r.chipSub === 'Sign in to sync' && /Connected — not signed in/.test(r.sideCloud),
      `${r.notice} · chip=${r.chipSub} · side=${r.sideCloud}`,
    );

    // Rate-limited OTP request → plain-language hint.
    r = await evaluate(`${HELPERS}
      window.__cloudMock.mode = 'otp-rate-limit';
      setInput(document.getElementById('login-email'), 'student@example.com');
      await sleep(80);
      document.querySelector('.auth-form button[type="submit"]')?.click();
      await waitFor(() => /Too many emails requested/.test(document.querySelector('.auth-signin .inline-msg-box')?.textContent || ''), 6000);
      const msg = document.querySelector('.auth-signin .inline-msg-box')?.textContent?.trim() || '';
      const stillEmail = !!document.getElementById('login-email');
      window.__cloudMock.mode = 'ok';
      return { msg, stillEmail };
    `);
    check('Supabase 429 rate limit is explained in plain language', /Too many emails requested/.test(r.msg) && r.stillEmail === true, r.msg);

    // Disconnect removes config + session and restores the setup view.
    r = await evaluate(`${HELPERS}
      byText('.auth-footnote button', 'Disconnect')?.click();
      await waitFor(() => document.querySelector('.auth-banner'), 5000);
      await sleep(400);
      return {
        config: localStorage.getItem('verifquest:cloud:config:v1'),
        session: localStorage.getItem('verifquest:cloud:session:v1'),
        banner: document.querySelector('.auth-banner')?.textContent || '',
        chipSub: document.querySelector('.profile-chip-sub')?.textContent?.trim() || '',
        sideCloud: [...document.querySelectorAll('.login-status-list dd')].map((d) => d.textContent.trim())[1] || '',
      };
    `);
    check('Disconnect removes the project + session and restores the setup view', r.config === null && r.session === null && /isn't connected yet/i.test(r.banner) && r.chipSub === 'Sign in & sync' && r.sideCloud === 'Off (optional)', r.chipSub);
  });

  /* ── 10. Restored session refreshes across reload; expired refresh signs out ── */
  await runTest('session refresh across reload + rejected refresh token', async () => {
    await evaluate(`
      localStorage.setItem('verifquest:cloud:config:v1', JSON.stringify({ url: '${CLOUD_URL}', anonKey: '${CLOUD_KEY}' }));
      localStorage.setItem('verifquest:cloud:session:v1', JSON.stringify({ accessToken: 'access-1', refreshToken: 'refresh-1', expiresAt: Date.now() + 4000, email: 'student@example.com', userId: 'user-1' }));
    `);
    await send('Page.reload', { ignoreCache: true });
    await sleep(1600);
    let r = await evaluate(`${HELPERS}
      await waitFor(() => document.querySelector('.auth-signed-in'), 10000);
      await waitFor(() => /Synced/.test(document.querySelector('.auth-identity .pill')?.textContent || ''), 8000);
      await sleep(450);
      const session = JSON.parse(localStorage.getItem('verifquest:cloud:session:v1') || 'null');
      return {
        reqs: window.__cloudMock.requests.map((x) => x.method + ' ' + x.path),
        session,
        pill: document.querySelector('.auth-identity .pill')?.textContent?.trim() || '',
        chip: document.querySelector('.profile-chip-name')?.textContent || '',
        chipSub: document.querySelector('.profile-chip-sub')?.textContent?.trim() || '',
        locked: !!document.querySelector('.lock-card'),
      };
    `);
    check(
      'reload with a nearly-expired session refreshes the token, then syncs',
      r.reqs.includes('POST /auth/v1/token') && r.reqs.includes('GET /rest/v1/progress') && r.session?.accessToken === 'access-2' && r.session?.refreshToken === 'refresh-2' && r.pill === 'Synced',
      r.reqs.join(' → '),
    );
    check('reload keeps the cloud profile, chip and no lock screen', r.chip === 'Riya Cloud' && r.chipSub === 'Cloud synced' && r.locked === false, `${r.chip} · ${r.chipSub}`);

    // A rejected refresh token (4xx) ends the session and explains why on the sign-in form.
    await evaluate(`
      localStorage.setItem('vq-mock-mode', 'refresh-error');
      localStorage.setItem('verifquest:cloud:config:v1', JSON.stringify({ url: '${CLOUD_URL}', anonKey: '${CLOUD_KEY}' }));
      localStorage.setItem('verifquest:cloud:session:v1', JSON.stringify({ accessToken: 'access-1', refreshToken: 'dead-token', expiresAt: Date.now() + 2000, email: 'student@example.com', userId: 'user-1' }));
    `);
    await send('Page.reload', { ignoreCache: true });
    await sleep(1700);
    r = await evaluate(`${HELPERS}
      await waitFor(() => document.getElementById('login-email'), 10000);
      await sleep(400);
      const msg = document.querySelector('.auth-signin .inline-msg-box')?.textContent?.trim() || '';
      const session = localStorage.getItem('verifquest:cloud:session:v1');
      const config = localStorage.getItem('verifquest:cloud:config:v1');
      localStorage.removeItem('vq-mock-mode');
      byText('.auth-footnote button', 'Disconnect')?.click();
      await waitFor(() => document.querySelector('.auth-banner'), 5000);
      return { msg, session, config: !!config, refreshCalls: window.__cloudMock.requests.filter((x) => x.path === '/auth/v1/token').length };
    `);
    check('a rejected refresh token signs out and shows "session expired" on the sign-in form', /Your session expired\. Sign in again/.test(r.msg) && r.session === null && r.config === true && r.refreshCalls >= 1, r.msg);
  });

  /* ── 11. Pre-profile saves stay onboarded ─────────────────────── */
  await runTest('legacy save without a profile opens as an onboarded Engineer', async () => {
    await evaluate(`
      localStorage.removeItem('vq-mock-mode');
      localStorage.removeItem('verifquest:lock:v1');
      localStorage.removeItem('verifquest:cloud:config:v1');
      localStorage.removeItem('verifquest:cloud:session:v1');
      const legacy = {
        version: 1, startDate: '2027-01-01', dailyGoalMinutes: 120, theme: 'dark',
        lessons: { 'numbers-gates-boolean': { completed: true, completedAt: '2026-12-20T10:00:00.000Z' } },
        quizzes: [], flashcards: {}, sessions: [], tasks: {}, updatedAt: new Date().toISOString(),
      };
      localStorage.setItem('verifquest:progress:v1', JSON.stringify(legacy));
      location.hash = '#/';
    `);
    await send('Page.reload', { ignoreCache: true });
    await sleep(1600);
    const r = await evaluate(`${HELPERS}
      await waitFor(() => document.querySelector('.app-shell, .welcome-card'), 8000);
      location.hash = '#/'; await sleep(600);
      await waitFor(() => document.querySelector('.hero-title'), 6000);
      await sleep(300);
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      return {
        welcome: !!document.querySelector('.welcome-card'),
        hero: !!document.querySelector('.hero-title'),
        profile: stored.profile,
        chip: document.querySelector('.profile-chip-name')?.textContent || '',
        lock: localStorage.getItem('verifquest:lock:v1'),
        done: stored.lessons?.['numbers-gates-boolean']?.completed,
      };
    `);
    check('pre-profile saves open the dashboard as an onboarded Engineer (no welcome, no lock)', r.welcome === false && r.hero === true && r.profile?.name === 'Engineer' && r.profile?.avatar === 'chip' && r.profile?.onboarded === true && r.chip === 'Engineer' && r.done === true && r.lock === null, JSON.stringify(r.profile));
  });

  await runTest('console is clean', async () => {
    const consoleErrors = issues.console.filter((c) => !/favicon/i.test(c));
    check('no console errors or warnings during the auth flows', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' || '));
  });
} catch (err) {
  console.error('FATAL', err);
  check('auth run completed', false, String(err.message || err).slice(0, 320));
} finally {
  if (chrome) await chrome.close();
  server.stop();
  removeDir(server.dataDir);
  const failed = finish();
  process.exit(failed.length ? 1 : 0);
}
