import type { AvatarId } from '../types';

export const AVATAR_IDS: AvatarId[] = ['chip', 'bug', 'wave', 'rocket', 'target', 'cap', 'radar', 'atom'];

export const AVATAR_LABELS: Record<AvatarId, string> = {
  chip: 'Silicon chip',
  bug: 'Bug hunter',
  wave: 'Waveform',
  rocket: 'Rocket',
  target: 'Target',
  cap: 'Scholar',
  radar: 'Radar',
  atom: 'Atom',
};

export const DEFAULT_AVATAR: AvatarId = 'chip';
export const MAX_NAME_LENGTH = 40;

/** Collapse whitespace, drop control characters and cap the length. Returns '' for non-strings. */
export function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let out = '';
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    out += code < 32 || code === 127 ? ' ' : ch;
  }
  return out
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH);
}

export function sanitizeAvatar(raw: unknown): AvatarId {
  return typeof raw === 'string' && (AVATAR_IDS as string[]).includes(raw) ? (raw as AvatarId) : DEFAULT_AVATAR;
}
