import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useProgress } from './ProgressContext';

export type TimerMode = 'focus' | 'short' | 'long';

const BREAK_SECONDS: Record<Exclude<TimerMode, 'focus'>, number> = { short: 5 * 60, long: 15 * 60 };
const FOCUS_OPTIONS = [15, 25, 45, 60];

export { FOCUS_OPTIONS };

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export interface TimerContextValue {
  mode: TimerMode;
  focusMinutes: number;
  totalSec: number;
  remainingSec: number;
  running: boolean;
  label: string;
  completedCount: number;
  justCompleted: boolean;
  elapsedSec: number;
  setMode: (mode: TimerMode) => void;
  setFocusMinutes: (minutes: number) => void;
  setLabel: (label: string) => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
  finishEarly: () => void;
  clearJustCompleted: () => void;
}

const TimerContext = createContext<TimerContextValue | null>(null);

function secondsFor(mode: TimerMode, focusMinutes: number): number {
  return mode === 'focus' ? focusMinutes * 60 : BREAK_SECONDS[mode];
}

export function TimerProvider({ children }: { children: ReactNode }) {
  const { logSession } = useProgress();
  const [mode, setModeState] = useState<TimerMode>('focus');
  const [focusMinutes, setFocusMinutesState] = useState<number>(25);
  const [remainingSec, setRemainingSec] = useState<number>(25 * 60);
  const [running, setRunning] = useState(false);
  const [label, setLabelState] = useState('Focus session');
  const [completedCount, setCompletedCount] = useState(0);
  const [justCompleted, setJustCompleted] = useState(false);

  const endsAtRef = useRef<number | null>(null);
  const modeRef = useRef(mode);
  const focusRef = useRef(focusMinutes);
  const labelRef = useRef(label);
  modeRef.current = mode;
  focusRef.current = focusMinutes;
  labelRef.current = label;

  const totalSec = secondsFor(mode, focusMinutes);

  const stopAndReset = useCallback(() => {
    endsAtRef.current = null;
    setRunning(false);
    setRemainingSec(secondsFor(modeRef.current, focusRef.current));
  }, []);

  const completeSession = useCallback(() => {
    const finishedMode = modeRef.current;
    if (finishedMode === 'focus') {
      const mins = focusRef.current;
      logSession(mins, labelRef.current.trim() || 'Focus session');
      setCompletedCount((c) => c + 1);
    }
    endsAtRef.current = null;
    setRunning(false);
    setRemainingSec(secondsFor(finishedMode, focusRef.current));
    setJustCompleted(true);
  }, [logSession]);

  const completeRef = useRef(completeSession);
  completeRef.current = completeSession;

  // Countdown loop: timestamp-based to avoid drift and handle tab throttling.
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const endsAt = endsAtRef.current;
      if (endsAt === null) return;
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemainingSec(remaining);
      if (remaining <= 0) completeRef.current();
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [running]);

  // Reflect a running focus session in the browser tab title.
  useEffect(() => {
    if (running && mode === 'focus') {
      document.title = `${formatClock(remainingSec)} · Focus · VerifQuest`;
    } else {
      document.title = 'VerifQuest — VLSI Verification Academy';
    }
    return () => {
      document.title = 'VerifQuest — VLSI Verification Academy';
    };
  }, [running, mode, remainingSec]);

  const start = useCallback(() => {
    setJustCompleted(false);
    setRemainingSec((prev) => {
      const secs = prev > 0 ? prev : secondsFor(modeRef.current, focusRef.current);
      endsAtRef.current = Date.now() + secs * 1000;
      return secs;
    });
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    const endsAt = endsAtRef.current;
    if (endsAt !== null) {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemainingSec(remaining);
    }
    endsAtRef.current = null;
    setRunning(false);
  }, []);

  const reset = useCallback(() => {
    stopAndReset();
    setJustCompleted(false);
  }, [stopAndReset]);

  const setMode = useCallback((next: TimerMode) => {
    endsAtRef.current = null;
    setRunning(false);
    setModeState(next);
    setRemainingSec(secondsFor(next, focusRef.current));
    setJustCompleted(false);
  }, []);

  const setFocusMinutes = useCallback(
    (minutes: number) => {
      const clamped = Math.min(120, Math.max(5, Math.round(minutes)));
      setFocusMinutesState(clamped);
      if (modeRef.current === 'focus') {
        endsAtRef.current = null;
        setRunning(false);
        setRemainingSec(clamped * 60);
        setJustCompleted(false);
      }
    },
    [],
  );

  const setLabel = useCallback((next: string) => {
    setLabelState(next);
  }, []);

  const finishEarly = useCallback(() => {
    const curMode = modeRef.current;
    if (curMode !== 'focus') {
      stopAndReset();
      return;
    }
    const total = secondsFor('focus', focusRef.current);
    const endsAt = endsAtRef.current;
    const currentRemaining =
      running && endsAt !== null
        ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
        : remainingSec;
    const elapsed = total - currentRemaining;
    const fullMinutes = Math.floor(elapsed / 60);
    if (fullMinutes >= 1) {
      logSession(fullMinutes, labelRef.current.trim() || 'Focus session');
      setCompletedCount((c) => c + 1);
      setJustCompleted(true);
    }
    endsAtRef.current = null;
    setRunning(false);
    setRemainingSec(total);
  }, [logSession, remainingSec, running, stopAndReset]);

  const clearJustCompleted = useCallback(() => setJustCompleted(false), []);

  const elapsedSec =
    mode === 'focus'
      ? Math.max(0, Math.min(totalSec, totalSec - remainingSec))
      : Math.max(0, Math.min(totalSec, totalSec - remainingSec));

  const value = useMemo<TimerContextValue>(
    () => ({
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
    }),
    [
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
    ],
  );

  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>;
}

export function useTimer(): TimerContextValue {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error('useTimer must be used inside <TimerProvider>');
  return ctx;
}
