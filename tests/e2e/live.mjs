// End-to-end verification of the LIVE GitHub Pages site (or any URL passed as argv[2]).
// Session 1 (fresh profile): boot, manifest/icons, service worker cache, 27 lessons, deep-dive
//   lesson, lab, practice, focus, settings/theme/backup handoff, reload persistence, offline
//   reload, mobile layout.
// Session 2 (fresh profile): first visit → go offline immediately → reload.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createChecker, launchChrome, PAGE_HELPERS as HELPERS, sleep } from './lib.mjs';

const SITE = process.argv[2] || process.env.VQ_SITE_URL || 'https://kbrpaani-hue.github.io/verifquest/';
const SW_CACHE = 'verifquest-v4';
const SHOTS = path.join(os.tmpdir(), 'vq-live-shots');
fs.rmSync(SHOTS, { recursive: true, force: true });
fs.mkdirSync(SHOTS, { recursive: true });

const { check, finish } = createChecker();
async function launch() {
  const s = await launchChrome({ width: 1440, height: 1000 });
  return {
    ...s,
    shot: (name) => s.shot(path.join(SHOTS, name + '.png')),
  };
}

/* ───────────────────────── Session 1 ───────────────────────── */
let s;
try {
  s = await launch('main');
  await s.send('Page.navigate', { url: SITE });

  const boot = await s.evaluate(`${HELPERS}
    const firstScreen = await waitFor(() => document.querySelector('.welcome-card, .app-shell'), 25000);
    const welcome = !!document.querySelector('.welcome-card');
    const welcomeTitle = document.querySelector('.welcome-title')?.textContent || '';
    const welcomeTheme = document.documentElement.dataset.theme;
    // The tab title is set in an effect right after the gate renders — wait for it before reading.
    if (welcome) await waitFor(() => document.title === 'Welcome · VerifQuest', 4000);
    const welcomeTitleTag = document.title;
    if (welcome) {
      setInput(document.getElementById('welcome-name'), 'Live Tester');
      document.querySelector('.avatar-option[aria-label="Radar"]')?.click();
      await sleep(150);
      byText('.welcome-form button', 'Start learning')?.click();
    }
    const mounted = await waitFor(() => document.querySelector('.app-shell'), 10000);
    await waitFor(() => /Saved/.test(document.querySelector('.sync-line')?.textContent || ''), 8000);
    await sleep(700);
    const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
    return {
      firstScreen, welcome, welcomeTitle, welcomeTheme, welcomeTitleTag, mounted,
      title: document.title, theme: document.documentElement.dataset.theme,
      hero: document.querySelector('.hero-title')?.textContent || '',
      sync: document.querySelector('.sync-line')?.textContent || '',
      statCards: document.querySelectorAll('.stat-card').length,
      lessonsNav: !!document.querySelector('a[href="#/lessons"]'),
      profile: stored.profile,
      chipName: document.querySelector('.profile-chip-name')?.textContent || '',
      url: location.href,
    };
  `);
  check('live site loads', boot.firstScreen === true && boot.mounted === true, boot.url);
  check('first visit shows the welcome screen (no account needed)', boot.welcome === true && /verification bench is ready/i.test(boot.welcomeTitle) && boot.welcomeTheme === 'dark' && /Welcome · VerifQuest/.test(boot.welcomeTitleTag), `${boot.welcomeTitle} · ${boot.welcomeTitleTag}`);
  check('welcome saves a local profile and opens the dashboard', boot.profile?.name === 'Live Tester' && boot.profile?.avatar === 'radar' && boot.profile?.onboarded === true && boot.chipName === 'Live Tester', JSON.stringify(boot.profile));
  check('page title is VerifQuest', /VerifQuest/.test(boot.title), boot.title);
  check('default theme is Dark · Silicon Bench', boot.theme === 'dark', boot.theme);
  check('dashboard hero shows countdown', /starts in \d+ days/i.test(boot.hero), boot.hero.trim().replace(/\s+/g, ' '));
  check('public site saves in browser (no disk API)', /Saved in browser/i.test(boot.sync), boot.sync.trim().replace(/\s+/g, ' '));
  check('telemetry stat cards render', boot.statCards >= 4, String(boot.statCards));
  await s.shot('live-01-dash-dark');

  /* manifest + icons */
  const man = await s.evaluate(`
    const base = new URL('./manifest.webmanifest', location.href).href;
    const res = await fetch(base);
    const m = await res.json();
    const icons = [];
    for (const ic of m.icons || []) {
      const url = new URL(ic.src, base).href;
      try { const r = await fetch(url); icons.push({ src: ic.src, status: r.status, type: r.headers.get('content-type') || '' }); }
      catch { icons.push({ src: ic.src, status: 0 }); }
    }
    return {
      contentType: res.headers.get('content-type') || '', name: m.name, short_name: m.short_name, display: m.display,
      start: new URL(m.start_url, base).pathname, scope: new URL(m.scope, base).pathname,
      theme: m.theme_color, bg: m.background_color, icons, shortcuts: (m.shortcuts || []).length,
    };
  `);
  const chromeManifest = await s.send('Page.getAppManifest');
  check('manifest parsed by Chrome with no errors', !chromeManifest.errors || chromeManifest.errors.length === 0, JSON.stringify(chromeManifest.errors || []).slice(0, 120));
  check('manifest served as application/manifest+json', /manifest\+json/.test(man.contentType), man.contentType);
  check('manifest identity + standalone display + shortcuts', man.short_name === 'VerifQuest' && man.display === 'standalone' && man.shortcuts === 4, `${man.short_name} / ${man.display} / ${man.shortcuts} shortcuts`);
  check('manifest resolves under /verifquest/', man.start === '/verifquest/' && man.scope === '/verifquest/', `start=${man.start} scope=${man.scope}`);
  check('manifest colors match Silicon Bench', man.theme === '#050910' && man.bg === '#050910', `${man.theme} / ${man.bg}`);
  check('all manifest icons load over HTTPS', man.icons.length >= 3 && man.icons.every((i) => i.status === 200), man.icons.map((i) => `${i.src}=${i.status}`).join(', '));

  /* service worker + cache */
  const sw = await s.evaluate(`${HELPERS}
    const reg = await Promise.race([navigator.serviceWorker.ready, sleep(15000).then(() => null)]);
    await sleep(900);
    const keys = await caches.keys();
    const cache = await caches.open('${SW_CACHE}');
    const cached = (await cache.keys()).map((r) => new URL(r.url).pathname);
    return { active: !!reg?.active, scope: reg?.scope || '', script: reg?.active?.scriptURL || '', keys, cached, controlled: !!navigator.serviceWorker.controller };
  `);
  check('service worker registered and active', sw.active === true && sw.script.endsWith('/verifquest/sw.js'), sw.script);
  check('service worker scope is /verifquest/', sw.scope.endsWith('/verifquest/'), sw.scope);
  check('page is controlled by the service worker', sw.controlled === true);
  check(`app-shell cache ${SW_CACHE} populated and older caches removed`, sw.keys.includes(SW_CACHE) && !sw.keys.includes('verifquest-v3') && !sw.keys.includes('verifquest-v2') && !sw.keys.includes('verifquest-v1'), sw.keys.join(','));
  const fontsCached = ['ibm-plex-sans-latin.woff2', 'space-grotesk-latin.woff2', 'jetbrains-mono-latin.woff2'].every((f) => sw.cached.some((p) => p.endsWith('/fonts/' + f)));
  check('offline fonts + icons precached', fontsCached && sw.cached.some((p) => p.endsWith('/icons/icon-512.png')), `${sw.cached.length} entries`);
  const assetsCached = sw.cached.filter((p) => /\/assets\/index-.*\.(js|css)$/.test(p));
  check('hashed JS/CSS precached during install (first-visit offline ready)', assetsCached.length >= 2, assetsCached.join(', ') || 'none yet');

  /* lessons list */
  const list = await s.evaluate(`${HELPERS}
    location.hash = '#/lessons'; await sleep(700);
    const text = document.body.innerText;
    return { cards: document.querySelectorAll('.lesson-card').length, head: document.querySelector('.topbar-title')?.textContent || '', has27: /27 lessons/.test(text), has156: /156 quiz questions/.test(text) };
  `);
  check('lessons list shows all 27 lesson cards', list.cards === 27 && list.has27 && list.has156, `${list.cards} cards · ${list.head}`);

  /* lesson: quiz, notes, completion */
  const lesson = await s.evaluate(`${HELPERS}
    location.hash = '#/lessons/numbers-gates-boolean';
    await waitFor(() => document.querySelector('.lesson-title'), 6000);
    await sleep(400);
    const title = document.querySelector('.lesson-title')?.textContent || '';
    const qs = [...document.querySelectorAll('.quiz-q')];
    for (const q of qs) { q.querySelector('.quiz-opt').click(); await sleep(30); }
    await sleep(300);
    const summary = document.querySelector('.quiz-summary')?.textContent || '';
    const explains = document.querySelectorAll('.quiz-explain').length;
    setInput(document.querySelector('.notes-area'), 'My notes: De Morgan turns AND into OR.');
    await sleep(900);
    byText('.lesson-aside button', 'Mark lesson complete')?.click();
    await sleep(350);
    const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
    return {
      title, count: qs.length, explains, summary,
      doneBadge: byText('.lesson-header .badge', 'Completed') !== undefined,
      notes: stored.lessons?.['numbers-gates-boolean']?.notes || '',
      completed: stored.lessons?.['numbers-gates-boolean']?.completed,
      lastScore: stored.lessons?.['numbers-gates-boolean']?.lastScore,
      quizzes: stored.quizzes?.length || 0,
    };
  `);
  check('lesson page title', lesson.title === 'Number Systems, Gates & Boolean Algebra', lesson.title);
  check('all quiz questions answered with explanations', lesson.count >= 5 && lesson.explains === lesson.count, `${lesson.explains}/${lesson.count}`);
  check('quiz summary appears with score', /%/.test(lesson.summary), lesson.summary.replace(/\s+/g, ' ').slice(0, 80));
  check('notes autosaved to localStorage', lesson.notes === 'My notes: De Morgan turns AND into OR.', lesson.notes);
  check('quiz result recorded', lesson.quizzes >= 1 && typeof lesson.lastScore === 'number', `quizzes=${lesson.quizzes} lastScore=${lesson.lastScore}`);
  check('lesson marked complete', lesson.completed === true && lesson.doneBadge);
  await s.shot('live-02-lesson-dark');

  /* deep-dive lesson: code blocks + no overflow */
  const deep = await s.evaluate(`${HELPERS}
    location.hash = '#/lessons/uvm-ral'; await sleep(700);
    window.scrollTo(0, 0); await sleep(200);
    const blocks = [...document.querySelectorAll('.code-block')];
    const overflowing = blocks.filter((b) => b.scrollWidth > b.clientWidth + 2).length;
    return {
      title: document.querySelector('.lesson-title')?.textContent || '',
      quiz: document.querySelectorAll('.quiz-q').length,
      blocks: blocks.length, overflowing,
      pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  `);
  check('deep-dive lesson (UVM RAL) renders with quiz + code', /RAL/i.test(deep.title) && deep.quiz >= 6 && deep.blocks >= 2, `${deep.title} · ${deep.quiz} questions · ${deep.blocks} code blocks`);
  check('desktop lesson has no horizontal overflow', deep.pageOverflow <= 1 && deep.overflowing === 0, `blocks=${deep.blocks} overflowing=${deep.overflowing} page=${deep.pageOverflow}px`);

  /* lab: gate explorer */
  const gates = await s.evaluate(`${HELPERS}
    location.hash = '#/lab?tab=gates'; await sleep(600);
    const chips = [...document.querySelectorAll('.gate-chips .chip')];
    chips.find((c) => c.textContent.trim() === 'XOR').click();
    await sleep(200);
    const before = document.querySelector('.gate-output strong')?.textContent;
    const groups = document.querySelectorAll('.bit-toggle-btns');
    [...groups[1].querySelectorAll('button')].find((b) => b.textContent.trim() === '0').click();
    await sleep(200);
    const after = document.querySelector('.gate-output strong')?.textContent;
    const rows = document.querySelectorAll('.truth-table tbody tr').length;
    chips.find((c) => c.textContent.trim() === 'NOT').click();
    await sleep(200);
    const notRows = document.querySelectorAll('.truth-table tbody tr').length;
    const bDisabled = document.querySelectorAll('.bit-toggle')[1]?.classList.contains('disabled');
    return { before, after, rows, notRows, bDisabled };
  `);
  check('XOR output 1 with B=1', gates.before === '1', String(gates.before));
  check('XOR output 0 after flipping B to 0', gates.after === '0', String(gates.after));
  check('2-input truth table has 4 rows', gates.rows === 4, String(gates.rows));
  check('NOT gate has 2 rows and disables B', gates.notRows === 2 && gates.bDisabled === true, `${gates.notRows}, disabled=${gates.bDisabled}`);
  await s.shot('live-03-lab-gates-dark');

  /* lab: base converter */
  const base = await s.evaluate(`${HELPERS}
    location.hash = '#/lab?tab=base'; await sleep(600);
    const input = document.getElementById('base-value');
    setInput(input, '255'); await sleep(200);
    const outs = [...document.querySelectorAll('.base-out-value')].map((el) => el.textContent);
    setInput(input, '12G'); await sleep(200);
    const err = document.querySelector('.base-error')?.textContent || '';
    setInput(document.getElementById('base-value'), '255'); await sleep(200);
    setInput(document.getElementById('base-from'), 'bin'); await sleep(250);
    const converted = document.getElementById('base-value').value;
    setInput(document.getElementById('base-value'), '1010'); await sleep(250);
    const outsBin = [...document.querySelectorAll('.base-out-value')].map((el) => el.textContent);
    const bits = [...document.querySelectorAll('.bit-cell.one .bit-value')].map((el) => el.textContent).join('');
    return { outs, err, outsBin, bits, converted };
  `);
  check('decimal 255 → binary/octal/hex', base.outs[0] === '1111 1111' && base.outs[1] === '377' && base.outs[3] === 'FF', base.outs.join(' | '));
  check('invalid input shows error', /not a valid decimal/i.test(base.err), base.err.slice(0, 60));
  check('switching base converts current value', base.converted === '11111111', String(base.converted));
  check('binary 1010 → decimal 10 and hex A', base.outsBin[2] === '10' && base.outsBin[3] === 'A', base.outsBin.join(' | '));
  check('bit view shows two 1s', base.bits === '11', base.bits);

  /* lab: snippets bank */
  const snips = await s.evaluate(`${HELPERS}
    location.hash = '#/lab?tab=snippets'; await sleep(600);
    const search = document.querySelector('.snippet-search, input[type="search"]');
    const before = document.querySelectorAll('.snippet-card, .code-block').length;
    return { before, hasSearch: !!search, text: document.querySelector('.snippet-list, .lab-main, main')?.innerText || '' };
  `);
  check('snippets bank shows the expanded library', snips.before >= 18 && /UVM RAL adapter|SPI master transfer/i.test(snips.text), `${snips.before} snippet cards`);

  /* flashcards */
  const cards = await s.evaluate(`${HELPERS}
    location.hash = '#/practice?tab=flashcards'; await sleep(600);
    const startProgress = document.querySelector('.flash-progress-row')?.textContent || '';
    const front1 = document.querySelector('.flash-front')?.textContent || '';
    const hasBackBefore = !!document.querySelector('.flash-back');
    byText('.flash-actions button', 'Show answer').click(); await sleep(200);
    const hasBack = !!document.querySelector('.flash-back');
    byText('.flash-actions button', 'Got it').click(); await sleep(300);
    const front2 = document.querySelector('.flash-front')?.textContent || '';
    const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
    const boxes = Object.values(stored.flashcards || {}).map((c) => c.box);
    const progressText = document.querySelector('.flash-progress-row')?.textContent || '';
    return { startProgress, front1, hasBackBefore, hasBack, front2, boxes, progressText };
  `);
  check('flashcard deck starts at Card 1 of 80', /Card 1 of 80/.test(cards.startProgress), cards.startProgress.replace(/\s+/g, ' ').trim());
  check('flashcard answer hidden before reveal', cards.hasBackBefore === false);
  check('flashcard answer shown after reveal', cards.hasBack === true);
  check('flashcard advances after rating', cards.front1 !== cards.front2 && /Card 2 of 80/.test(cards.progressText), cards.progressText.replace(/\s+/g, ' ').trim());
  check('flashcard box promoted to 1', cards.boxes.includes(1), JSON.stringify(cards.boxes));
  await s.shot('live-04-flashcards-dark');

  /* practice: mixed challenge */
  const mixed = await s.evaluate(`${HELPERS}
    location.hash = '#/practice?tab=quizzes'; await sleep(600);
    byText('.quiz-hero-cta button', 'Start Mixed Challenge').click(); await sleep(400);
    const title = document.querySelector('.quiz-title')?.textContent || '';
    const qs = [...document.querySelectorAll('.quiz-q')];
    for (const q of qs) { q.querySelectorAll('.quiz-opt')[1].click(); await sleep(15); }
    await sleep(350);
    const summary = document.querySelector('.quiz-summary')?.textContent || '';
    const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
    const rec = (stored.quizzes || []).filter((q) => q.quizId === 'mixed');
    return { title, count: qs.length, hasSummary: !!summary, mixedCount: rec.length, mixedTotal: rec[0]?.total };
  `);
  check('mixed challenge starts', /Mixed Challenge/i.test(mixed.title), mixed.title);
  check('10 questions in mixed quiz', mixed.count === 10, String(mixed.count));
  check('mixed quiz summary appears', mixed.hasSummary);
  check('mixed quiz recorded with total 10', mixed.mixedCount >= 1 && mixed.mixedTotal === 10, `count=${mixed.mixedCount} total=${mixed.mixedTotal}`);

  /* focus timer */
  const focus = await s.evaluate(`${HELPERS}
    location.hash = '#/focus'; await sleep(600);
    const initial = document.querySelector('.focus-time')?.textContent;
    byText('.focus-actions button', 'Start focus').click(); await sleep(1600);
    const running = { time: document.querySelector('.focus-time')?.textContent, title: document.title, label: document.querySelector('.focus-mode-label')?.textContent };
    byText('.focus-actions button', 'Pause').click(); await sleep(250);
    const pausedLabel = document.querySelector('.focus-mode-label')?.textContent;
    const pausedTime = document.querySelector('.focus-time')?.textContent;
    await sleep(700);
    const stillPaused = document.querySelector('.focus-time')?.textContent;
    byText('.focus-actions button', 'Reset').click(); await sleep(200);
    const reset = document.querySelector('.focus-time')?.textContent;
    return { initial, running, pausedLabel, pausedTime, stillPaused, reset };
  `);
  check('timer starts at 25:00', focus.initial === '25:00', focus.initial);
  check('timer counts down while running', focus.running.time !== '25:00' && /^(24:5[0-9])$/.test(focus.running.time || ''), focus.running.time);
  check('tab title shows countdown', (focus.running.title || '').endsWith('Focus · VerifQuest'), focus.running.title);
  check('timer pauses', focus.pausedLabel === 'Paused' && focus.stillPaused === focus.pausedTime, `${focus.pausedTime} → ${focus.stillPaused}`);
  check('timer resets to 25:00', focus.reset === '25:00', focus.reset);
  await s.shot('live-05-focus-dark');

  /* roadmap */
  const roadmap = await s.evaluate(`${HELPERS}
    location.hash = '#/roadmap'; await sleep(700);
    const text = document.body.innerText;
    return { phases: document.querySelectorAll('.phase-card').length, timeline: !!document.querySelector('.timeline'), hasRal: /RAL/i.test(text), hasCapstone: /capstone/i.test(text) };
  `);
  check('roadmap renders 8 phase cards + timeline with new topics', roadmap.phases === 8 && roadmap.timeline && roadmap.hasRal && roadmap.hasCapstone, `${roadmap.phases} phases`);

  /* settings: theme toggle dark → light + goal preset + backup handoff UI */
  const settings = await s.evaluate(`${HELPERS}
    location.hash = '#/settings'; await sleep(600);
    const initialTheme = document.documentElement.dataset.theme;
    document.querySelector('.topbar button.icon-btn[aria-label="Toggle light or dark theme"]').click(); await sleep(350);
    const newTheme = document.documentElement.dataset.theme;
    byText('.settings-field .chip', '2h').click(); await sleep(300);
    const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
    // paste-import a backup that also includes a lesson completed on "another device"
    const backup = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
    backup.lessons = backup.lessons || {};
    backup.lessons['capstone-uvm-axi-lite'] = { completed: true, completedAt: new Date().toISOString(), notes: 'imported on live site' };
    byText('.settings-actions button', 'Import from text').click(); await sleep(200);
    setInput(document.getElementById('paste-backup'), JSON.stringify(backup)); await sleep(150);
    byText('#paste-backup-panel button', 'Import pasted backup').click(); await sleep(400);
    const importMsg = document.querySelector('.inline-msg-box.ok')?.textContent || '';
    const afterImport = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
    return {
      date: document.getElementById('start-date')?.value, initialTheme, newTheme,
      goal: document.getElementById('daily-goal')?.value, storedGoal: stored.dailyGoalMinutes, storedTheme: stored.theme,
      storageText: document.querySelector('#data .storage-status')?.textContent || '',
      hasCopy: !!byText('.settings-actions button', 'Copy backup'),
      importMsg: importMsg.trim(), importedCapstone: afterImport.lessons?.['capstone-uvm-axi-lite']?.completed === true,
    };
  `);
  check('start date defaults to 2027-01-01', settings.date === '2027-01-01', settings.date);
  check('theme toggles dark → light', settings.initialTheme === 'dark' && settings.newTheme === 'light' && settings.storedTheme === 'light', `${settings.initialTheme} → ${settings.newTheme} (saved=${settings.storedTheme})`);
  check('daily goal preset 2h sets 120 minutes', settings.goal === '120' && settings.storedGoal === 120, `slider=${settings.goal} stored=${settings.storedGoal}`);
  check('settings shows "Saved in browser" storage status', /browser/i.test(settings.storageText), settings.storageText.replace(/\s+/g, ' ').slice(0, 110));
  check('copy + paste-import backup handoff works on the live site', settings.hasCopy && /imported successfully/i.test(settings.importMsg) && settings.importedCapstone, settings.importMsg);
  await s.shot('live-06-settings-light');

  /* light theme dashboard screenshot */
  await s.evaluate(`location.hash = '#/'; await new Promise((r) => setTimeout(r, 800)); window.scrollTo(0, 0);`);
  await sleep(400);
  await s.shot('live-07-dash-light');

  /* online reload → persistence + fonts */
  await s.send('Page.reload', { ignoreCache: true });
  const persist = await s.evaluate(`${HELPERS}
    await waitFor(() => document.querySelector('.app-shell'), 20000);
    await waitFor(() => /Saved/.test(document.querySelector('.sync-line')?.textContent || ''), 8000);
    await sleep(500);
    const themeAfterReload = document.documentElement.dataset.theme;
    const syncAfterReload = document.querySelector('.sync-line')?.textContent || '';
    location.hash = '#/lessons/numbers-gates-boolean'; await sleep(700);
    const done = byText('.lesson-header .badge', 'Completed') !== undefined;
    const notes = document.querySelector('.notes-area')?.value || '';
    await document.fonts.ready;
    return {
      themeAfterReload, syncAfterReload, done, notes,
      profileName: document.querySelector('.profile-chip-name')?.textContent || '',
      welcomeAgain: !!document.querySelector('.welcome-card'),
      mono: document.fonts.check('600 16px "JetBrains Mono"'),
      display: document.fonts.check('700 24px "Space Grotesk"'),
      body: document.fonts.check('400 16px "IBM Plex Sans"'),
      stored: JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}').dailyGoalMinutes,
    };
  `);
  check('online reload keeps light theme', persist.themeAfterReload === 'light', persist.themeAfterReload);
  check('online reload keeps the local profile and skips the welcome screen', persist.profileName === 'Live Tester' && persist.welcomeAgain === false, `${persist.profileName} · welcome=${persist.welcomeAgain}`);
  check('online reload keeps lesson completion + notes', persist.done === true && /De Morgan/.test(persist.notes), persist.notes);
  check('online reload keeps daily goal', persist.stored === 120, String(persist.stored));
  check('self-hosted fonts load from GitHub Pages', persist.mono && persist.display && persist.body, `mono=${persist.mono} display=${persist.display} body=${persist.body}`);
  check('sync still says Saved in browser after reload', /Saved in browser/i.test(persist.syncAfterReload), persist.syncAfterReload.trim());

  /* offline reload (site visited twice now, so assets are cached) */
  await s.setOffline(true);
  await s.send('Page.reload', { ignoreCache: true });
  await sleep(1200);
  const off = await s.evaluate(`${HELPERS}
    const mounted = await waitFor(() => document.querySelector('.app-shell'), 15000);
    await waitFor(() => /Saved/.test(document.querySelector('.sync-line')?.textContent || ''), 6000);
    const theme = document.documentElement.dataset.theme;
    const sync = document.querySelector('.sync-line')?.textContent || '';
    const mono = document.fonts.check('600 16px "JetBrains Mono"');
    const display = document.fonts.check('700 24px "Space Grotesk"');
    location.hash = '#/'; await sleep(700);
    const hero = document.querySelector('.hero-title')?.textContent || '';
    location.hash = '#/lessons'; await sleep(700);
    const cards = document.querySelectorAll('.lesson-card').length;
    return { mounted, theme, hero, sync, mono, display, cards };
  `);
  check('offline reload renders the app from the service worker cache', off.mounted === true && off.cards === 27, `${off.cards} lesson cards`);
  check('offline keeps saved light theme + countdown', off.theme === 'light' && /starts in \d+ days/i.test(off.hero), `${off.theme} · ${off.hero.trim().replace(/\s+/g, ' ')}`);
  check('offline falls back to "Saved in browser"', /Saved in browser/i.test(off.sync), off.sync.trim());
  check('offline fonts render', off.mono && off.display, `mono=${off.mono} display=${off.display}`);
  await s.setOffline(false);

  /* mobile layout */
  await s.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const mobile = await s.evaluate(`${HELPERS}
    location.hash = '#/'; await sleep(800); window.scrollTo(0, 0);
    if (document.documentElement.dataset.theme === 'light') { document.querySelector('.topbar button.icon-btn[aria-label="Toggle light or dark theme"]')?.click(); await sleep(500); }
    const sb = getComputedStyle(document.querySelector('.sidebar')).display;
    const mb = getComputedStyle(document.querySelector('.mobile-bar')).display;
    const mn = getComputedStyle(document.querySelector('.mobile-nav')).display;
    const overflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    return { sb, mb, mn, overflowX, theme: document.documentElement.dataset.theme };
  `);
  check('mobile hides sidebar, shows mobile bar + nav', mobile.sb === 'none' && mobile.mb === 'flex' && mobile.mn === 'flex');
  check('mobile dashboard has no horizontal overflow', mobile.overflowX <= 1, `overflow=${mobile.overflowX}px · theme=${mobile.theme}`);
  await sleep(300);
  await s.shot('live-08-mobile-dark');
  await s.evaluate(`location.hash = '#/lessons/numbers-gates-boolean'; await new Promise((r) => setTimeout(r, 700));`);
  const mobLesson = await s.evaluate(`return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, title: document.querySelector('.lesson-title')?.textContent || '' };`);
  check('mobile lesson page has no horizontal overflow', mobLesson.overflow <= 1 && /Number Systems/.test(mobLesson.title), `overflow=${mobLesson.overflow}px · ${mobLesson.title}`);
  await s.send('Emulation.clearDeviceMetricsOverride');

  /* network / console issue report — the runtime host check means no /api/progress probe here */
  const bad = s.issues.bad;
  const failed = s.issues.failed.filter((f) => !/ERR_ABORTED/.test(f));
  const consoleNoise = s.issues.console.filter((c) => !/favicon/i.test(c));
  console.log('  info: loadingFailed → ' + (failed.length ? [...new Set(failed)].join(' | ') : 'none'));
  check('no failed requests (4xx/5xx) on the live site', bad.length === 0, bad.slice(0, 3).join(' | '));
  check('no console errors or warnings', consoleNoise.length === 0, consoleNoise.slice(0, 3).join(' || '));
} catch (err) {
  check('live session threw', false, String(err.message || err).slice(0, 300));
} finally {
  if (s) await s.close();
}

/* ───────────────────────── Session 2: first-visit offline ───────────────────────── */
let s2;
try {
  s2 = await launch('firstvisit');
  await s2.send('Page.navigate', { url: SITE });
  const first = await s2.evaluate(`${HELPERS}
    const mounted = await waitFor(() => document.querySelector('.welcome-card, .app-shell'), 25000);
    const welcome = !!document.querySelector('.welcome-card');
    const reg = await Promise.race([navigator.serviceWorker.ready, sleep(15000).then(() => null)]);
    await sleep(1400);
    if (welcome) {
      byText('.welcome-form button', 'Start learning')?.click();
      await waitFor(() => document.querySelector('.app-shell'), 8000);
    }
    const cache = await caches.open('${SW_CACHE}');
    const cached = (await cache.keys()).map((r) => new URL(r.url).pathname);
    return { mounted, welcome, onboarded: !!document.querySelector('.app-shell'), controlled: !!navigator.serviceWorker.controller, active: !!reg?.active,
      cssRules: [...document.styleSheets].reduce((n, sh) => { try { return n + sh.cssRules.length; } catch { return n; } }, 0),
      assets: cached.filter((p) => /\\/assets\\/index-.*\\.(js|css)$/.test(p)), cachedCount: cached.length };
  `);
  check('fresh visit: welcome loads and service worker takes control', first.mounted && first.welcome && first.onboarded && first.controlled && first.active && first.cssRules > 100, `welcome=${first.welcome} controlled=${first.controlled} active=${first.active} cssRules=${first.cssRules}`);
  check('fresh visit: hashed JS + CSS precached for true offline use', first.assets.length >= 2, `${first.assets.length} assets in cache (${first.cachedCount} entries): ${first.assets.map((p) => p.split('/').pop()).join(', ')}`);
  await s2.setOffline(true);
  await s2.send('Page.reload', { ignoreCache: true });
  await sleep(2500);
  const second = await s2.evaluate(`${HELPERS}
    const mounted = await waitFor(() => document.querySelector('.app-shell'), 8000);
    await waitFor(() => /Saved/.test(document.querySelector('.sync-line')?.textContent || ''), 4000);
    await sleep(400);
    return { mounted, sync: document.querySelector('.sync-line')?.textContent || '', hero: document.querySelector('.hero-title')?.textContent || '',
      mono: document.fonts.check('600 16px "JetBrains Mono"'), display: document.fonts.check('700 24px "Space Grotesk"'),
      statCards: document.querySelectorAll('.stat-card').length, bodyLen: document.body.innerText.trim().length };
  `);
  check('first-visit offline reload renders the app', second.mounted === true && second.statCards >= 4, second.mounted ? `${second.statCards} stat cards` : `body text length=${second.bodyLen}`);
  check('first-visit offline shows browser storage + fonts', /Saved in browser/i.test(second.sync) && second.mono && second.display, `sync="${second.sync.trim()}" fonts=${second.mono}/${second.display}`);
  await s2.setOffline(false);
  const consoleNoise2 = s2.issues.console.filter((c) => !/favicon/i.test(c) && !/ERR_INTERNET_DISCONNECTED|Failed to fetch|offline/i.test(c));
  check('first-visit session: no unexpected console errors', consoleNoise2.length === 0, consoleNoise2.slice(0, 3).join(' || '));
} catch (err) {
  check('first-visit offline session threw', false, String(err.message || err).slice(0, 300));
} finally {
  if (s2) await s2.close();
}

const failed = finish();
process.exit(failed.length ? 1 : 0);
