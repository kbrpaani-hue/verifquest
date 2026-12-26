/**
 * Device-local app lock (PIN). The PIN is never stored in plain text and never leaves the device:
 * a random salt + PBKDF2-SHA-256 hash live in localStorage under LOCK_STORAGE_KEY, separate from
 * progress and from exports/cloud sync. This is a convenience lock, not disk encryption.
 */

export const LOCK_STORAGE_KEY = 'verifquest:lock:v1';
export const PIN_MIN = 4;
export const PIN_MAX = 8;

const ITERATIONS = 120_000;
const SALT_BYTES = 16;
const HASH_BYTES = 32;

export interface LockRecord {
  version: 1;
  salt: string;
  hash: string;
  iterations: number;
}

export function isValidPin(pin: string): boolean {
  return /^\d{4,8}$/.test(pin) && pin.length >= PIN_MIN && pin.length <= PIN_MAX;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function getCrypto(): Crypto {
  const c = globalThis.crypto;
  if (!c?.subtle) throw new Error('Secure hashing is not available here, so a PIN cannot be used.');
  return c;
}

export async function derivePinHash(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const subtle = getCrypto().subtle;
  const key = await subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const saltBuf = salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer;
  const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBuf, iterations }, key, HASH_BYTES * 8);
  return bytesToHex(new Uint8Array(bits));
}

export function parseLockRecord(raw: unknown): LockRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.version !== 1) return null;
  if (typeof r.salt !== 'string' || r.salt.length !== SALT_BYTES * 2) return null;
  if (typeof r.hash !== 'string' || r.hash.length !== HASH_BYTES * 2) return null;
  if (typeof r.iterations !== 'number' || !Number.isInteger(r.iterations) || r.iterations < 1 || r.iterations > 2_000_000) return null;
  if (!hexToBytes(r.salt) || !hexToBytes(r.hash)) return null;
  return { version: 1, salt: r.salt, hash: r.hash, iterations: r.iterations };
}

export function readLockRecord(): LockRecord | null {
  try {
    const raw = localStorage.getItem(LOCK_STORAGE_KEY);
    return raw ? parseLockRecord(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function hasPinLock(): boolean {
  return readLockRecord() !== null;
}

export async function createPinLock(pin: string): Promise<void> {
  if (!isValidPin(pin)) throw new Error(`PIN must be ${PIN_MIN}–${PIN_MAX} digits.`);
  const salt = new Uint8Array(SALT_BYTES);
  getCrypto().getRandomValues(salt);
  const hash = await derivePinHash(pin, salt, ITERATIONS);
  const record: LockRecord = { version: 1, salt: bytesToHex(salt), hash, iterations: ITERATIONS };
  localStorage.setItem(LOCK_STORAGE_KEY, JSON.stringify(record));
}

export async function verifyPinLock(pin: string): Promise<boolean> {
  const record = readLockRecord();
  if (!record || !isValidPin(pin)) return false;
  const salt = hexToBytes(record.salt);
  if (!salt) return false;
  const hash = await derivePinHash(pin, salt, record.iterations);
  if (hash.length !== record.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ record.hash.charCodeAt(i);
  return diff === 0;
}

export function clearPinLock(): void {
  try {
    localStorage.removeItem(LOCK_STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
}
