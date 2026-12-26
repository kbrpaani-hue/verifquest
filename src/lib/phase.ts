import type { CSSProperties } from 'react';
import type { Phase } from '../types';

/**
 * Inline CSS custom properties for phase-tinted chips/tags.
 * `.phase-tint` in base.css uses the bright `--phase` colour in the dark theme and the
 * darker `--phase-ink` shade in the light theme, so both stay above WCAG AA contrast.
 */
export function phaseTint(phase: Pick<Phase, 'color' | 'colorInk'>): CSSProperties {
  return { '--phase': phase.color, '--phase-ink': phase.colorInk } as CSSProperties;
}
