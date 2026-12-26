import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Moon, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { useProgress } from '../state/ProgressContext';
import { MAX_NAME_LENGTH } from '../lib/profile';
import { AvatarPicker } from '../components/Avatar';
import { BrandMark } from '../components/BrandMark';
import type { AvatarId } from '../types';

/**
 * First-run welcome screen. Purely local personalisation — no account, password or network.
 * Shown once for a brand-new profile (older saves are treated as already onboarded).
 */
export function WelcomeScreen() {
  const { state, completeOnboarding, toggleTheme } = useProgress();
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<AvatarId>('chip');
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    completeOnboarding(name, avatar);
  }

  return (
    <div className="gate welcome-gate">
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

      <main className="gate-card welcome-card">
        <span className="card-kicker">Welcome aboard</span>
        <h1 className="welcome-title">Your verification bench is ready.</h1>
        <p className="welcome-sub">
          Set up your local profile so the dashboard feels like yours. No account, no password, no internet needed —
          everything is saved on this device.
        </p>

        <form className="welcome-form" onSubmit={onSubmit} noValidate>
          <div className="settings-field">
            <label htmlFor="welcome-name">What should we call you?</label>
            <input
              id="welcome-name"
              ref={nameRef}
              className="auth-input"
              type="text"
              value={name}
              maxLength={MAX_NAME_LENGTH}
              autoComplete="nickname"
              placeholder="e.g. Ananya"
              onChange={(e) => setName(e.target.value)}
            />
            <p className="muted small">Optional — leave it blank and we&apos;ll call you Guest.</p>
          </div>

          <div className="settings-field">
            <span id="welcome-avatar-label" className="field-label">
              Pick your badge
            </span>
            <AvatarPicker value={avatar} onChange={setAvatar} labelledBy="welcome-avatar-label" size="lg" />
          </div>

          <button type="submit" className="btn btn-primary btn-lg btn-block">
            <Sparkles size={18} /> Start learning <ArrowRight size={18} />
          </button>
        </form>

        <p className="welcome-note">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>
            You can add a device PIN lock, connect optional cloud sync, or edit your name and badge any time in
            Settings. VerifQuest works fully offline.
          </span>
        </p>
      </main>
    </div>
  );
}
