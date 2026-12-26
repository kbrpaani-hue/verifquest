import { describe, expect, it } from 'vitest';
import type { ProgressState } from '../types';
import { DEFAULT_AVATAR, MAX_NAME_LENGTH, sanitizeAvatar, sanitizeName } from './profile';
import { derivePinHash, isValidPin, parseLockRecord } from './lock';
import { hasCloudActivity, mergeCloudProgress, parseCloudSession, validateCloudConfig } from './cloud';

function state(overrides: Partial<ProgressState> = {}): ProgressState {
  return {
    version: 1,
    startDate: '2027-01-01',
    dailyGoalMinutes: 150,
    theme: 'dark',
    profile: { name: 'Ananya', avatar: 'chip', onboarded: true },
    lessons: {},
    quizzes: [],
    flashcards: {},
    sessions: [],
    tasks: {},
    updatedAt: '2026-12-20T00:00:00.000Z',
    ...overrides,
  };
}

const HEX_64 = 'a'.repeat(64);
const HEX_32 = 'b'.repeat(32);

describe('profile helpers', () => {
  it('sanitizes names: trims, collapses whitespace, strips control characters and caps length', () => {
    expect(sanitizeName('  Ananya \n\t Rao  ')).toBe('Ananya Rao');
    expect(sanitizeName('a\u0000b\u001fc')).toBe('a b c');
    expect(sanitizeName('x'.repeat(80))).toHaveLength(MAX_NAME_LENGTH);
    expect(sanitizeName(42)).toBe('');
    expect(sanitizeName(null)).toBe('');
  });

  it('accepts only known avatars and falls back to the default chip', () => {
    expect(sanitizeAvatar('radar')).toBe('radar');
    expect(sanitizeAvatar('not-an-avatar')).toBe(DEFAULT_AVATAR);
    expect(sanitizeAvatar(undefined)).toBe(DEFAULT_AVATAR);
  });
});

describe('PIN helpers', () => {
  it('accepts only 4 to 8 digit PINs', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('12345678')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('123456789')).toBe(false);
    expect(isValidPin('12a4')).toBe(false);
    expect(isValidPin('')).toBe(false);
  });

  it('derives a deterministic PBKDF2 hash that depends on both PIN and salt', async () => {
    const saltA = new Uint8Array(16).fill(7);
    const saltB = new Uint8Array(16).fill(8);
    const a1 = await derivePinHash('2468', saltA, 1000);
    const a2 = await derivePinHash('2468', saltA, 1000);
    const b = await derivePinHash('2468', saltB, 1000);
    const otherPin = await derivePinHash('1357', saltA, 1000);
    expect(a1).toMatch(/^[0-9a-f]{64}$/);
    expect(a1).toBe(a2);
    expect(a1).not.toBe(b);
    expect(a1).not.toBe(otherPin);
  });

  it('validates stored lock records strictly', () => {
    expect(parseLockRecord({ version: 1, salt: HEX_32, hash: HEX_64, iterations: 120000 })).not.toBeNull();
    expect(parseLockRecord({ version: 2, salt: HEX_32, hash: HEX_64, iterations: 120000 })).toBeNull();
    expect(parseLockRecord({ version: 1, salt: 'short', hash: HEX_64, iterations: 120000 })).toBeNull();
    expect(parseLockRecord({ version: 1, salt: HEX_32, hash: 'z'.repeat(64), iterations: 120000 })).toBeNull();
    expect(parseLockRecord({ version: 1, salt: HEX_32, hash: HEX_64, iterations: 0 })).toBeNull();
    expect(parseLockRecord(null)).toBeNull();
  });
});

describe('cloud helpers', () => {
  const KEY = 'sb_publishable_1234567890abcdefghijklmnop';

  it('validates project URL + anon key and normalises the URL to its origin', () => {
    const ok = validateCloudConfig('  https://abc.supabase.co/some/path  ', ` ${KEY} `);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.config.url).toBe('https://abc.supabase.co');
      expect(ok.config.anonKey).toBe(KEY);
    }
    expect(validateCloudConfig('', KEY).ok).toBe(false);
    expect(validateCloudConfig('not a url', KEY).ok).toBe(false);
    expect(validateCloudConfig('ftp://abc.supabase.co', KEY).ok).toBe(false);
    expect(validateCloudConfig('https://abc.supabase.co', 'short').ok).toBe(false);
  });

  it('round-trips a stored cloud session and rejects malformed ones', () => {
    const raw = {
      accessToken: 'access',
      refreshToken: 'refresh',
      expiresAt: 1_900_000_000_000,
      email: 'a@b.co',
      userId: 'user-1',
    };
    expect(parseCloudSession(raw)).toEqual(raw);
    expect(parseCloudSession({ ...raw, userId: '' })).toBeNull();
    expect(parseCloudSession({ ...raw, expiresAt: 'soon' })).toBeNull();
    expect(parseCloudSession(null)).toBeNull();
  });

  it('detects whether a state has any real study activity', () => {
    expect(hasCloudActivity(state())).toBe(false);
    expect(hasCloudActivity(state({ lessons: { l1: { completed: true } } }))).toBe(true);
    expect(hasCloudActivity(state({ lessons: { l1: { completed: false, notes: 'note' } } }))).toBe(true);
    expect(hasCloudActivity(state({ sessions: [{ id: 's', at: '2026-12-20T00:00:00Z', minutes: 25, label: 'Focus' }] }))).toBe(true);
    // A profile name alone is not study progress worth keeping over a real cloud copy.
    expect(hasCloudActivity(state({ profile: { name: 'Ananya', avatar: 'bug', onboarded: true } }))).toBe(false);
  });

  it('merges local and cloud progress: empty device adopts cloud, otherwise newest wins', () => {
    const local = state({ updatedAt: '2026-12-21T10:00:00.000Z' });
    const remoteOlder = state({
      updatedAt: '2026-12-19T10:00:00.000Z',
      lessons: { l1: { completed: true } },
    });
    const remoteNewer = state({
      updatedAt: '2026-12-22T10:00:00.000Z',
      lessons: { l1: { completed: true } },
    });

    // No cloud copy at all → keep local.
    expect(mergeCloudProgress(local, null)).toEqual({ state: local, source: 'local' });
    // Empty local device (fresh install) → adopt the cloud copy even though it looks "older".
    expect(mergeCloudProgress(local, remoteOlder)).toEqual({ state: remoteOlder, source: 'remote' });
    // Both have activity → newest updatedAt wins.
    const activeLocal = state({ updatedAt: '2026-12-21T10:00:00.000Z', lessons: { l2: { completed: true } } });
    expect(mergeCloudProgress(activeLocal, remoteOlder)).toEqual({ state: activeLocal, source: 'local' });
    expect(mergeCloudProgress(activeLocal, remoteNewer)).toEqual({ state: remoteNewer, source: 'remote' });
  });
});
