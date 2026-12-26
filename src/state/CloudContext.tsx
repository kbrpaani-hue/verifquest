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
import { normalizeState, useProgress } from './ProgressContext';
import {
  CloudError,
  loadStoredCloudConfig,
  loadStoredCloudSession,
  mergeCloudProgress,
  pullCloudState,
  pushCloudState,
  refreshCloudSession,
  revokeCloudSession,
  saveStoredCloudConfig,
  saveStoredCloudSession,
  sendEmailOtp,
  verifyEmailOtp,
  type CloudConfig,
  type CloudSession,
} from '../lib/cloud';

export type CloudStatus = 'disabled' | 'signed-out' | 'syncing' | 'synced' | 'offline' | 'error';

export interface CloudResult {
  ok: boolean;
  message: string;
}

interface CloudContextValue {
  config: CloudConfig | null;
  session: CloudSession | null;
  status: CloudStatus;
  message: string;
  lastSyncedAt: string | null;
  connect: (config: CloudConfig) => void;
  disconnect: () => void;
  sendCode: (email: string) => Promise<CloudResult>;
  verifyCode: (email: string, code: string) => Promise<CloudResult>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const CloudContext = createContext<CloudContextValue | null>(null);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SYNC_DEBOUNCE_MS = 1500;
const REFRESH_MARGIN_MS = 30_000;
const RETRY_MS = 15_000;

function friendlyError(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'Cloud sync failed.';
}

function isAuthError(err: unknown): boolean {
  return err instanceof CloudError && (err.status === 401 || err.status === 403);
}

function browserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function CloudProvider({ children }: { children: ReactNode }) {
  const { state, ready, adoptState } = useProgress();
  const [config, setConfig] = useState<CloudConfig | null>(() => loadStoredCloudConfig());
  const [session, setSession] = useState<CloudSession | null>(() => {
    if (!loadStoredCloudConfig()) return null;
    return loadStoredCloudSession();
  });
  const [status, setStatus] = useState<CloudStatus>(() => {
    const cfg = loadStoredCloudConfig();
    if (!cfg) return 'disabled';
    return loadStoredCloudSession() ? 'syncing' : 'signed-out';
  });
  const [message, setMessage] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const configRef = useRef(config);
  configRef.current = config;
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const lastSyncedRef = useRef<string | null>(null);
  const syncingRef = useRef(false);
  const queuedRef = useRef(false);
  const initialSyncForRef = useRef<string | null>(null);
  const syncRef = useRef<() => Promise<void>>(async () => {});

  const applySession = useCallback((next: CloudSession | null) => {
    sessionRef.current = next;
    setSession(next);
    saveStoredCloudSession(next);
  }, []);

  const runSync = useCallback(async (): Promise<void> => {
    const cfg = configRef.current;
    const sess = sessionRef.current;
    if (!cfg || !sess) return;
    if (syncingRef.current) {
      queuedRef.current = true;
      return;
    }
    syncingRef.current = true;
    setStatus('syncing');
    try {
      let active = sess;
      if (active.expiresAt - Date.now() < REFRESH_MARGIN_MS) {
        try {
          active = await refreshCloudSession(cfg, active);
        } catch (err) {
          // A rejected refresh token (4xx) means the session is gone for good; a network error is
          // temporary and should keep the session so the next retry can refresh it.
          if (err instanceof CloudError && err.status >= 400 && err.status < 500) {
            applySession(null);
            setStatus('signed-out');
            setMessage('Your session expired. Sign in again to keep syncing.');
            return;
          }
          throw err;
        }
        applySession(active);
      }
      const rawRemote = await pullCloudState(cfg, active);
      const remote = rawRemote == null ? null : normalizeState(rawRemote);
      const local = stateRef.current;
      const merged = mergeCloudProgress(local, remote);
      if (merged.source === 'remote') {
        lastSyncedRef.current = merged.state.updatedAt;
        adoptState(merged.state);
        setLastSyncedAt(new Date().toISOString());
        setMessage('Pulled newer progress from your cloud account.');
      } else {
        if (!remote || remote.updatedAt !== local.updatedAt) {
          await pushCloudState(cfg, active, local);
        }
        lastSyncedRef.current = local.updatedAt;
        setLastSyncedAt(new Date().toISOString());
        setMessage('');
      }
      setStatus('synced');
    } catch (err) {
      if (isAuthError(err)) {
        applySession(null);
        setStatus('signed-out');
        setMessage('Your session expired. Sign in again to keep syncing.');
      } else {
        setStatus(browserOffline() ? 'offline' : 'error');
        setMessage(friendlyError(err));
      }
    } finally {
      syncingRef.current = false;
      if (queuedRef.current) {
        queuedRef.current = false;
        window.setTimeout(() => {
          void syncRef.current();
        }, 0);
      }
    }
  }, [adoptState, applySession]);

  useEffect(() => {
    syncRef.current = runSync;
  }, [runSync]);

  // Initial sync whenever a signed-in session appears (page load, sign-in, restored session).
  useEffect(() => {
    if (!config || !session) {
      initialSyncForRef.current = null;
      return;
    }
    if (!ready) return;
    if (initialSyncForRef.current === session.userId) return;
    initialSyncForRef.current = session.userId;
    void syncRef.current();
  }, [ready, config, session]);

  // Debounced push after any local progress change.
  useEffect(() => {
    if (!ready || !config || !session) return;
    if (state.updatedAt === lastSyncedRef.current) return;
    const timer = window.setTimeout(() => {
      void syncRef.current();
    }, SYNC_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [state, ready, config, session]);

  // Retry while offline / after an error (the `online` event below also kicks a sync).
  useEffect(() => {
    if (!config || !session || (status !== 'offline' && status !== 'error')) return;
    const timer = window.setTimeout(() => {
      void syncRef.current();
    }, RETRY_MS);
    return () => window.clearTimeout(timer);
  }, [status, config, session]);

  useEffect(() => {
    const onOnline = () => {
      if (configRef.current && sessionRef.current) void syncRef.current();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  const connect = useCallback(
    (next: CloudConfig) => {
      saveStoredCloudConfig(next);
      configRef.current = next;
      setConfig(next);
      applySession(null);
      lastSyncedRef.current = null;
      initialSyncForRef.current = null;
      setLastSyncedAt(null);
      setMessage('');
      setStatus('signed-out');
    },
    [applySession],
  );

  const disconnect = useCallback(() => {
    const cfg = configRef.current;
    const sess = sessionRef.current;
    if (cfg && sess) void revokeCloudSession(cfg, sess.accessToken);
    saveStoredCloudConfig(null);
    saveStoredCloudSession(null);
    configRef.current = null;
    setConfig(null);
    applySession(null);
    lastSyncedRef.current = null;
    initialSyncForRef.current = null;
    setLastSyncedAt(null);
    setMessage('');
    setStatus('disabled');
  }, [applySession]);

  const signOut = useCallback(async () => {
    const cfg = configRef.current;
    const sess = sessionRef.current;
    if (cfg && sess) await revokeCloudSession(cfg, sess.accessToken);
    applySession(null);
    lastSyncedRef.current = null;
    initialSyncForRef.current = null;
    setLastSyncedAt(null);
    setMessage('');
    setStatus('signed-out');
  }, [applySession]);

  const sendCode = useCallback(async (rawEmail: string): Promise<CloudResult> => {
    const cfg = configRef.current;
    if (!cfg) return { ok: false, message: 'Connect a cloud project first.' };
    const email = rawEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return { ok: false, message: 'Enter a valid email address.' };
    try {
      await sendEmailOtp(cfg, email);
      return { ok: true, message: `We sent a 6-digit sign-in code to ${email}.` };
    } catch (err) {
      return { ok: false, message: friendlyError(err) };
    }
  }, []);

  const verifyCode = useCallback(
    async (rawEmail: string, rawCode: string): Promise<CloudResult> => {
      const cfg = configRef.current;
      if (!cfg) return { ok: false, message: 'Connect a cloud project first.' };
      const email = rawEmail.trim().toLowerCase();
      const code = rawCode.replace(/\s+/g, '');
      if (!EMAIL_RE.test(email)) return { ok: false, message: 'Enter a valid email address.' };
      if (!/^\d{6,10}$/.test(code)) return { ok: false, message: 'Enter the numeric code from your email.' };
      try {
        const next = await verifyEmailOtp(cfg, email, code);
        initialSyncForRef.current = null;
        applySession(next);
        setStatus('syncing');
        setMessage('Signed in. Syncing your progress…');
        return { ok: true, message: `Signed in as ${next.email || email}.` };
      } catch (err) {
        return { ok: false, message: friendlyError(err) };
      }
    },
    [applySession],
  );

  const syncNow = useCallback(async () => {
    await syncRef.current();
  }, []);

  const value = useMemo<CloudContextValue>(
    () => ({ config, session, status, message, lastSyncedAt, connect, disconnect, sendCode, verifyCode, signOut, syncNow }),
    [config, session, status, message, lastSyncedAt, connect, disconnect, sendCode, verifyCode, signOut, syncNow],
  );

  return <CloudContext.Provider value={value}>{children}</CloudContext.Provider>;
}

export function useCloud(): CloudContextValue {
  const ctx = useContext(CloudContext);
  if (!ctx) throw new Error('useCloud must be used inside <CloudProvider>');
  return ctx;
}
