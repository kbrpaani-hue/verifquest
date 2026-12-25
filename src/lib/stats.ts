import { FLASHCARDS, LESSONS, PHASES } from '../data';
import type { ProgressState } from '../types';
import { currentStreak, dateKey, longestStreak, minutesOnDate, percent } from './logic';

export interface PhaseStat {
  phaseId: string;
  completed: number;
  total: number;
  percent: number;
}

export interface Stats {
  completedLessons: number;
  totalLessons: number;
  overallPercent: number;
  totalMinutes: number;
  todayMinutes: number;
  streak: number;
  longest: number;
  activeDates: string[];
  quizzesTaken: number;
  quizAccuracy: number;
  flashcardsMastered: number;
  totalFlashcards: number;
  phaseProgress: Record<string, PhaseStat>;
}

export function computeStats(state: ProgressState, todayKey: string = dateKey(new Date())): Stats {
  const completedLessons = LESSONS.filter((l) => state.lessons[l.id]?.completed).length;

  const phaseProgress: Record<string, PhaseStat> = {};
  for (const phase of PHASES) {
    const lessons = LESSONS.filter((l) => l.phaseId === phase.id);
    const completed = lessons.filter((l) => state.lessons[l.id]?.completed).length;
    phaseProgress[phase.id] = {
      phaseId: phase.id,
      completed,
      total: lessons.length,
      percent: percent(completed, lessons.length),
    };
  }

  const active = new Set<string>();
  for (const s of state.sessions) {
    const d = new Date(s.at);
    if (!Number.isNaN(d.getTime())) active.add(dateKey(d));
  }
  for (const lp of Object.values(state.lessons)) {
    if (lp.completedAt) {
      const d = new Date(lp.completedAt);
      if (!Number.isNaN(d.getTime())) active.add(dateKey(d));
    }
  }
  for (const q of state.quizzes) {
    const d = new Date(q.at);
    if (!Number.isNaN(d.getTime())) active.add(dateKey(d));
  }
  const activeDates = [...active].sort();

  const totalQuizScore = state.quizzes.reduce((s, q) => s + q.score, 0);
  const totalQuizQuestions = state.quizzes.reduce((s, q) => s + q.total, 0);

  const flashcardsMastered = FLASHCARDS.filter((c) => (state.flashcards[c.id]?.box ?? 0) >= 2).length;

  return {
    completedLessons,
    totalLessons: LESSONS.length,
    overallPercent: percent(completedLessons, LESSONS.length),
    totalMinutes: state.sessions.reduce((s, x) => s + x.minutes, 0),
    todayMinutes: minutesOnDate(state.sessions, todayKey),
    streak: currentStreak(activeDates, todayKey),
    longest: longestStreak(activeDates),
    activeDates,
    quizzesTaken: state.quizzes.length,
    quizAccuracy: totalQuizQuestions > 0 ? Math.round((totalQuizScore / totalQuizQuestions) * 100) : 0,
    flashcardsMastered,
    totalFlashcards: FLASHCARDS.length,
    phaseProgress,
  };
}
