// Desktop smoke test: boots server.mjs on a free port with a throwaway data folder,
// then drives the production build in headless Chrome via raw CDP.
import fs from 'node:fs';
import { createChecker, launchChrome, PAGE_HELPERS as IN_PAGE_HELPERS, removeDir, sleep, startLocalServer } from './lib.mjs';

const { check, finish } = createChecker();
const server = await startLocalServer();
let chrome;

async function runTest(name, fn) {
  try {
    await fn();
  } catch (err) {
    check(name + ' (threw)', false, String(err.message || err).slice(0, 240));
  }
}

try {
  chrome = await launchChrome({ width: 1440, height: 1000 });
  const { send, evaluate, issues } = chrome;
  await send('Page.navigate', { url: server.url + '/#/' });
  await sleep(1500);

  await runTest('first run: welcome screen creates a local profile', async () => {
    const r = await evaluate(`${IN_PAGE_HELPERS}
      await waitFor(() => document.querySelector('.welcome-card'), 8000);
      const title = document.querySelector('.welcome-title')?.textContent || '';
      const options = document.querySelectorAll('.avatar-option').length;
      const checkedBefore = document.querySelector('.avatar-option[aria-checked="true"]')?.getAttribute('aria-label') || '';
      setInput(document.getElementById('welcome-name'), 'Ananya Rao');
      document.querySelector('.avatar-option[aria-label="Waveform"]')?.click();
      await sleep(150);
      byText('.welcome-form button', 'Start learning')?.click();
      await waitFor(() => document.querySelector('.hero-title'), 8000);
      await sleep(300);
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      return {
        title, options, checkedBefore,
        hero: !!document.querySelector('.hero-title'),
        welcomeGone: !document.querySelector('.welcome-card'),
        profile: stored.profile,
        chipName: document.querySelector('.profile-chip-name')?.textContent || '',
        avatar: document.querySelector('.profile-chip .vq-avatar')?.dataset.avatar || '',
      };
    `);
    check('welcome screen appears on a brand-new profile', /verification bench is ready/i.test(r.title), r.title);
    check('welcome offers 8 badges with chip selected by default', r.options === 8 && r.checkedBefore === 'Silicon chip', `${r.options} options, default=${r.checkedBefore}`);
    check('welcome saves name + badge and opens the dashboard', r.hero && r.welcomeGone && r.profile?.name === 'Ananya Rao' && r.profile?.avatar === 'wave' && r.profile?.onboarded === true, JSON.stringify(r.profile));
    check('sidebar profile chip shows the new profile', r.chipName === 'Ananya Rao' && r.avatar === 'wave', `${r.chipName}/${r.avatar}`);
  });

  await runTest('initial load shows dashboard, disk sync and server progress', async () => {
    const r = await evaluate(`${IN_PAGE_HELPERS}
      await waitFor(() => document.querySelector('.hero-title'), 8000);
      await waitFor(() => /Saved/.test(document.querySelector('.sync-line')?.textContent || ''), 8000);
      await sleep(300);
      return {
        hero: document.querySelector('.hero-title')?.textContent || '',
        sync: document.querySelector('.sync-line')?.textContent || '',
        title: document.title,
        rootChildren: document.getElementById('root').children.length,
      };
    `);
    check('dashboard hero renders countdown', /starts in \d+ days/i.test(r.hero), r.hero.trim().replace(/\s+/g, ' '));
    check('sync line says Saved to disk', /Saved to disk/i.test(r.sync), r.sync.trim().replace(/\s+/g, ' '));
    check('root is mounted', r.rootChildren > 0);
  });

  await runTest('lessons list shows the full expanded curriculum', async () => {
    const r = await evaluate(`${IN_PAGE_HELPERS}
      location.hash = '#/lessons';
      await sleep(700);
      const text = document.body.innerText;
      return {
        cards: document.querySelectorAll('.lesson-card').length,
        has27: /27 lessons/.test(text),
        has156: /156 quiz questions/.test(text),
        phasePills: document.querySelectorAll('.chip-row .chip').length,
      };
    `);
    check('27 lesson cards render', r.cards === 27, `${r.cards} cards`);
    check('header shows 27 lessons and 156 quiz questions', r.has27 && r.has156);
  });

  await runTest('lesson: quiz answering, notes autosave, mark complete', async () => {
    const r = await evaluate(`${IN_PAGE_HELPERS}
      location.hash = '#/lessons/numbers-gates-boolean';
      await sleep(600);
      const title = document.querySelector('.lesson-title')?.textContent || '';
      const qs = [...document.querySelectorAll('.quiz-q')];
      for (const q of qs) {
        const opt = q.querySelector('.quiz-opt');
        opt.click();
        await sleep(30);
      }
      await sleep(300);
      const summary = document.querySelector('.quiz-summary')?.textContent || '';
      const explains = document.querySelectorAll('.quiz-explain').length;
      const ta = document.querySelector('.notes-area');
      setInput(ta, 'My notes: De Morgan turns AND into OR.');
      await sleep(900);
      const mark = byText('.lesson-aside button', 'Mark lesson complete');
      mark?.click();
      await sleep(300);
      const doneBadge = byText('.lesson-header .badge', 'Completed') !== undefined;
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      return {
        title, count: qs.length, explains, summary,
        notes: stored.lessons?.['numbers-gates-boolean']?.notes || '',
        completed: stored.lessons?.['numbers-gates-boolean']?.completed,
        lastScore: stored.lessons?.['numbers-gates-boolean']?.lastScore,
        quizzes: stored.quizzes?.length || 0,
        doneBadge,
      };
    `);
    check('lesson page title', r.title === 'Number Systems, Gates & Boolean Algebra', r.title);
    check('all quiz questions answered with explanations', r.count >= 5 && r.explains === r.count, `${r.explains}/${r.count}`);
    check('quiz summary appears with score', /%/.test(r.summary), r.summary.replace(/\s+/g, ' ').slice(0, 90));
    check('notes autosaved to localStorage', r.notes === 'My notes: De Morgan turns AND into OR.', r.notes);
    check('quiz recorded', r.quizzes >= 1 && typeof r.lastScore === 'number', `quizzes=${r.quizzes} lastScore=${r.lastScore}`);
    check('lesson marked complete', r.completed === true && r.doneBadge);
  });

  await runTest('lab: gate explorer XOR toggles and truth table', async () => {
    const r = await evaluate(`${IN_PAGE_HELPERS}
      location.hash = '#/lab?tab=gates';
      await sleep(500);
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
    check('XOR output 1 with B=1', r.before === '1', String(r.before));
    check('XOR output 0 after flipping B to 0', r.after === '0', String(r.after));
    check('2-input truth table has 4 rows', r.rows === 4, String(r.rows));
    check('NOT gate has 2 rows and disables B', r.notRows === 2 && r.bDisabled === true, `${r.notRows}, disabled=${r.bDisabled}`);
  });

  await runTest('lab: base converter valid + invalid + base switch', async () => {
    const r = await evaluate(`${IN_PAGE_HELPERS}
      location.hash = '#/lab?tab=base';
      await sleep(500);
      const input = document.getElementById('base-value');
      setInput(input, '255');
      await sleep(200);
      const outs = [...document.querySelectorAll('.base-out-value')].map((el) => el.textContent);
      setInput(input, '12G');
      await sleep(200);
      const err = document.querySelector('.base-error')?.textContent || '';
      setInput(document.getElementById('base-value'), '255');
      await sleep(200);
      setInput(document.getElementById('base-from'), 'bin');
      await sleep(250);
      const converted = document.getElementById('base-value').value;
      setInput(document.getElementById('base-value'), '1010');
      await sleep(250);
      const outsBin = [...document.querySelectorAll('.base-out-value')].map((el) => el.textContent);
      const bits = [...document.querySelectorAll('.bit-cell.one .bit-value')].map((el) => el.textContent).join('');
      return { outs, err, outsBin, bits, converted };
    `);
    check('decimal 255 → binary/octal/hex', r.outs[0] === '1111 1111' && r.outs[1] === '377' && r.outs[3] === 'FF', r.outs.join(' | '));
    check('invalid input shows error', /not a valid decimal/i.test(r.err), r.err.slice(0, 60));
    check('switching base converts current value', r.converted === '11111111', String(r.converted));
    check('binary 1010 → decimal 10 and hex A', r.outsBin[2] === '10' && r.outsBin[3] === 'A', r.outsBin.join(' | '));
    check('bit view shows two 1s', r.bits === '11', r.bits);
  });

  await runTest('flashcards: 80-card deck, reveal, rate, advance, persistence', async () => {
    const r = await evaluate(`${IN_PAGE_HELPERS}
      location.hash = '#/practice?tab=flashcards';
      await sleep(500);
      const startProgress = document.querySelector('.flash-progress-row')?.textContent || '';
      const front1 = document.querySelector('.flash-front')?.textContent || '';
      const hasBackBefore = !!document.querySelector('.flash-back');
      byText('.flash-actions button', 'Show answer').click();
      await sleep(200);
      const hasBack = !!document.querySelector('.flash-back');
      byText('.flash-actions button', 'Got it').click();
      await sleep(300);
      const front2 = document.querySelector('.flash-front')?.textContent || '';
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      const boxes = Object.values(stored.flashcards || {}).map((c) => c.box);
      const progressText = document.querySelector('.flash-progress-row')?.textContent || '';
      return { startProgress, front1, hasBackBefore, hasBack, front2, boxes, progressText };
    `);
    check('deck starts at Card 1 of 80', /Card 1 of 80/.test(r.startProgress), r.startProgress.replace(/\s+/g, ' ').trim());
    check('answer hidden before reveal', r.hasBackBefore === false);
    check('answer shown after reveal', r.hasBack === true);
    check('card advances after rating', r.front1 !== r.front2 && /Card 2 of 80/.test(r.progressText), r.progressText.replace(/\s+/g, ' ').trim());
    check('card box promoted to 1', r.boxes.includes(1), JSON.stringify(r.boxes));
  });

  await runTest('practice: mixed challenge 10 random questions', async () => {
    const r = await evaluate(`${IN_PAGE_HELPERS}
      location.hash = '#/practice?tab=quizzes';
      await sleep(500);
      byText('.quiz-hero-cta button', 'Start Mixed Challenge').click();
      await sleep(400);
      const title = document.querySelector('.quiz-title')?.textContent || '';
      const qs = [...document.querySelectorAll('.quiz-q')];
      for (const q of qs) { q.querySelectorAll('.quiz-opt')[1].click(); await sleep(15); }
      await sleep(350);
      const summary = document.querySelector('.quiz-summary')?.textContent || '';
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      const mixed = (stored.quizzes || []).filter((q) => q.quizId === 'mixed');
      return { title, count: qs.length, hasSummary: !!summary, mixedCount: mixed.length, mixedTotal: mixed[0]?.total };
    `);
    check('mixed challenge starts', /Mixed Challenge/i.test(r.title), r.title);
    check('10 questions in mixed quiz', r.count === 10, String(r.count));
    check('mixed quiz summary appears', r.hasSummary);
    check('mixed quiz recorded with total 10', r.mixedCount >= 1 && r.mixedTotal === 10, `count=${r.mixedCount} total=${r.mixedTotal}`);
  });

  await runTest('focus timer: start, tick, pause, reset', async () => {
    const r = await evaluate(`${IN_PAGE_HELPERS}
      location.hash = '#/focus';
      await sleep(500);
      const initial = document.querySelector('.focus-time')?.textContent;
      byText('.focus-actions button', 'Start focus').click();
      await sleep(1600);
      const running = { time: document.querySelector('.focus-time')?.textContent, title: document.title, label: document.querySelector('.focus-mode-label')?.textContent };
      byText('.focus-actions button', 'Pause').click();
      await sleep(250);
      const pausedLabel = document.querySelector('.focus-mode-label')?.textContent;
      const pausedTime = document.querySelector('.focus-time')?.textContent;
      await sleep(700);
      const stillPaused = document.querySelector('.focus-time')?.textContent;
      byText('.focus-actions button', 'Reset').click();
      await sleep(200);
      const reset = document.querySelector('.focus-time')?.textContent;
      return { initial, running, pausedLabel, pausedTime, stillPaused, reset };
    `);
    check('timer starts at 25:00', r.initial === '25:00', r.initial);
    check('timer counts down while running', r.running.time !== '25:00' && /^(24:5[0-9])$/.test(r.running.time || ''), r.running.time);
    check('tab title shows countdown', (r.running.title || '').endsWith('Focus · VerifQuest'), r.running.title);
    check('timer pauses', r.pausedLabel === 'Paused' && r.stillPaused === r.pausedTime, `${r.pausedTime} → ${r.stillPaused}`);
    check('timer resets to 25:00', r.reset === '25:00', r.reset);
  });

  await runTest('settings: theme, goal, copy/paste backup handoff', async () => {
    const r = await evaluate(`${IN_PAGE_HELPERS}
      location.hash = '#/settings';
      await sleep(500);
      const date = document.getElementById('start-date')?.value;
      const initialTheme = document.documentElement.dataset.theme;
      document.querySelector('.topbar button.icon-btn[aria-label="Toggle light or dark theme"]').click();
      await sleep(300);
      const newTheme = document.documentElement.dataset.theme;
      byText('.settings-field .chip', '2h').click();
      await sleep(250);
      const goalText = document.getElementById('daily-goal')?.value;
      const hasCopy = !!byText('.settings-actions button', 'Copy backup');
      const hasPaste = !!byText('.settings-actions button', 'Import from text');

      // Copy the current backup, tweak it like another device would, and paste it back.
      const backup = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      backup.dailyGoalMinutes = 200;
      backup.lessons = backup.lessons || {};
      backup.lessons['capstone-uvm-axi-lite'] = { completed: true, completedAt: new Date().toISOString(), notes: 'pasted from device B' };
      byText('.settings-actions button', 'Import from text').click();
      await sleep(200);
      const panelOpen = !!document.getElementById('paste-backup-panel');
      setInput(document.getElementById('paste-backup'), JSON.stringify(backup));
      await sleep(150);
      byText('#paste-backup-panel button', 'Import pasted backup').click();
      await sleep(400);
      const okMsg = document.querySelector('.inline-msg-box.ok')?.textContent || '';
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');

      // Invalid pasted text shows an error and leaves progress untouched.
      byText('.settings-actions button', 'Import from text').click();
      await sleep(200);
      setInput(document.getElementById('paste-backup'), 'not a backup');
      await sleep(150);
      byText('#paste-backup-panel button', 'Import pasted backup').click();
      await sleep(300);
      const badMsg = document.querySelector('.inline-msg-box.bad')?.textContent || '';
      const afterBad = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');

      return {
        date, initialTheme, newTheme, goalText, hasCopy, hasPaste, panelOpen, okMsg, badMsg,
        storedGoalAfterImport: stored.dailyGoalMinutes,
        capstoneDone: stored.lessons?.['capstone-uvm-axi-lite']?.completed,
        capstoneNotes: stored.lessons?.['capstone-uvm-axi-lite']?.notes,
        keptNumbers: stored.lessons?.['numbers-gates-boolean']?.completed,
        goalAfterBad: afterBad.dailyGoalMinutes,
      };
    `);
    check('start date defaults to 2027-01-01', r.date === '2027-01-01', r.date);
    check('theme toggles light/dark', r.initialTheme !== r.newTheme && ['light', 'dark'].includes(r.newTheme), `${r.initialTheme} → ${r.newTheme}`);
    check('daily goal preset 2h sets 120 minutes', r.goalText === '120', `slider=${r.goalText}`);
    check('copy backup + import from text buttons exist', r.hasCopy && r.hasPaste);
    check('paste panel opens', r.panelOpen === true);
    check('pasted backup imports successfully', /imported successfully/i.test(r.okMsg) && r.storedGoalAfterImport === 200, r.okMsg.trim());
    check('imported progress merges from other device', r.capstoneDone === true && r.capstoneNotes === 'pasted from device B' && r.keptNumbers === true);
    check('invalid pasted backup is rejected with a message', /could not parse/i.test(r.badMsg) && r.goalAfterBad === 200, r.badMsg.trim());
  });

  await runTest('persistence: reload keeps progress and theme; disk file written', async () => {
    await sleep(900); // let the debounced disk save finish
    await send('Page.reload', { ignoreCache: true });
    await sleep(1500);
    const r = await evaluate(`${IN_PAGE_HELPERS}
      await waitFor(() => document.querySelector('.hero-title'), 8000);
      await waitFor(() => /Saved/.test(document.querySelector('.sync-line')?.textContent || ''), 8000);
      const theme = document.documentElement.dataset.theme;
      const stored = JSON.parse(localStorage.getItem('verifquest:progress:v1') || '{}');
      location.hash = '#/lessons/numbers-gates-boolean';
      await sleep(700);
      const done = byText('.lesson-header .badge', 'Completed') !== undefined;
      const ta = document.querySelector('.notes-area')?.value || '';
      return { done, ta, theme, goal: stored.dailyGoalMinutes, capstone: stored.lessons?.['capstone-uvm-axi-lite']?.completed };
    `);
    check('lesson completion survives reload', r.done === true);
    check('notes survive reload', /De Morgan/.test(r.ta), r.ta);
    check('imported capstone + goal survive reload', r.capstone === true && r.goal === 200, `goal=${r.goal}`);
    check('theme survives reload', r.theme === 'light' || r.theme === 'dark', r.theme);
    await sleep(600);
    const disk = fs.existsSync(server.dataFile) ? JSON.parse(fs.readFileSync(server.dataFile, 'utf8')) : null;
    check(
      'progress.json written to the data folder',
      !!disk && disk.lessons?.['numbers-gates-boolean']?.completed === true && disk.dailyGoalMinutes === 200,
      disk ? `goal=${disk.dailyGoalMinutes}` : 'missing',
    );
    check(
      'progress.json keeps the profile (name + badge) across reloads',
      !!disk && disk.profile?.name === 'Ananya Rao' && disk.profile?.avatar === 'wave' && disk.profile?.onboarded === true,
      disk ? JSON.stringify(disk.profile) : 'missing',
    );
    const welcomedAgain = await evaluate(`return !!document.querySelector('.welcome-card')`);
    check('welcome screen does not reappear after onboarding', welcomedAgain === false);
  });

  await runTest('mobile layout: dashboard renders without sidebar', async () => {
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    const r = await evaluate(`${IN_PAGE_HELPERS}
      location.hash = '#/';
      await sleep(700);
      const sb = getComputedStyle(document.querySelector('.sidebar')).display;
      const mb = getComputedStyle(document.querySelector('.mobile-bar')).display;
      const mn = getComputedStyle(document.querySelector('.mobile-nav')).display;
      const overflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      return { sb, mb, mn, overflowX, hero: !!document.querySelector('.hero') };
    `);
    check('sidebar hidden on mobile', r.sb === 'none', r.sb);
    check('mobile bar + nav visible', r.mb === 'flex' && r.mn === 'flex');
    check('no horizontal overflow on mobile dashboard', r.overflowX <= 1, `overflow=${r.overflowX}px`);
    await send('Emulation.clearDeviceMetricsOverride');
  });

  await runTest('lesson pages: 27 lessons render and none overflow horizontally', async () => {
    const r = await evaluate(`${IN_PAGE_HELPERS}
      const ids = [...document.querySelectorAll('.lesson-card')].length; // warm route
      location.hash = '#/lessons';
      await sleep(500);
      const hrefs = [...document.querySelectorAll('.lesson-card')].map((a) => a.getAttribute('href'));
      const bad = [];
      for (const href of hrefs) {
        location.hash = href;
        await sleep(260);
        const title = document.querySelector('.lesson-title')?.textContent || '';
        const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const blocks = document.querySelectorAll('.lesson-body .block, .lesson-main > *').length;
        if (!title || overflow > 1 || blocks === 0) bad.push(href + ' title=' + title + ' overflow=' + overflow + ' blocks=' + blocks);
      }
      return { count: hrefs.length, bad, warm: ids };
    `);
    check('all 27 lesson pages render without errors', r.count === 27 && r.bad.length === 0, r.bad.slice(0, 3).join(' | ') || `${r.count} lessons`);
  });

  await runTest('console and network are clean', async () => {
    const consoleErrors = issues.console.filter((c) => !/favicon/i.test(c));
    const bad = issues.bad.filter((b) => !/favicon\.ico/i.test(b));
    check('no console errors or uncaught exceptions', consoleErrors.length === 0, consoleErrors.slice(0, 4).join(' || '));
    check('no failed requests (4xx/5xx)', bad.length === 0, bad.slice(0, 4).join(' | '));
  });
} catch (err) {
  console.error('FATAL', err);
  check('smoke run completed', false, String(err.message || err).slice(0, 240));
} finally {
  if (chrome) await chrome.close();
  server.stop();
  removeDir(server.dataDir);
  const failed = finish();
  process.exit(failed.length ? 1 : 0);
}
