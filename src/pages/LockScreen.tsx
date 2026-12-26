import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, ArrowRight, KeyRound, LockKeyhole, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useProgress } from '../state/ProgressContext';
import { useLock } from '../state/LockContext';
import { isValidPin } from '../lib/lock';
import { Avatar } from '../components/Avatar';
import { BrandMark } from '../components/BrandMark';

const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 10_000;

/**
 * Full-screen device lock shown before anything else whenever a PIN is set.
 * Progress stays untouched underneath; a correct PIN simply hides this screen.
 */
export function LockScreen() {
  const { state, toggleTheme } = useProgress();
  const { unlock, resetLock } = useLock();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [failures, setFailures] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [shake, setShake] = useState(0);
  const [forgot, setForgot] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const cooldownLeft = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
  const blocked = cooldownLeft > 0;
  const displayName = state.profile.name || 'Engineer';

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!cooldownUntil) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= cooldownUntil) {
        setCooldownUntil(0);
        setFailures(0);
        setError('');
        window.setTimeout(() => inputRef.current?.focus(), 0);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy || blocked) return;
    if (!isValidPin(pin)) {
      setError('Enter your 4–8 digit PIN.');
      setShake((n) => n + 1);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const ok = await unlock(pin);
      if (ok) return; // App swaps this screen for the dashboard.
      const next = failures + 1;
      setPin('');
      setFailures(next);
      setShake((n) => n + 1);
      if (next >= MAX_ATTEMPTS) {
        setCooldownUntil(Date.now() + COOLDOWN_MS);
        setNow(Date.now());
        setError(`Too many attempts. Try again in ${Math.ceil(COOLDOWN_MS / 1000)} seconds.`);
      } else {
        setError(`Incorrect PIN. ${MAX_ATTEMPTS - next} attempt${MAX_ATTEMPTS - next === 1 ? '' : 's'} left before a short pause.`);
      }
      window.setTimeout(() => inputRef.current?.focus(), 0);
    } catch {
      setError('Could not check the PIN on this device. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gate lock-gate">
      <header className="gate-top">
        <span className="gate-brand">
          <span className="brand-logo">
            <BrandMark size={22} />
          </span>
          <span className="gate-brand-text">
            <span className="brand-name">VerifQuest</span>
            <span className="brand-sub">VLSI Verification Academy</span>
          </span>
        </span>
        <button
          type="button"
          className="icon-btn"
          onClick={toggleTheme}
          aria-label="Toggle light or dark theme"
          title="Toggle theme"
        >
          {state.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>

      <main className="gate-card lock-card">
        <span className="card-kicker">Device locked</span>
        <div className="lock-avatar">
          <Avatar id={state.profile.avatar} size="xl" />
        </div>
        <h1 className="lock-title">Welcome back, {displayName}</h1>
        <p className="lock-sub">Enter your PIN to unlock VerifQuest. Your progress is safe on this device.</p>

        {!forgot ? (
          <form className="lock-form" onSubmit={(e) => void onSubmit(e)} noValidate>
            <label htmlFor="lock-pin" className="field-label lock-label">
              PIN
            </label>
            <input
              id="lock-pin"
              ref={inputRef}
              className="auth-input pin-input"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              maxLength={8}
              value={pin}
              disabled={blocked || busy}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'lock-error' : undefined}
              placeholder="••••"
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, '').slice(0, 8));
                if (error) setError('');
              }}
            />

            <div className="lock-error-slot" aria-live="assertive">
              {error && (
                <p id="lock-error" className="lock-error" role="alert" key={shake}>
                  <AlertTriangle size={15} aria-hidden="true" /> {error}
                </p>
              )}
            </div>

            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy || blocked}>
              <LockKeyhole size={18} /> {busy ? 'Checking…' : blocked ? `Wait ${cooldownLeft}s` : 'Unlock'} <ArrowRight size={17} />
            </button>

            <button type="button" className="link-btn lock-forgot" onClick={() => setForgot(true)} disabled={busy}>
              <KeyRound size={14} /> Forgot PIN?
            </button>
          </form>
        ) : (
          <div className="lock-forgot-panel">
            <ShieldCheck size={18} aria-hidden="true" />
            <p>
              The PIN only gates this app on this device — it does not encrypt your progress. If you forgot it, you can
              clear the PIN and go straight in without losing any lessons or notes. You can set a new PIN afterwards in
              Settings.
            </p>
            <div className="lock-forgot-actions">
              <button type="button" className="btn btn-danger" onClick={resetLock}>
                Clear PIN &amp; unlock
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setForgot(false)}>
                Back to PIN entry
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
