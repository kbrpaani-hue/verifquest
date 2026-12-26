import { describe, expect, it } from 'vitest';
import { FLASHCARDS, LESSONS, PHASES, SNIPPETS } from './index';

describe('curriculum content', () => {
  it('has 27 lessons numbered contiguously from 0 with unique ids', () => {
    expect(LESSONS).toHaveLength(27);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(27);
    expect(LESSONS.map((l) => l.order)).toEqual(LESSONS.map((_, i) => i));
  });

  it('has unique quiz ids and at least 5 questions per lesson', () => {
    const ids = new Set<string>();
    let total = 0;
    for (const lesson of LESSONS) {
      expect(lesson.quiz.length).toBeGreaterThanOrEqual(5);
      for (const q of lesson.quiz) {
        expect(ids.has(q.id)).toBe(false);
        ids.add(q.id);
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
        expect(q.explain.length).toBeGreaterThan(10);
        total++;
      }
    }
    expect(total).toBe(156);
  });

  it('has well-formed lesson content', () => {
    for (const lesson of LESSONS) {
      expect(lesson.title.length).toBeGreaterThan(3);
      expect(lesson.subtitle.length).toBeGreaterThan(3);
      expect(lesson.minutes).toBeGreaterThan(0);
      expect(lesson.tags.length).toBeGreaterThan(0);
      expect(lesson.blocks.length).toBeGreaterThanOrEqual(4);
      const calloutVariants = new Set(['tip', 'warn', 'key', 'info', 'success']);
      for (const block of lesson.blocks) {
        if (block.type === 'callout') expect(calloutVariants.has(block.variant)).toBe(true);
        if (block.type === 'table') {
          expect(block.headers.length).toBeGreaterThan(0);
          for (const row of block.rows) expect(row.length).toBe(block.headers.length);
        }
        if (block.type === 'code') expect(block.code.trim().length).toBeGreaterThan(10);
      }
    }
  });

  it('covers every phase with at least one lesson', () => {
    const phaseIds = new Set(PHASES.map((p) => p.id));
    for (const phase of PHASES) {
      const count = LESSONS.filter((l) => l.phaseId === phase.id).length;
      expect(count).toBeGreaterThan(0);
    }
    for (const lesson of LESSONS) expect(phaseIds.has(lesson.phaseId)).toBe(true);
  });

  it('has 80 valid flashcards with unique ids', () => {
    expect(FLASHCARDS).toHaveLength(80);
    expect(new Set(FLASHCARDS.map((c) => c.id)).size).toBe(80);
    const phaseIds = new Set(PHASES.map((p) => p.id));
    for (const card of FLASHCARDS) {
      expect(phaseIds.has(card.phaseId)).toBe(true);
      expect(card.front.length).toBeGreaterThan(3);
      expect(card.back.length).toBeGreaterThan(10);
    }
  });

  it('has 18 snippets with unique ids and real code', () => {
    expect(SNIPPETS).toHaveLength(18);
    expect(new Set(SNIPPETS.map((s) => s.id)).size).toBe(18);
    for (const snippet of SNIPPETS) {
      expect(snippet.title.length).toBeGreaterThan(3);
      expect(snippet.description.length).toBeGreaterThan(10);
      expect(snippet.tags.length).toBeGreaterThan(0);
      expect(snippet.code.trim().length).toBeGreaterThan(20);
    }
  });
});
