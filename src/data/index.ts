import type { Lesson, LessonProgress, Phase } from '../types';
import { PHASES, PHASE_MAP } from './phases';
import { LESSONS_PHASE_0_1 } from './lessons/phase01';
import { LESSONS_PHASE_2_3 } from './lessons/phase23';
import { LESSONS_PHASE_4_7 } from './lessons/phase47';
import { LESSONS_DEEPDIVE_FOUNDATION } from './lessons/deepdive-foundation';
import { LESSONS_DEEPDIVE_UVM } from './lessons/deepdive-uvm';
import { LESSONS_DEEPDIVE_PROTOCOLS } from './lessons/deepdive-protocols';
import { LESSONS_DEEPDIVE_CAREER } from './lessons/deepdive-career';

export { PHASES, PHASE_MAP };
export { FLASHCARDS } from './flashcards';
export { SNIPPETS } from './snippets';
export { WEEK_ONE_PLAN } from './weekPlan';

export const LESSONS: Lesson[] = [
  ...LESSONS_PHASE_0_1,
  ...LESSONS_PHASE_2_3,
  ...LESSONS_PHASE_4_7,
  ...LESSONS_DEEPDIVE_FOUNDATION,
  ...LESSONS_DEEPDIVE_UVM,
  ...LESSONS_DEEPDIVE_PROTOCOLS,
  ...LESSONS_DEEPDIVE_CAREER,
].sort((a, b) => a.order - b.order);

export const LESSON_MAP: Record<string, Lesson> = Object.fromEntries(
  LESSONS.map((l) => [l.id, l]),
);

export function lessonsByPhase(phaseId: string): Lesson[] {
  return LESSONS.filter((l) => l.phaseId === phaseId);
}

export function phaseForLesson(lesson: Lesson): Phase {
  return PHASE_MAP[lesson.phaseId];
}

export function nextLessonId(progress: Record<string, LessonProgress>): string | null {
  const next = LESSONS.find((l) => !progress[l.id]?.completed);
  return next ? next.id : null;
}

export function allQuestionsForPhase(phaseId: string) {
  return lessonsByPhase(phaseId).flatMap((l) => l.quiz.map((q) => ({ ...q, lessonId: l.id })));
}

export function allQuestions() {
  return LESSONS.flatMap((l) => l.quiz.map((q) => ({ ...q, lessonId: l.id, phaseId: l.phaseId })));
}
