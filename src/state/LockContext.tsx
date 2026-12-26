import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { clearPinLock, createPinLock, hasPinLock, verifyPinLock } from '../lib/lock';

interface LockContextValue {
  /** True when this device has a PIN set. */
  hasPin: boolean;
  /** True while the app is locked and the content should stay hidden. */
  locked: boolean;
  setPin: (pin: string) => Promise<void>;
  /** Remove the PIN. Returns true if a current PIN was required and matched (or none is set). */
  removePin: (currentPin?: string) => Promise<boolean>;
  /** Clear a forgotten PIN without verifying it (progress is not encrypted by the PIN) and unlock. */
  resetLock: () => void;
  unlock: (pin: string) => Promise<boolean>;
  lockNow: () => void;
  /** True when the device can hash a PIN (Web Crypto available). */
  supported: boolean;
}

const LockContext = createContext<LockContextValue | null>(null);

function lockSupported(): boolean {
  return typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.subtle !== 'undefined';
}

export function LockProvider({ children }: { children: ReactNode }) {
  const supported = lockSupported();
  const [hasPin, setHasPin] = useState<boolean>(() => supported && hasPinLock());
  // If a PIN exists, the app always opens locked — including after a reload.
  const [locked, setLocked] = useState<boolean>(() => supported && hasPinLock());

  // Keep the lock state in step if the PIN is removed in another tab.
  useEffect(() => {
    const onStorage = () => {
      const now = supported && hasPinLock();
      setHasPin(now);
      if (!now) setLocked(false);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [supported]);

  const setPin = useCallback(async (pin: string) => {
    await createPinLock(pin);
    setHasPin(true);
  }, []);

  const removePin = useCallback(
    async (currentPin?: string) => {
      if (hasPinLock()) {
        if (!currentPin || !(await verifyPinLock(currentPin))) return false;
      }
      clearPinLock();
      setHasPin(false);
      setLocked(false);
      return true;
    },
    [],
  );

  const resetLock = useCallback(() => {
    clearPinLock();
    setHasPin(false);
    setLocked(false);
  }, []);

  const unlock = useCallback(async (pin: string) => {
    const ok = await verifyPinLock(pin);
    if (ok) setLocked(false);
    return ok;
  }, []);

  const lockNow = useCallback(() => {
    if (hasPinLock()) setLocked(true);
  }, []);

  const value = useMemo<LockContextValue>(
    () => ({ hasPin, locked, setPin, removePin, resetLock, unlock, lockNow, supported }),
    [hasPin, locked, setPin, removePin, resetLock, unlock, lockNow, supported],
  );

  return <LockContext.Provider value={value}>{children}</LockContext.Provider>;
}

export function useLock(): LockContextValue {
  const ctx = useContext(LockContext);
  if (!ctx) throw new Error('useLock must be used inside <LockProvider>');
  return ctx;
}
