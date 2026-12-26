/**
 * Optional cloud sync + email sign-in, built on a user-supplied Supabase project over its
 * plain HTTPS REST API (no SDK). Everything works without it; once a project URL + anon key
 * are connected in Settings, progress can follow the student across devices.
 *
 * Auth:   POST {url}/auth/v1/otp     → emails a 6-digit code (create_user: true)
 *         POST {url}/auth/v1/verify  → exchanges { email, token } for an access/refresh token
 *         POST {url}/auth/v1/token?grant_type=refresh_token
 *         POST {url}/auth/v1/logout
 * Data:   GET/POST {url}/rest/v1/progress (one row per user, protected by row-level security)
 */
import type { ProgressState } from '../types';

export const CLOUD_CONFIG_KEY = 'verifquest:cloud:config:v1';
export const CLOUD_SESSION_KEY = 'verifquest:cloud:session:v1';

export interface CloudConfig {
  url: string;
  anonKey: string;
}

export interface CloudSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds when the access token expires. */
  expiresAt: number;
  email: string;
  userId: string;
}

export class CloudError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = 'CloudError';
    this.status = status;
  }
}

export type ConfigValidation = { ok: true; config: CloudConfig } | { ok: false; error: string };

export function validateCloudConfig(rawUrl: string, rawKey: string): ConfigValidation {
  const url = (rawUrl || '').trim();
  const key = (rawKey || '').trim();
  if (!url) return { ok: false, error: 'Enter your Supabase project URL.' };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, error: 'That does not look like a valid URL (expected https://your-project.supabase.co).' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'The project URL must start with https://' };
  }
  if (!key) return { ok: false, error: 'Paste the anon public key from your Supabase project.' };
  if (key.length < 20) return { ok: false, error: 'That key looks too short — paste the full anon public key.' };
  return { ok: true, config: { url: parsed.origin, anonKey: key } };
}

export function loadStoredCloudConfig(): CloudConfig | null {
  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { url?: unknown; anonKey?: unknown } | null;
      const res = validateCloudConfig(typeof parsed?.url === 'string' ? parsed.url : '', typeof parsed?.anonKey === 'string' ? parsed.anonKey : '');
      if (res.ok) return res.config;
    }
  } catch {
    /* fall through to build-time defaults */
  }
  const envUrl = import.meta.env.VITE_SUPABASE_URL;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (typeof envUrl === 'string' && typeof envKey === 'string') {
    const res = validateCloudConfig(envUrl, envKey);
    if (res.ok) return res.config;
  }
  return null;
}

export function saveStoredCloudConfig(config: CloudConfig | null): void {
  try {
    if (config) localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(config));
    else localStorage.removeItem(CLOUD_CONFIG_KEY);
  } catch {
    /* storage unavailable — cloud config lives in memory only */
  }
}

export function parseCloudSession(raw: unknown): CloudSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.accessToken !== 'string' || !r.accessToken) return null;
  if (typeof r.refreshToken !== 'string' || !r.refreshToken) return null;
  if (typeof r.userId !== 'string' || !r.userId) return null;
  if (typeof r.expiresAt !== 'number' || !Number.isFinite(r.expiresAt)) return null;
  return {
    accessToken: r.accessToken,
    refreshToken: r.refreshToken,
    expiresAt: r.expiresAt,
    email: typeof r.email === 'string' ? r.email : '',
    userId: r.userId,
  };
}

export function loadStoredCloudSession(): CloudSession | null {
  try {
    const raw = localStorage.getItem(CLOUD_SESSION_KEY);
    return raw ? parseCloudSession(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveStoredCloudSession(session: CloudSession | null): void {
  try {
    if (session) localStorage.setItem(CLOUD_SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(CLOUD_SESSION_KEY);
  } catch {
    /* storage unavailable */
  }
}

interface TokenPayload {
  access_token?: unknown;
  refresh_token?: unknown;
  expires_in?: unknown;
  user?: { id?: unknown; email?: unknown } | null;
}

function sessionFromToken(payload: TokenPayload, fallbackEmail = ''): CloudSession {
  if (typeof payload.access_token !== 'string' || typeof payload.refresh_token !== 'string') {
    throw new CloudError('The sign-in service returned an unexpected response.');
  }
  const user = payload.user ?? {};
  if (typeof user.id !== 'string' || !user.id) throw new CloudError('The sign-in service did not return a user id.');
  const ttl = typeof payload.expires_in === 'number' && payload.expires_in > 0 ? payload.expires_in : 3600;
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    expiresAt: Date.now() + ttl * 1000,
    email: typeof user.email === 'string' && user.email ? user.email : fallbackEmail,
    userId: user.id,
  };
}

async function cloudFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new CloudError('Could not reach the cloud service. Check your internet connection.', 0);
  }
}

function friendlyAuthMessage(raw: string): string {
  const msg = raw.toLowerCase();
  if (/rate limit|too many/.test(msg)) return 'Too many emails requested — wait a minute and try again.';
  if (/expired|invalid.*(token|otp|code)|token.*invalid/.test(msg)) return 'That code is invalid or has expired. Request a new one.';
  if (/signups? not allowed|not allowed/.test(msg)) return 'This project is not accepting new sign-ups right now.';
  if (/unable to validate email|invalid email/.test(msg)) return 'That email address was rejected by the sign-in service.';
  return raw;
}

async function errorFromResponse(res: Response): Promise<CloudError> {
  let msg = '';
  try {
    const body = (await res.json()) as { error_description?: string; msg?: string; message?: string; error?: string };
    msg = body?.error_description || body?.msg || body?.message || body?.error || '';
  } catch {
    /* non-JSON error body */
  }
  if (res.status === 429) msg = msg || 'Too many requests — wait a minute and try again.';
  return new CloudError(msg ? friendlyAuthMessage(msg) : `Cloud request failed (${res.status}).`, res.status);
}

function authHeaders(config: CloudConfig, accessToken?: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: config.anonKey, 'Content-Type': 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return headers;
}

/** Ask Supabase to email a one-time sign-in code to this address (creates the user if new). */
export async function sendEmailOtp(config: CloudConfig, email: string): Promise<void> {
  const res = await cloudFetch(`${config.url}/auth/v1/otp`, {
    method: 'POST',
    headers: authHeaders(config),
    body: JSON.stringify({ email, create_user: true }),
  });
  if (!res.ok) throw await errorFromResponse(res);
}

/** Exchange the emailed code for a session. */
export async function verifyEmailOtp(config: CloudConfig, email: string, code: string): Promise<CloudSession> {
  const res = await cloudFetch(`${config.url}/auth/v1/verify`, {
    method: 'POST',
    headers: authHeaders(config),
    body: JSON.stringify({ type: 'email', email, token: code }),
  });
  if (!res.ok) throw await errorFromResponse(res);
  return sessionFromToken((await res.json()) as TokenPayload, email);
}

export async function refreshCloudSession(config: CloudConfig, session: CloudSession): Promise<CloudSession> {
  const res = await cloudFetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: authHeaders(config),
    body: JSON.stringify({ refresh_token: session.refreshToken }),
  });
  if (!res.ok) throw await errorFromResponse(res);
  const next = sessionFromToken((await res.json()) as TokenPayload, session.email);
  return { ...next, email: next.email || session.email };
}

export async function revokeCloudSession(config: CloudConfig, accessToken: string): Promise<void> {
  try {
    await cloudFetch(`${config.url}/auth/v1/logout`, { method: 'POST', headers: authHeaders(config, accessToken) });
  } catch {
    /* best effort — the local session is cleared regardless */
  }
}

/** Fetch the signed-in user's saved progress, or null if they have never synced. */
export async function pullCloudState(config: CloudConfig, session: CloudSession): Promise<unknown | null> {
  const url = `${config.url}/rest/v1/progress?select=state&user_id=eq.${encodeURIComponent(session.userId)}&limit=1`;
  const res = await cloudFetch(url, {
    headers: { apikey: config.anonKey, Authorization: `Bearer ${session.accessToken}`, Accept: 'application/json' },
  });
  if (!res.ok) throw await errorFromResponse(res);
  const rows: unknown = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const row = rows[0] as { state?: unknown } | null;
  return row?.state ?? null;
}

/** Upsert the user's progress row. */
export async function pushCloudState(config: CloudConfig, session: CloudSession, state: ProgressState): Promise<void> {
  const res = await cloudFetch(`${config.url}/rest/v1/progress?on_conflict=user_id`, {
    method: 'POST',
    headers: {
      ...authHeaders(config, session.accessToken),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({ user_id: session.userId, state, updated_at: state.updatedAt }),
  });
  if (!res.ok) throw await errorFromResponse(res);
}

/** True when the student has actually done something worth syncing. */
export function hasCloudActivity(state: ProgressState): boolean {
  const lessonActivity = Object.values(state.lessons).some(
    (l) => l.completed || (l.notes ?? '').trim().length > 0 || typeof l.lastScore === 'number',
  );
  return (
    lessonActivity ||
    state.quizzes.length > 0 ||
    Object.keys(state.flashcards).length > 0 ||
    state.sessions.length > 0 ||
    Object.keys(state.tasks).length > 0
  );
}

/**
 * Decide which copy wins when local and cloud progress meet.
 * - Nothing in the cloud → keep local (and push it).
 * - Local device is empty (fresh install / brand-new browser) → adopt the cloud copy, even though
 *   its timestamp may be older than the default state created moments ago on this device.
 * - Otherwise the most recently updated copy wins (last write wins).
 */
export function mergeCloudProgress(
  local: ProgressState,
  remote: ProgressState | null,
): { state: ProgressState; source: 'local' | 'remote' } {
  if (!remote) return { state: local, source: 'local' };
  const timeOf = (s: ProgressState) => {
    const t = Date.parse(s.updatedAt);
    return Number.isFinite(t) ? t : 0;
  };
  if (!hasCloudActivity(local) || timeOf(remote) > timeOf(local)) return { state: remote, source: 'remote' };
  return { state: local, source: 'local' };
}
