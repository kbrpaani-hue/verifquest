import type { Stats } from './stats';

export type AchievementIcon =
  | 'footprints'
  | 'zap'
  | 'flame'
  | 'cpu'
  | 'code'
  | 'boxes'
  | 'layers'
  | 'plug'
  | 'clock'
  | 'award';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: AchievementIcon;
  unlocked: (s: Stats) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first-steps',
    title: 'First Steps',
    description: 'Complete your first lesson',
    icon: 'footprints',
    unlocked: (s) => s.completedLessons >= 1,
  },
  {
    id: 'quiz-rookie',
    title: 'Quiz Rookie',
    description: 'Finish any quiz',
    icon: 'zap',
    unlocked: (s) => s.quizzesTaken >= 1,
  },
  {
    id: 'on-fire',
    title: 'On Fire',
    description: 'Study 3 days in a row',
    icon: 'flame',
    unlocked: (s) => s.streak >= 3,
  },
  {
    id: 'logic-master',
    title: 'Logic Master',
    description: 'Complete all Digital Electronics lessons',
    icon: 'cpu',
    unlocked: (s) => (s.phaseProgress.p1?.percent ?? 0) === 100,
  },
  {
    id: 'rtl-coder',
    title: 'RTL Coder',
    description: 'Complete all Verilog HDL lessons',
    icon: 'code',
    unlocked: (s) => (s.phaseProgress.p2?.percent ?? 0) === 100,
  },
  {
    id: 'sv-ninja',
    title: 'SV Ninja',
    description: 'Complete all SystemVerilog lessons',
    icon: 'boxes',
    unlocked: (s) => (s.phaseProgress.p3?.percent ?? 0) === 100,
  },
  {
    id: 'uvm-explorer',
    title: 'UVM Explorer',
    description: 'Complete the UVM phase',
    icon: 'layers',
    unlocked: (s) => (s.phaseProgress.p5?.percent ?? 0) === 100,
  },
  {
    id: 'protocol-pro',
    title: 'Protocol Pro',
    description: 'Complete Protocols & Assertions',
    icon: 'plug',
    unlocked: (s) => (s.phaseProgress.p6?.percent ?? 0) === 100,
  },
  {
    id: 'getting-serious',
    title: 'Getting Serious',
    description: 'Log 2 hours of focused study',
    icon: 'clock',
    unlocked: (s) => s.totalMinutes >= 120,
  },
  {
    id: 'ten-hour-club',
    title: 'Ten-Hour Club',
    description: 'Log 10 hours of focused study',
    icon: 'clock',
    unlocked: (s) => s.totalMinutes >= 600,
  },
  {
    id: 'sharpshooter',
    title: 'Sharpshooter',
    description: '90%+ quiz accuracy over 3+ quizzes',
    icon: 'award',
    unlocked: (s) => s.quizzesTaken >= 3 && s.quizAccuracy >= 90,
  },
  {
    id: 'card-shark',
    title: 'Card Shark',
    description: 'Master 20 flashcards',
    icon: 'award',
    unlocked: (s) => s.flashcardsMastered >= 20,
  },
];

export function unlockedAchievements(stats: Stats): Achievement[] {
  return ACHIEVEMENTS.filter((a) => a.unlocked(stats));
}
