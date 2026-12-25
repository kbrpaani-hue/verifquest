// Pure, testable helpers shared across the app.

export type GateId = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR' | 'XNOR';
export type BaseId = 'bin' | 'oct' | 'dec' | 'hex';

export const GATES: GateId[] = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'];
export const BASES: BaseId[] = ['bin', 'oct', 'dec', 'hex'];

/** Evaluate a 2-input logic gate (NOT uses only `a`). Returns 0 or 1. */
export function evaluateGate(gate: GateId, a: number, b: number): number {
  const x = a ? 1 : 0;
  const y = b ? 1 : 0;
  switch (gate) {
    case 'AND':
      return x & y;
    case 'OR':
      return x | y;
    case 'NOT':
      return x ? 0 : 1;
    case 'NAND':
      return (x & y) ? 0 : 1;
    case 'NOR':
      return (x | y) ? 0 : 1;
    case 'XOR':
      return x ^ y;
    case 'XNOR':
      return x ^ y ? 0 : 1;
  }
}

export const GATE_EXPR: Record<GateId, string> = {
  AND: 'Y = A · B',
  OR: 'Y = A + B',
  NOT: "Y = A'",
  NAND: "Y = (A · B)'",
  NOR: "Y = (A + B)'",
  XOR: 'Y = A ⊕ B',
  XNOR: "Y = (A ⊕ B)'",
};

const BASE_RADIX: Record<BaseId, number> = { bin: 2, oct: 8, dec: 10, hex: 16 };
const BASE_PATTERN: Record<BaseId, RegExp> = {
  bin: /^[01]+$/,
  oct: /^[0-7]+$/,
  dec: /^\d+$/,
  hex: /^[0-9a-f]+$/i,
};

/**
 * Convert a numeric string from one base into all four bases.
 * Returns null when the input is empty or has digits invalid for `from`.
 */
export function convertBase(input: string, from: BaseId): Record<BaseId, string> | null {
  const trimmed = input.trim();
  const prefix: Record<BaseId, RegExp> = { bin: /^0b/i, oct: /^0o/i, hex: /^0x/i, dec: /^$/ };
  const raw = trimmed.replace(prefix[from], '');
  if (!raw) return null;
  const pattern = BASE_PATTERN[from];
  if (!pattern.test(raw)) return null;
  let n: bigint;
  try {
    if (from === 'bin') n = BigInt('0b' + raw);
    else if (from === 'oct') n = BigInt('0o' + raw);
    else if (from === 'hex') n = BigInt('0x' + raw);
    else n = BigInt(raw);
  } catch {
    return null;
  }

  return {
    bin: n.toString(2),
    oct: n.toString(8),
    dec: n.toString(10),
    hex: n.toString(16).toUpperCase(),
  };
}

/** Length of a zero-padded binary string for display (next multiple of 4, min 8). */
export function padBinary(bin: string, min = 8): string {
  const width = Math.max(min, Math.ceil(bin.length / 4) * 4);
  return bin.padStart(width, '0');
}

/** Group a binary string in chunks of 4 with spaces (binary → hex reading aid). */
export function groupBits(bin: string, size = 4): string {
  const padded = bin.padStart(Math.ceil(bin.length / size) * size, '0');
  return padded.replace(new RegExp(`(.{${size}})`, 'g'), '$1 ').trim();
}

export const RADIX = BASE_RADIX;

// ---------- Dates & streaks ----------

/** Local-time date key in YYYY-MM-DD form (never UTC-shifts across midnight). */
export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Parse YYYY-MM-DD into a local-midnight Date. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDaysKey(key: string, delta: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + delta);
  return dateKey(d);
}

/** Whole days from a → b (can be negative). */
export function daysBetween(aKey: string, bKey: string): number {
  const MS = 24 * 60 * 60 * 1000;
  const a = parseDateKey(aKey).getTime();
  const b = parseDateKey(bKey).getTime();
  return Math.round((b - a) / MS);
}

/** 1-based day number of the study program (0 when before the start date). */
export function programDay(startDate: string, todayKey: string): number {
  const diff = daysBetween(startDate, todayKey);
  return diff < 0 ? 0 : diff + 1;
}

/** Days remaining until the start date (0 once started). */
export function daysUntilStart(startDate: string, todayKey: string): number {
  return Math.max(0, daysBetween(todayKey, startDate));
}

/**
 * Current streak of consecutive active days.
 * Today counts if active; otherwise a streak ending yesterday is still alive.
 */
export function currentStreak(activeDates: Iterable<string>, todayKey = dateKey(new Date())): number {
  const set = new Set(activeDates);
  let cursor = set.has(todayKey) ? todayKey : addDaysKey(todayKey, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDaysKey(cursor, -1);
  }
  return streak;
}

/** Longest run of consecutive active days ever recorded. */
export function longestStreak(activeDates: Iterable<string>): number {
  const sorted = [...new Set(activeDates)].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    if (prev !== null && daysBetween(prev, d) === 1) run += 1;
    else run = 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

// ---------- Study time ----------

export function formatMinutes(total: number): string {
  const mins = Math.max(0, Math.round(total));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function minutesOnDate(sessions: Array<{ at: string; minutes: number }>, key: string): number {
  return sessions.reduce((sum, s) => {
    const d = new Date(s.at);
    return Number.isNaN(d.getTime()) ? sum : dateKey(d) === key ? sum + s.minutes : sum;
  }, 0);
}

// ---------- Misc ----------

export function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function percent(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 100);
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
