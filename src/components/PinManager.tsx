import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, KeyRound, Lock, LockKeyhole, ShieldCheck, Trash2, X } from 'lucide-react';
import { useLock } from '../state/LockContext';
import { verifyPinLock } from '../lib/lock';

type Mode = 'idle' | 'set' | 'change' | 'remove';

interface Feedback {
  ok: boolean;
  message: string;
}

/**
 * Set, change or remove the device PIN. Lives in Settings and on the Account page.
 * `idPrefix` keeps ids unique if the component is mounted more than once.
 */
export function PinManager({ idPrefix = 'pin' }: { idPrefix?: string }) {
  const { hasPin, supported, setPin, removePin, lockNow } = useLock();
  const [mode, setMode] = useState<Mode>('idle');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode !== 'idle') firstFieldRef.current?.focus();
  }, [mode]);

  function resetFields() {
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
  }

  function open(next: Mode) {
    resetFields();
    setFeedback(null);
    setMode(next);
  }

  function cancel() {
    resetFields();
    setMode('idle');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (mode === 'set') {
        if (!/^\d{4,8}$/.test(newPin)) return setFeedback({ ok: false, message: 'PIN must be 4 to 8 digits (numbers only).' });
        if (newPin !== confirmPin) return setFeedback({ ok: false, message: 'The two PINs do not match. Try again.' });
        await setPin(newPin);
        resetFields();
        setMode('idle');
        setFeedback({ ok: true, message: 'PIN lock is on. VerifQuest will ask for it next time it opens on this device.' });
      } else if (mode === 'change') {
        if (!/^\d{4,8}$/.test(currentPin)) return setFeedback({ ok: false, message: 'Enter your current PIN (4 to 8 digits).' });
        if (!(await verifyPinLock(currentPin))) return setFeedback({ ok: false, message: 'Current PIN is incorrect. Nothing was changed.' });
        if (!/^\d{4,8}$/.test(newPin)) return setFeedback({ ok: false, message: 'New PIN must be 4 to 8 digits (numbers only).' });
        if (newPin !== confirmPin) return setFeedback({ ok: false, message: 'The two new PINs do not match. Try again.' });
        await setPin(newPin);
        resetFields();
        setMode('idle');
        setFeedback({ ok: true, message: 'PIN updated. Use the new PIN next time VerifQuest opens.' });
      } else if (mode === 'remove') {
        if (!/^\d{4,8}$/.test(currentPin)) return setFeedback({ ok: false, message: 'Enter your current PIN to remove it.' });
        const removed = await removePin(currentPin);
        if (!removed) return setFeedback({ ok: false, message: 'Incorrect PIN. The lock was not removed.' });
        resetFields();
        setMode('idle');
        setFeedback({ ok: true, message: 'PIN lock removed. VerifQuest will open without a PIN on this device.' });
      }
    } catch (err) {
      setFeedback({ ok: false, message: err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  function pinField(opts: {
    id: string;
    label: string;
    value: string;
    set: (v: string) => void;
    autoComplete?: string;
    first?: boolean;
    hint?: string;
  }) {
    return (
      <div className="settings-field pin-field">
        <label htmlFor={opts.id}>{opts.label}</label>
        <input
          id={opts.id}
          ref={opts.first ? firstFieldRef : undefined}
          className="auth-input auth-input-pin"
          type="password"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={opts.autoComplete ?? 'off'}
          maxLength={8}
          value={opts.value}
          placeholder="••••"
          aria-describedby={opts.hint ? `${opts.id}-hint` : undefined}
          onChange={(e) => opts.set(e.target.value.replace(/\D/g, '').slice(0, 8))}
        />
        {opts.hint && (
          <p className="muted small" id={`${opts.id}-hint`}>
            {opts.hint}
          </p>
        )}
      </div>
    );
  }

  if (!supported) {
    return (
      <div className="inline-msg-box bad" role="status">
        <AlertTriangle size={16} />
        <span>PIN lock needs the Web Crypto API, which this browser context does not provide. Open VerifQuest on HTTPS or localhost to use a PIN.</span>
      </div>
    );
  }

  return (
    <div className="pin-manager">
      <div className="security-status">
        {hasPin ? (
          <>
            <ShieldCheck size={18} className="ok" />
            <div>
              <strong>PIN lock is on</strong>
              <p className="muted small">
                VerifQuest asks for your PIN every time it opens on this device. The PIN is stored only as a salted
                PBKDF2 hash — never in your backups, exports or cloud sync.
              </p>
            </div>
          </>
        ) : (
          <>
            <LockKeyhole size={18} className="warn" />
            <div>
              <strong>No PIN set</strong>
              <p className="muted small">
                Add a 4–8 digit PIN so someone picking up this device cannot open VerifQuest. It is a convenience lock
                for casual access, not disk encryption.
              </p>
            </div>
          </>
        )}
      </div>

      {mode === 'idle' && (
        <div className="settings-actions">
          {hasPin ? (
            <>
              <button type="button" className="btn btn-primary" onClick={lockNow}>
                <Lock size={16} /> Lock now
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => open('change')}>
                <KeyRound size={16} /> Change PIN
              </button>
              <button type="button" className="btn btn-danger-soft" onClick={() => open('remove')}>
                <Trash2 size={16} /> Remove PIN
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => open('set')}>
              <Lock size={16} /> Set up PIN
            </button>
          )}
        </div>
      )}

      {mode !== 'idle' && (
        <form className="pin-form" onSubmit={(e) => void submit(e)} noValidate>
          <div className="pin-form-title">
            <strong>
              {mode === 'set' ? 'Choose a PIN' : mode === 'change' ? 'Change your PIN' : 'Remove PIN lock'}
            </strong>
            <button type="button" className="icon-btn tiny" onClick={cancel} aria-label="Cancel">
              <X size={15} />
            </button>
          </div>

          <div className="pin-form-grid">
            {(mode === 'change' || mode === 'remove') &&
              pinField({
                id: `${idPrefix}-current`,
                label: 'Current PIN',
                value: currentPin,
                set: setCurrentPin,
                first: true,
              })}
            {mode !== 'remove' &&
              pinField({
                id: `${idPrefix}-new`,
                label: mode === 'set' ? 'New PIN' : 'New PIN',
                value: newPin,
                set: setNewPin,
                first: mode === 'set',
                hint: '4 to 8 digits, numbers only.',
              })}
            {mode !== 'remove' &&
              pinField({
                id: `${idPrefix}-confirm`,
                label: 'Confirm new PIN',
                value: confirmPin,
                set: setConfirmPin,
              })}
          </div>

          <div className="settings-actions pin-form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Working…' : mode === 'set' ? 'Turn on PIN lock' : mode === 'change' ? 'Update PIN' : 'Remove PIN lock'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={cancel} disabled={busy}>
              Cancel
            </button>
          </div>
          {mode === 'remove' && (
            <p className="muted small">
              Removing the lock does not delete your progress. You can turn the PIN back on at any time.
            </p>
          )}
        </form>
      )}

      {feedback && (
        <div className={`inline-msg-box ${feedback.ok ? 'ok' : 'bad'}`} role={feedback.ok ? 'status' : 'alert'}>
          {feedback.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{feedback.message}</span>
        </div>
      )}
    </div>
  );
}
