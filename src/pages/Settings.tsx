import { useRef, useState } from 'react';
import {
  CalendarDays,
  Clock,
  Sun,
  Moon,
  Download,
  Upload,
  Trash2,
  HardDrive,
  Save,
  ShieldCheck,
  BookOpen,
  Target,
  Brain,
  Timer,
  Info,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Copy,
  ClipboardPaste,
  CircleUserRound,
  Cloud,
  CloudOff,
  LockKeyhole,
  LogIn,
} from 'lucide-react';
import { useProgress } from '../state/ProgressContext';
import { DEFAULT_START_DATE } from '../state/ProgressContext';
import { useCloud } from '../state/CloudContext';
import { dateKey, formatMinutes, parseDateKey } from '../lib/logic';
import { copyText, exportBackupNatively, isNativeApp } from '../lib/native';
import { FLASHCARDS, LESSONS } from '../data';
import { ProfileEditor } from '../components/ProfileEditor';
import { PinManager } from '../components/PinManager';

const GOAL_PRESETS = [90, 120, 150, 180, 240];

export function Settings() {
  const {
    state,
    stats,
    syncMode,
    setStartDate,
    setDailyGoal,
    setTheme,
    resetAll,
    importState,
  } = useProgress();
  const { config: cloudConfig, session: cloudSession, status: cloudStatus } = useCloud();

  const cloudSummary = cloudSession
    ? `Signed in as ${cloudSession.email || 'your account'}${
        cloudStatus === 'synced'
          ? ' — all devices in step.'
          : cloudStatus === 'syncing'
            ? ' — syncing…'
            : cloudStatus === 'offline'
              ? ' — offline, will retry automatically.'
              : cloudStatus === 'error'
                ? ' — the last sync had a problem, open the sign-in page for details.'
                : '.'
      }`
    : cloudConfig
      ? 'A cloud project is connected, but you are not signed in on this device yet.'
      : 'Cloud sync is off. Turn it on only if you want progress to follow you between phone, website and desktop.';

  const fileRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [savedFlash, setSavedFlash] = useState<string | null>(null);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const startLabel = parseDateKey(state.startDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  function exportJson() {
    const filename = `verifquest-backup-${dateKey(new Date())}.json`;
    const json = JSON.stringify(state, null, 2);
    if (isNativeApp()) {
      const where = exportBackupNatively(filename, json);
      setSavedFlash(where ? 'Backup saved to Downloads/VerifQuest.' : 'Could not save the backup. Please try again.');
      window.setTimeout(() => setSavedFlash(null), 3500);
      return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSavedFlash('Backup downloaded.');
    window.setTimeout(() => setSavedFlash(null), 2500);
  }

  async function onImportFile(file: File | undefined) {
    if (!file) return;
    try {
      const text = await file.text();
      const res = importState(text);
      setImportMsg(res);
    } catch {
      setImportMsg({ ok: false, message: 'Could not read that file.' });
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  // Lightweight device-to-device handoff without any account or cloud:
  // copy the backup JSON here, paste it into VerifQuest on the other device.
  async function copyBackup() {
    const ok = await copyText(JSON.stringify(state));
    setSavedFlash(
      ok
        ? 'Backup copied — paste it on your other device.'
        : 'Clipboard is blocked here — use Export backup instead.',
    );
    window.setTimeout(() => setSavedFlash(null), 3500);
  }

  function importPasted() {
    if (!pasteText.trim()) {
      setImportMsg({ ok: false, message: 'Paste a VerifQuest backup first.' });
      return;
    }
    const res = importState(pasteText);
    setImportMsg(res);
    if (res.ok) {
      setPasteText('');
      setShowPaste(false);
    }
  }

  const totalQuestions = LESSONS.reduce((s, l) => s + l.quiz.length, 0);

  return (
    <div className="page settings-page">
      {/* Schedule */}
      <section className="card settings-card">
        <div className="settings-head">
          <div className="settings-icon indigo">
            <CalendarDays size={20} />
          </div>
          <div>
            <h2 className="card-title">Schedule</h2>
            <p className="card-sub">
              The day your program starts, and how many minutes you aim for each day.
            </p>
          </div>
        </div>

        <div className="settings-row">
          <div className="settings-field">
            <label htmlFor="start-date">Start date</label>
            <div className="settings-inline">
              <input
                id="start-date"
                type="date"
                value={state.startDate}
                onChange={(e) => e.target.value && setStartDate(e.target.value)}
              />
              {state.startDate !== DEFAULT_START_DATE && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setStartDate(DEFAULT_START_DATE)}
                >
                  <RotateCcw size={14} /> Jan 1, 2027
                </button>
              )}
            </div>
            <p className="muted small">
              Kickoff: <strong>{startLabel}</strong>. Day numbers, the countdown and the Week 1 plan follow this date.
              Nothing is ever locked early.
            </p>
          </div>

          <div className="settings-field">
            <label htmlFor="daily-goal">
              Daily goal <span className="goal-pill">{formatMinutes(state.dailyGoalMinutes)}</span>
            </label>
            <input
              id="daily-goal"
              type="range"
              min={30}
              max={360}
              step={15}
              value={state.dailyGoalMinutes}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="range"
            />
            <div className="chip-row">
              {GOAL_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`chip${state.dailyGoalMinutes === m ? ' chip-active' : ''}`}
                  onClick={() => setDailyGoal(m)}
                >
                  {formatMinutes(m)}
                </button>
              ))}
            </div>
            <p className="muted small">
              Recommended: 2–2.5 hours (120–150 min) per day, six days a week. The goal drives the ring on your
              dashboard and sidebar.
            </p>
          </div>
        </div>
      </section>

      {/* Appearance */}
      <section className="card settings-card">
        <div className="settings-head">
          <div className="settings-icon violet">
            <Sun size={20} />
          </div>
          <div>
            <h2 className="card-title">Appearance</h2>
            <p className="card-sub">Pick whichever keeps you reading comfortably for two hours.</p>
          </div>
        </div>
        <div className="theme-options" role="radiogroup" aria-label="Theme">
          <button
            type="button"
            role="radio"
            aria-checked={state.theme === 'dark'}
            className={`theme-option dark${state.theme === 'dark' ? ' active' : ''}`}
            onClick={() => setTheme('dark')}
          >
            <div className="theme-preview dark">
              <span className="tp-side" />
              <span className="tp-main">
                <i />
                <i />
                <i />
              </span>
            </div>
            <span className="theme-option-label">
              <Moon size={16} /> Dark · Silicon Bench
            </span>
            <span className="muted small">Instrument-grade dark default for long lab sessions</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={state.theme === 'light'}
            className={`theme-option light${state.theme === 'light' ? ' active' : ''}`}
            onClick={() => setTheme('light')}
          >
            <div className="theme-preview light">
              <span className="tp-side" />
              <span className="tp-main">
                <i />
                <i />
                <i />
              </span>
            </div>
            <span className="theme-option-label">
              <Sun size={16} /> Light · Drafting Paper
            </span>
            <span className="muted small">Bright datasheet look for daytime study</span>
          </button>
        </div>
      </section>

      {/* Profile */}
      <section className="card settings-card" id="profile">
        <div className="settings-head">
          <div className="settings-icon indigo">
            <CircleUserRound size={20} />
          </div>
          <div>
            <h2 className="card-title">Profile</h2>
            <p className="card-sub">Your display name and badge — just for you, no account required.</p>
          </div>
        </div>
        <ProfileEditor idPrefix="settings-profile" />
      </section>

      {/* Account & sync */}
      <section className="card settings-card" id="account">
        <div className="settings-head">
          <div className="settings-icon teal">
            <Cloud size={20} />
          </div>
          <div>
            <h2 className="card-title">Account &amp; sync</h2>
            <p className="card-sub">
              Optional email sign-in that keeps progress in step across your phone, this website and desktop.
            </p>
          </div>
        </div>
        <div className="storage-status">
          {cloudSession ? <Cloud size={18} className="ok" /> : <CloudOff size={18} className="warn" />}
          <div>
            <strong>{cloudSession ? 'Cloud sync is on' : cloudConfig ? 'Cloud project connected' : 'Cloud sync is off'}</strong>
            <p className="muted small">{cloudSummary}</p>
          </div>
        </div>
        <div className="settings-actions">
          <a className="btn btn-primary" href="#/login">
            <LogIn size={16} /> {cloudSession ? 'Manage account & sync' : 'Open sign-in page'}
          </a>
        </div>
      </section>

      {/* Device lock */}
      <section className="card settings-card" id="security">
        <div className="settings-head">
          <div className="settings-icon violet">
            <LockKeyhole size={20} />
          </div>
          <div>
            <h2 className="card-title">Device lock (PIN)</h2>
            <p className="card-sub">
              Stop someone opening VerifQuest on this device. The PIN stays on this device and is never synced.
            </p>
          </div>
        </div>
        <PinManager idPrefix="settings-pin" />
      </section>

      {/* Data */}
      <section className="card settings-card" id="data">
        <div className="settings-head">
          <div className="settings-icon teal">
            <HardDrive size={20} />
          </div>
          <div>
            <h2 className="card-title">Your data</h2>
            <p className="card-sub">
              Progress saves on this device by default. Back it up, or move it between devices with a file or copied
              text.
            </p>
          </div>
        </div>

        <div className="storage-status">
          {syncMode === 'disk' ? (
            <>
              <ShieldCheck size={18} className="ok" />
              <div>
                <strong>Synced to disk</strong>
                <p className="muted small">
                  Progress is saved automatically to <code className="inline-code">data/progress.json</code> inside the
                  VerifQuest folder (via the local server) and mirrored in this browser.
                </p>
              </div>
            </>
          ) : syncMode === 'browser' && isNativeApp() ? (
            <>
              <ShieldCheck size={18} className="ok" />
              <div>
                <strong>Saved on this device</strong>
                <p className="muted small">
                  Progress is stored privately in the app on this phone. Use <strong>Export backup</strong> or{' '}
                  <strong>Copy backup</strong> to move it to another device, and <strong>Import backup</strong> or{' '}
                  <strong>Import from text</strong> to bring progress in.
                </p>
              </div>
            </>
          ) : (
            <>
              <Save size={18} className="warn" />
              <div>
                <strong>Saved in this browser only</strong>
                <p className="muted small">
                  Progress is stored in this browser’s local storage. Copy or export a backup regularly to move it to
                  another device, or launch the desktop app with <code className="inline-code">start.bat</code> to
                  enable disk sync.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="settings-actions">
          <button type="button" className="btn btn-primary" onClick={exportJson}>
            <Download size={16} /> Export backup (.json)
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> Import backup
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => void copyBackup()}>
            <Copy size={16} /> Copy backup
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            aria-expanded={showPaste}
            aria-controls="paste-backup-panel"
            onClick={() => setShowPaste((v) => !v)}
          >
            <ClipboardPaste size={16} /> Import from text
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={(e) => void onImportFile(e.target.files?.[0])}
            aria-label="Import backup file"
          />
          {savedFlash && (
            <span className="inline-msg ok" role="status">
              <CheckCircle2 size={15} /> {savedFlash}
            </span>
          )}
        </div>
        {showPaste && (
          <div className="paste-import" id="paste-backup-panel">
            <label htmlFor="paste-backup">Paste backup text from another device</label>
            <textarea
              id="paste-backup"
              className="paste-area"
              rows={4}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder='{"version":1,"startDate":"2027-01-01", ...}'
              spellCheck={false}
            />
            <div className="settings-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={importPasted}>
                <Upload size={15} /> Import pasted backup
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setShowPaste(false);
                  setPasteText('');
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
        {importMsg && (
          <div className={`inline-msg-box ${importMsg.ok ? 'ok' : 'bad'}`} role="status">
            {importMsg.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            <span>{importMsg.message}</span>
          </div>
        )}

        <div className="danger-zone">
          <div>
            <strong>Reset all progress</strong>
            <p className="muted small">
              Clears lessons, notes, quiz history, flashcard ratings, study sessions, checklist tasks and preferences.
              Your profile name and badge, PIN lock and connected account stay. Export a backup first.
            </p>
          </div>
          {!confirmReset ? (
            <button type="button" className="btn btn-danger-soft" onClick={() => setConfirmReset(true)}>
              <Trash2 size={16} /> Reset…
            </button>
          ) : (
            <div className="confirm-row">
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  resetAll();
                  setConfirmReset(false);
                  setImportMsg({ ok: true, message: 'All progress has been reset. Fresh start!' });
                }}
              >
                Yes, erase everything
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmReset(false)}>
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Snapshot */}
      <section className="card settings-card">
        <div className="settings-head">
          <div className="settings-icon amber">
            <Info size={20} />
          </div>
          <div>
            <h2 className="card-title">About VerifQuest</h2>
            <p className="card-sub">Version 1.0 — an offline-first study companion for the zero → DV engineer path.</p>
          </div>
        </div>
        <div className="about-grid">
          <div className="about-tile">
            <BookOpen size={17} />
            <strong>
              {stats.completedLessons}/{stats.totalLessons}
            </strong>
            <span>Lessons completed</span>
          </div>
          <div className="about-tile">
            <Target size={17} />
            <strong>{totalQuestions}</strong>
            <span>Quiz questions in bank</span>
          </div>
          <div className="about-tile">
            <Brain size={17} />
            <strong>
              {stats.flashcardsMastered}/{FLASHCARDS.length}
            </strong>
            <span>Flashcards mastered</span>
          </div>
          <div className="about-tile">
            <Timer size={17} />
            <strong>{formatMinutes(stats.totalMinutes)}</strong>
            <span>Focused study logged</span>
          </div>
        </div>
        <p className="muted small about-note">
          <Clock size={13} /> Your progress saves automatically every time you make a change — there is no Save button
          to forget. VerifQuest works fully offline; an internet connection is only needed if you turn on optional
          cloud sync or open EDA Playground to simulate.
        </p>
      </section>
    </div>
  );
}
