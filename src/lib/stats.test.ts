import { describe, expect, it } from 'vitest';
import { FLASHCARDS, LESSONS } from '../data';
import type { ProgressState } from '../types';
import { computeStats } from './stats';

function emptyState(): ProgressState {
  return {
    version: 1,
    startDate: '2027-01-01',
    dailyGoalMinutes: 150,
    theme: 'dark',
    profile: { name: 'Engineer', avatar: 'chip', onboarded: true },
    lessons: {},
    quizzes: [],
    flashcards: {},
    sessions: [],
    tasks: {},
    updatedAt: '2026-12-20T00:00:00.000Z',
  };
}

describe('computeStats', () => {
  it('starts at zero with no progress', () => {
    const s = computeStats(emptyState(), '2027-01-01');
    expect(s.completedLessons).toBe(0);
    expect(s.totalLessons).toBe(LESSONS.length);
    expect(s.overallPercent).toBe(0);
    expect(s.streak).toBe(0);
    expect(s.quizzesTaken).toBe(0);
    expect(s.totalFlashcards).toBe(FLASHCARDS.length);
  });

  it('computes lesson, phase and coverage progress', () => {
    const state = emptyState();
    state.lessons['numbers-gates-boolean'] = {
      completed: true,
      completedAt: '2027-01-01T10:00:00',
    };
    state.lessons['k-maps-combinational'] = {
      completed: true,
      completedAt: '2027-01-02T10:00:00',
    };
    const s = computeStats(state, '2027-01-02');
    expect(s.completedLessons).toBe(2);
    expect(s.phaseProgress.p1.completed).toBe(2);
    expect(s.phaseProgress.p1.total).toBe(5);
    expect(s.phaseProgress.p1.percent).toBe(40);
    expect(s.streak).toBe(2);
  });

  it('aggregates quiz accuracy over all attempts', () => {
    const state = emptyState();
    state.quizzes.push(
      { id: 'a', quizId: 'lesson:x', lessonId: 'x', title: 'X', score: 4, total: 5, at: '2027-01-01T10:00:00', mode: 'lesson' },
      { id: 'b', quizId: 'phase:p1', title: 'P1', score: 8, total: 10, at: '2027-01-02T10:00:00', mode: 'practice' },
    );
    const s = computeStats(state, '2027-01-02');
    expect(s.quizzesTaken).toBe(2);
    expect(s.quizAccuracy).toBe(80);
  });

  it('counts today minutes and active days from sessions, lessons and quizzes', () => {
    const state = emptyState();
    state.sessions.push(
      { id: 's1', at: '2027-01-03T09:00:00', minutes: 50, label: 'Focus' },
      { id: 's2', at: '2027-01-03T18:00:00', minutes: 25, label: 'Focus' },
    );
    state.lessons['lab-first-simulation'] = { completed: true, completedAt: '2027-01-01T12:00:00' };
    state.quizzes.push({
      id: 'q', quizId: 'lesson:lab-first-simulation', lessonId: 'lab-first-simulation',
      title: 'Lab', score: 5, total: 5, at: '2027-01-02T12:00:00', mode: 'lesson',
    });
    const s = computeStats(state, '2027-01-03');
    expect(s.todayMinutes).toBe(75);
    expect(s.totalMinutes).toBe(75);
    expect(s.activeDates).toEqual(['2027-01-01', '2027-01-02', '2027-01-03']);
    expect(s.streak).toBe(3);
  });

  it('counts mastered flashcards (box >= 2)', () => {
    const state = emptyState();
    const [c1, c2, c3] = FLASHCARDS;
    state.flashcards[c1.id] = { box: 3, lastSeen: '2027-01-01T10:00:00' };
    state.flashcards[c2.id] = { box: 2, lastSeen: '2027-01-01T10:00:00' };
    state.flashcards[c3.id] = { box: 1, lastSeen: '2027-01-01T10:00:00' };
    const s = computeStats(state, '2027-01-01');
    expect(s.flashcardsMastered).toBe(2);
  });

  it('all lessons have valid phase ids, unique ids and quiz answers in range', () => {
    const ids = new Set<string>();
    for (const lesson of LESSONS) {
      expect(ids.has(lesson.id)).toBe(false);
      ids.add(lesson.id);
      expect(['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']).toContain(lesson.phaseId);
      expect(lesson.quiz.length).toBeGreaterThanOrEqual(5);
      for (const q of lesson.quiz) {
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
      }
    }
  });
});
