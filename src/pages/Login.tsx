import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  CloudOff,
  LoaderCircle,
  Lock,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useProgress } from '../state/ProgressContext';
import { useCloud, type CloudStatus } from '../state/CloudContext';
import { useLock } from '../state/LockContext';
import { validateCloudConfig } from '../lib/cloud';
import { isNativeApp } from '../lib/native';
import { Avatar } from '../components/Avatar';
import { CodeBlock } from '../components/CodeBlock';

interface Notice {
  ok: boolean;
  message: string;
}

const STATUS_META: Record<CloudStatus, { label: string; cls: string }> = {
  disabled: { label: 'Not connected', cls: '' },
  'signed-out': { label: 'Signed out', cls: '' },
  syncing: { label: 'Syncing…', cls: 'pill-sync' },
  synced: { label: 'Synced', cls: 'pill-ok' },
  offline: { label: 'Offline — will retry', cls: 'pill-warn' },
  error: { label: 'Sync problem', cls: 'pill-bad' },
};

const SETUP_SQL = `-- Run once in Supabase -> SQL Editor
create table if not exists public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.progress enable row level security;

create policy "read own progress" on public.progress
  for select using (auth.uid() = user_id);
create policy "insert own progress" on public.progress
  for insert with check (auth.uid() = user_id);
create policy "update own progress" on public.progress
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);`;

function projectHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export function Login() {
  const { state, syncMode } = useProgress();
  const { hasPin, lockNow } = useLock();
  const {
    config,
    session,
    status,
    message,
    lastSyncedAt,
    connect,
    disconnect,
    sendCode,
    verifyCode,
    signOut,
    syncNow,
  } = useCloud();

  // Connect-project form (shown expanded whenever no project is configured yet).
  const [showConnect, setShowConnect] = useState(!config);
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [configError, setConfigError] = useState('');

  // Email one-time-code sign-in.
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  // A new session (sign-in / sign-out / expiry) resets the email flow for the next time.
  useEffect(() => {
    if (!session) setStep('email');
  }, [session]);

  const host = config ? projectHost(config.url) : '';
  const meta = STATUS_META[status];

  function handleConnect(e: FormEvent) {
    e.preventDefault();
    const res = validateCloudConfig(url, anonKey);
    if (!res.ok) {
      setConfigError(res.error);
      return;
    }
    connect(res.config);
    setConfigError('');
    setUrl('');
    setAnonKey('');
    setShowConnect(false);
    setStep('email');
    setNotice({ ok: true, message: 'Cloud project connected. Enter your email to get a sign-in code.' });
  }

  function handleDisconnect() {
    disconnect();
    setShowConnect(true);
    setNotice(null);
    setStep('email');
  }

  async function handleSend(e?: FormEvent) {
    e?.preventDefault();
    if (busy) return;
    setBusy(true);
    const cleanEmail = email.trim().toLowerCase();
    const res = await sendCode(cleanEmail);
    setBusy(false);
    setNotice(res);
    if (res.ok) {
      // Show the same normalised address the code was sent to.
      setEmail(cleanEmail);
      setStep('code');
      setCode('');
    }
  }

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const res = await verifyCode(email, code);
    setBusy(false);
    setNotice(res);
  }

  async function handleSignOut() {
    if (busy) return;
    setBusy(true);
    await signOut();
    setBusy(false);
    setStep('email');
    setCode('');
    setNotice({ ok: true, message: 'Signed out on this device. Your local progress is still saved here.' });
  }

  function handleChangeEmail() {
    setStep('email');
    setCode('');
    setNotice(null);
  }

  const storageLabel =
    syncMode === 'disk' ? 'Synced to disk' : syncMode === 'browser' ? (isNativeApp() ? 'Saved on device' : 'Saved in browser') : 'Loading…';

  // An expired/rejected session clears the session and leaves a cloud message; surface it on the sign-in form too.
  const formNotice: Notice | null = notice ?? (message ? { ok: false, message } : null);

  return (
    <div className="page login-page">
      <div className="login-layout">
        <section className="card login-main" aria-labelledby="login-heading">
          <div className="settings-head">
            <div className="settings-icon indigo">
              <LogIn size={20} />
            </div>
            <div>
              <h2 className="card-title" id="login-heading">
                Sign in to sync
              </h2>
              <p className="card-sub">
                Optional. Keep lessons, notes and streaks in step across your phone, this website and desktop. VerifQuest
                still works fully offline without an account.
              </p>
            </div>
          </div>

          {/* ── Signed in ─────────────────────────────────────────── */}
          {session ? (
            <div className="auth-signed-in">
              <div className="auth-identity">
                <Avatar id={state.profile.avatar} size="lg" />
                <div className="auth-identity-text">
                  <strong>{session.email || 'Signed in'}</strong>
                  <span className="muted small">Connected to {host}</span>
                </div>
                <span className={`pill ${meta.cls}`}>
                  {status === 'syncing' ? <LoaderCircle size={14} className="spin" /> : status === 'synced' ? <CheckCircle2 size={14} /> : <Cloud size={14} />}
                  {meta.label}
                </span>
              </div>

              {message && (
                <div className={`inline-msg-box ${status === 'error' || status === 'offline' ? 'bad' : 'ok'}`} role="status">
                  {status === 'error' || status === 'offline' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
                  <span>{message}</span>
                </div>
              )}

              <dl className="auth-facts">
                <div>
                  <dt>Last sync</dt>
                  <dd>
                    {lastSyncedAt
                      ? new Date(lastSyncedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
                      : status === 'syncing'
                        ? 'In progress…'
                        : 'Not yet this session'}
                  </dd>
                </div>
                <div>
                  <dt>How conflicts are handled</dt>
                  <dd>Newest progress wins; an empty device adopts your cloud copy.</dd>
                </div>
              </dl>

              <div className="settings-actions">
                <button type="button" className="btn btn-primary" onClick={() => void syncNow()} disabled={status === 'syncing'}>
                  <RefreshCw size={16} /> Sync now
                </button>
                <a className="btn btn-secondary" href="#/">
                  <ArrowLeft size={16} /> Go to dashboard
                </a>
                <button type="button" className="btn btn-secondary" onClick={() => void handleSignOut()} disabled={busy}>
                  <LogOut size={16} /> Sign out
                </button>
              </div>

              <p className="muted small auth-footnote">
                Connected project: <code className="inline-code">{host}</code>.{" "}
                <button type="button" className="link-btn" onClick={handleDisconnect}>
                  Disconnect project
                </button>
              </p>
            </div>
          ) : config ? (
            /* ── Configured, signed out ─────────────────────────── */
            <div className="auth-signin">
              {step === 'email' ? (
                <form className="auth-form" onSubmit={(e) => void handleSend(e)} noValidate>
                  <div className="settings-field">
                    <label htmlFor="login-email">Email address</label>
                    <input
                      id="login-email"
                      className="auth-input"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                    <p className="muted small">
                      We&apos;ll email you a one-time numeric code — no password to remember or leak.
                    </p>
                  </div>
                  {formNotice && (
                    <div className={`inline-msg-box ${formNotice.ok ? 'ok' : 'bad'}`} role={formNotice.ok ? 'status' : 'alert'}>
                      {formNotice.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                      <span>{formNotice.message}</span>
                    </div>
                  )}
                  <div className="settings-actions">
                    <button type="submit" className="btn btn-primary" disabled={busy}>
                      {busy ? <LoaderCircle size={16} className="spin" /> : <Mail size={16} />}
                      {busy ? 'Sending code…' : 'Email me a sign-in code'}
                    </button>
                    <a className="btn btn-secondary" href="#/">
                      Continue without an account
                    </a>
                  </div>
                </form>
              ) : (
                <form className="auth-form" onSubmit={(e) => void handleVerify(e)} noValidate>
                  <div className="auth-code-head">
                    <span className="auth-code-icon" aria-hidden="true">
                      <Mail size={18} />
                    </span>
                    <p>
                      We sent a sign-in code to <strong>{email}</strong>. Enter it below to sign in and sync.
                    </p>
                  </div>
                  <div className="settings-field">
                    <label htmlFor="login-code">Sign-in code</label>
                    <input
                      id="login-code"
                      ref={codeRef}
                      className="auth-input auth-code-input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]*"
                      maxLength={10}
                      placeholder="123456"
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    />
                    <p className="muted small">Usually 6 digits. The code expires after a few minutes.</p>
                  </div>
                  {formNotice && (
                    <div className={`inline-msg-box ${formNotice.ok ? 'ok' : 'bad'}`} role={formNotice.ok ? 'status' : 'alert'}>
                      {formNotice.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                      <span>{formNotice.message}</span>
                    </div>
                  )}
                  <div className="settings-actions">
                    <button type="submit" className="btn btn-primary" disabled={busy}>
                      {busy ? <LoaderCircle size={16} className="spin" /> : <LogIn size={16} />}
                      {busy ? 'Signing in…' : 'Sign in'}
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => void handleSend()} disabled={busy}>
                      <Send size={16} /> Resend code
                    </button>
                    <button type="button" className="link-btn" onClick={handleChangeEmail} disabled={busy}>
                      Use a different email
                    </button>
                  </div>
                </form>
              )}
              <p className="muted small auth-footnote">
                Connected project: <code className="inline-code">{host}</code>.{" "}
                <button type="button" className="link-btn" onClick={handleDisconnect}>
                  Disconnect
                </button>
              </p>
            </div>
          ) : (
            /* ── No cloud project connected yet ────────────────── */
            <div className="auth-setup">
              <div className="auth-banner">
                <CloudOff size={19} aria-hidden="true" />
                <div>
                  <strong>Cloud sync isn&apos;t connected yet</strong>
                  <p className="muted small">
                    VerifQuest doesn&apos;t run its own accounts server. Sign-in uses your own free Supabase project
                    (email one-time code + one small progress row per user). It takes about five minutes to set up, and
                    the free tier is more than enough for personal use.
                  </p>
                </div>
              </div>

              {notice && !showConnect && (
                <div className={`inline-msg-box ${notice.ok ? 'ok' : 'bad'}`} role={notice.ok ? 'status' : 'alert'}>
                  {notice.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                  <span>{notice.message}</span>
                </div>
              )}

              {showConnect ? (
                <form className="auth-form auth-connect" onSubmit={handleConnect} noValidate>
                  <div className="settings-field">
                    <label htmlFor="login-project-url">Supabase project URL</label>
                    <input
                      id="login-project-url"
                      className="auth-input auth-input-mono"
                      type="url"
                      inputMode="url"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="https://your-project.supabase.co"
                      value={url}
                      onChange={(e) => {
                        setUrl(e.target.value);
                        if (configError) setConfigError('');
                      }}
                    />
                  </div>
                  <div className="settings-field">
                    <label htmlFor="login-anon-key">Anon public key</label>
                    <input
                      id="login-anon-key"
                      className="auth-input auth-input-mono"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…"
                      value={anonKey}
                      onChange={(e) => {
                        setAnonKey(e.target.value);
                        if (configError) setConfigError('');
                      }}
                    />
                    <p className="muted small">
                      Project Settings → API → <strong>anon public</strong> key. Never paste a{" "}
                      <code className="inline-code">service_role</code> key here.
                    </p>
                  </div>
                  {configError && (
                    <div className="inline-msg-box bad" role="alert">
                      <AlertTriangle size={16} />
                      <span>{configError}</span>
                    </div>
                  )}
                  <div className="settings-actions">
                    <button type="submit" className="btn btn-primary">
                      <Cloud size={16} /> Connect project
                    </button>
                    {config && (
                      <button type="button" className="btn btn-secondary" onClick={() => setShowConnect(false)}>
                        <X size={16} /> Cancel
                      </button>
                    )}
                    <a className="btn btn-secondary" href="#/">
                      Continue without an account
                    </a>
                  </div>
                </form>
              ) : (
                <div className="settings-actions">
                  <button type="button" className="btn btn-primary" onClick={() => setShowConnect(true)}>
                    <Cloud size={16} /> Connect a cloud project
                  </button>
                  <a className="btn btn-secondary" href="#/">
                    Continue without an account
                  </a>
                </div>
              )}

              <details className="auth-help">
                <summary>How to set it up (5-minute walkthrough)</summary>
                <ol className="auth-steps">
                  <li>
                    Create a free project at <strong>supabase.com</strong> — pick the region closest to you.
                  </li>
                  <li>
                    In the Supabase dashboard open <strong>SQL Editor → New query</strong>, paste the schema below and
                    press <strong>Run</strong>. It creates a private <code className="inline-code">progress</code> table
                    where each signed-in user can only read and write their own row.
                  </li>
                  <li>
                    Open <strong>Project Settings → API</strong> and copy the <strong>Project URL</strong> and the{" "}
                    <strong>anon public</strong> key into the form above.
                  </li>
                  <li>
                    Enter your email above and you&apos;re in. On another device (phone, desktop, another browser),
                    connect the same project and sign in with the same email — your progress follows you.
                  </li>
                </ol>
                <CodeBlock code={SETUP_SQL} lang="sql" title="setup.sql — run once in Supabase SQL Editor" />
                <p className="muted small">
                  In Supabase, <strong>Authentication → Providers → Email</strong> should stay enabled (it is by
                  default). The built-in email sender is rate-limited, which is fine for personal sign-in codes.
                </p>
              </details>
            </div>
          )}
        </section>

        <aside className="login-side" aria-label="This device">
          <section className="card login-side-card">
            <div className="login-device-head">
              <Avatar id={state.profile.avatar} size="lg" />
              <div>
                <h2 className="login-side-title">{state.profile.name || 'Engineer'}</h2>
                <p className="muted small">Local profile on this device</p>
              </div>
            </div>
            <dl className="login-status-list">
              <div>
                <dt>Progress</dt>
                <dd>{storageLabel}</dd>
              </div>
              <div>
                <dt>Cloud sync</dt>
                <dd>{config ? (session ? meta.label : 'Connected — not signed in') : 'Off (optional)'}</dd>
              </div>
              <div>
                <dt>PIN lock</dt>
                <dd>{hasPin ? 'On' : 'Off'}</dd>
              </div>
            </dl>
            <div className="settings-actions login-side-actions">
              <a className="btn btn-secondary btn-sm" href="#/settings">
                Edit profile, PIN &amp; data
              </a>
              {hasPin && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={lockNow}>
                  <Lock size={15} /> Lock now
                </button>
              )}
            </div>
          </section>

          <section className="card login-side-card">
            <h3 className="login-side-title login-side-title-row">
              <ShieldCheck size={16} aria-hidden="true" /> How your data is handled
            </h3>
            <ul className="login-privacy-list">
              <li>
                <strong>Local-first.</strong> Lessons, notes and streaks save on this device whether or not you sign in.
              </li>
              <li>
                <strong>No passwords.</strong> Sign-in is a short code emailed to you; sessions renew automatically and
                tokens stay in this browser.
              </li>
              <li>
                <strong>Your project, your data.</strong> Cloud progress lives in the Supabase project you connect,
                protected by row-level security — we run no servers and see nothing.
              </li>
              <li>
                <strong>The PIN stays local.</strong> The device PIN is never uploaded, synced or included in backups.
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
