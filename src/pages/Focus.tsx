import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Timer,
  Coffee,
  Brain,
  CheckCircle2,
  Flag,
  Clock,
  Lightbulb,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useProgress } from '../state/ProgressContext';
import { FOCUS_OPTIONS, formatClock, useTimer, type TimerMode } from '../state/TimerContext';
import { ProgressRing } from '../components/ProgressRing';
import { dateKey, formatMinutes } from '../lib/logic';

const MODES: Array<{ id: TimerMode; label: string; icon: typeof Timer }> = [
  { id: 'focus', label: 'Focus', icon: Brain },
  { id: 'short', label: 'Short break', icon: Coffee },
  { id: 'long', label: 'Long break', icon: Coffee },
];

const MODE_HINT: Record<TimerMode, string> = {
  focus: 'Deep work on one lesson, one problem, or one simulation until the timer rings.',
  short: 'Stand up, stretch, look away from the screen. Five minutes is enough to reset attention.',
  long: 'A proper reset after a few focus rounds: walk, water, snack, then come back fresh.',
};

const MODE_COLOR: Record<TimerMode, string> = {
  focus: 'var(--primary)',
  short: 'var(--teal)',
  long: 'var(--violet)',
};

function playBeepQuiet(volume: boolean) {
  try {
    if (!volume || typeof window.AudioContext === 'undefined') return;
    const ctx = new window.AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    /* audio is optional */
  }
}

export function Focus() {
  const { state, stats } = useProgress();
  const {
    mode,
    focusMinutes,
    totalSec,
    remainingSec,
    running,
    label,
    completedCount,
    justCompleted,
    elapsedSec,
    setMode,
    setFocusMinutes,
    setLabel,
    start,
    pause,
    reset,
    finishEarly,
    clearJustCompleted,
  } = useTimer();

  const [soundOn, setSoundOn] = useState(true);
  const wasRunning = useRef(running);
  useEffect(() => {
    if (wasRunning.current && !running && justCompleted && soundOn) playBeepQuiet(true);
    wasRunning.current = running;
  }, [running, justCompleted, soundOn]);

  const todayKey = dateKey(new Date());
  const todaySessions = useMemo(
    () =>
      state.sessions
        .filter((s) => dateKey(new Date(s.at)) === todayKey)
        .slice()
        .reverse(),
    [state.sessions, todayKey],
  );
  const otherRecent = useMemo(
    () =>
      state.sessions
        .filter((s) => dateKey(new Date(s.at)) !== todayKey)
        .slice()
        .reverse()
        .slice(0, 4),
    [state.sessions, todayKey],
  );

  const remainPct = totalSec > 0 ? (remainingSec / totalSec) * 100 : 0;
  const goalPct = Math.min(100, Math.round((stats.todayMinutes / state.dailyGoalMinutes) * 100));
  const canLogEarly = mode === 'focus' && running && Math.floor(elapsedSec / 60) >= 1;

  return (
    <div className="page focus-page">
      {justCompleted && (
        <div className="callout callout-success focus-toast" role="status">
          <div className="callout-icon">
            <CheckCircle2 size={18} />
          </div>
          <div className="callout-body">
            <div className="callout-title">Nice work — session complete!</div>
            <div className="callout-text">
              {mode === 'focus' ? 'Your focus time was logged to today’s total.' : 'Break is over. Ready for another round?'}
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={clearJustCompleted}>
            Dismiss
          </button>
        </div>
      )}

      <div className="focus-grid">
        <section className="card focus-card">
          <div className="focus-mode-tabs" role="tablist" aria-label="Timer mode">
            {MODES.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === m.id}
                  className={`focus-mode-tab${mode === m.id ? ' active' : ''}`}
                  onClick={() => setMode(m.id)}
                >
                  <Icon size={15} /> {m.label}
                </button>
              );
            })}
          </div>

          <div className="focus-ring-wrap">
            <ProgressRing
              percent={remainPct}
              size={268}
              stroke={14}
              color={MODE_COLOR[mode]}
              track="var(--surface-3)"
              ariaLabel={`${Math.round(remainPct)}% of the ${mode === 'focus' ? 'focus session' : 'break'} remaining`}
            >
              <div className="focus-clock">
                <div className="focus-time">{formatClock(remainingSec)}</div>
                <div className="focus-mode-label">
                  {mode === 'focus' ? (running ? 'Focusing' : remainingSec === totalSec ? 'Ready to focus' : 'Paused') : running ? 'On a break' : 'Break paused'}
                </div>
              </div>
            </ProgressRing>
          </div>

          {mode === 'focus' && (
            <div className="focus-duration">
              <span className="focus-duration-label">Session length</span>
              <div className="focus-duration-opts">
                {FOCUS_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`chip${focusMinutes === m ? ' chip-active' : ''}`}
                    disabled={running}
                    onClick={() => setFocusMinutes(m)}
                    aria-pressed={focusMinutes === m}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="focus-label-row">
            <label htmlFor="focus-label">What are you working on?</label>
            <input
              id="focus-label"
              type="text"
              value={label}
              maxLength={60}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Read: K-maps & combinational logic"
            />
          </div>

          <div className="focus-actions">
            {!running ? (
              <button type="button" className="btn btn-primary btn-lg focus-main-btn" onClick={start}>
                <Play size={18} /> {remainingSec === totalSec ? (mode === 'focus' ? 'Start focus' : 'Start break') : 'Resume'}
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-lg focus-main-btn" onClick={pause}>
                <Pause size={18} /> Pause
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-lg" onClick={reset}>
              <RotateCcw size={17} /> Reset
            </button>
            {canLogEarly && (
              <button type="button" className="btn btn-secondary btn-lg" onClick={finishEarly}>
                <Flag size={16} /> Finish &amp; log
              </button>
            )}
          </div>

          <p className="focus-hint muted small">{MODE_HINT[mode]}</p>
        </section>

        <div className="focus-side">
          <section className="card goal-card">
            <div className="card-head">
              <h2 className="card-title">
                <Clock size={18} /> Today
              </h2>
              <span className="muted small">{state.dailyGoalMinutes} min target</span>
            </div>
            <div className="focus-today-row">
              <div>
                <div className="focus-today-value">{formatMinutes(stats.todayMinutes)}</div>
                <div className="muted small">
                  of {formatMinutes(state.dailyGoalMinutes)} goal · {completedCount} session{completedCount === 1 ? '' : 's'} this visit
                </div>
              </div>
              <span className={`badge${goalPct >= 100 ? ' badge-success' : ' badge-primary'}`}>{goalPct}%</span>
            </div>
            <div className="progress">
              <div className="progress-bar" style={{ width: `${goalPct}%` }} />
            </div>

            <h3 className="mini-title" style={{ marginTop: 18 }}>
              Logged today
            </h3>
            {todaySessions.length === 0 ? (
              <p className="muted small">
                No focus sessions yet today. Start one above — even 15 minutes counts.
              </p>
            ) : (
              <ul className="session-list">
                {todaySessions.map((s) => (
                  <li key={s.id} className="session-row">
                    <span className="session-dot" />
                    <span className="session-label">{s.label}</span>
                    <span className="session-time">
                      {new Date(s.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span className="session-min">{s.minutes}m</span>
                  </li>
                ))}
              </ul>
            )}
            {otherRecent.length > 0 && (
              <>
                <h3 className="mini-title" style={{ marginTop: 16 }}>
                  Earlier
                </h3>
                <ul className="session-list">
                  {otherRecent.map((s) => (
                    <li key={s.id} className="session-row">
                      <span className="session-dot" />
                      <span className="session-label">{s.label}</span>
                      <span className="session-time">
                        {new Date(s.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                      </span>
                      <span className="session-min">{s.minutes}m</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h2 className="card-title">
                <Lightbulb size={18} /> Make focus stick
              </h2>
              <button
                type="button"
                className="icon-btn tiny"
                onClick={() => setSoundOn((v) => !v)}
                aria-label={soundOn ? 'Mute completion sound' : 'Enable completion sound'}
                title={soundOn ? 'Completion sound is on' : 'Completion sound is off'}
              >
                {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
            </div>
            <ul className="block-list focus-tips">
              <li>
                <strong>One target per session.</strong> Write it in the box above — “read K-maps”, not “study”.
              </li>
              <li>
                <strong>Phone in another room.</strong> Every interruption costs several minutes of re-focus.
              </li>
              <li>
                <strong>Read → build → check.</strong> After a lesson, do its quiz or simulate a snippet on EDA
                Playground.
              </li>
              <li>
                <strong>Runs in the background.</strong> The timer follows wall-clock time, so switching tabs or lessons
                is fine — the tab title shows the countdown while you focus.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
