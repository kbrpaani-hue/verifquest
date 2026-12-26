import { Activity, Atom, Bug, Check, Cpu, GraduationCap, Radar, Rocket, Target, type LucideIcon } from 'lucide-react';
import type { AvatarId } from '../types';
import { AVATAR_IDS, AVATAR_LABELS, sanitizeAvatar } from '../lib/profile';

const ICONS: Record<AvatarId, LucideIcon> = {
  chip: Cpu,
  bug: Bug,
  wave: Activity,
  rocket: Rocket,
  target: Target,
  cap: GraduationCap,
  radar: Radar,
  atom: Atom,
};

const ICON_PX = { xs: 12, sm: 14, md: 18, lg: 28, xl: 40 } as const;

export type AvatarSize = keyof typeof ICON_PX;

/** A small tinted disc with the student's chosen badge icon. Decorative — always pair it with a name. */
export function Avatar({ id, size = 'md', className = '' }: { id: string; size?: AvatarSize; className?: string }) {
  const safe = sanitizeAvatar(id);
  const Icon = ICONS[safe];
  return (
    <span className={`vq-avatar vq-avatar-${size}${className ? ` ${className}` : ''}`} data-avatar={safe} aria-hidden="true">
      <Icon size={ICON_PX[size]} strokeWidth={1.9} />
    </span>
  );
}

/** Accessible badge picker used by the welcome screen and the profile editor. */
export function AvatarPicker({
  value,
  onChange,
  labelledBy,
  size = 'md',
}: {
  value: AvatarId;
  onChange: (id: AvatarId) => void;
  labelledBy: string;
  size?: 'md' | 'lg';
}) {
  return (
    <div className="avatar-grid" role="radiogroup" aria-labelledby={labelledBy}>
      {AVATAR_IDS.map((id) => {
        const selected = value === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={AVATAR_LABELS[id]}
            title={AVATAR_LABELS[id]}
            className={`avatar-option${selected ? ' selected' : ''}`}
            onClick={() => onChange(id)}
          >
            <Avatar id={id} size={size === 'lg' ? 'lg' : 'md'} />
            {selected && (
              <span className="avatar-check" aria-hidden="true">
                <Check size={11} strokeWidth={3} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
