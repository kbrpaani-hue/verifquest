import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Clock,
  ListChecks,
  List,
  NotebookPen,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
} from 'lucide-react';
import { LESSONS, LESSON_MAP } from '../data';
import { PHASE_MAP } from '../data/phases';
import { useProgress } from '../state/ProgressContext';
import { Blocks } from '../components/Blocks';
import { QuizRunner } from '../components/QuizRunner';
import { phaseTint } from '../lib/phase';

function NotesCard({ lessonId }: { lessonId: string }) {
  const { state, saveNotes } = useProgress();
  const stored = state.lessons[lessonId]?.notes ?? '';
  const [text, setText] = useState(stored);
  const [dirty, setDirty] = useState(false);
  const textRef = useRef(text);
  const dirtyRef = useRef(dirty);
  const lessonRef = useRef(lessonId);
  textRef.current = text;
  dirtyRef.current = dirty;
  lessonRef.current = lessonId;

  // Reset the editor when switching to another lesson.
  useEffect(() => {
    setText(state.lessons[lessonId]?.notes ?? '');
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  // Debounced auto-save.
  useEffect(() => {
    if (!dirty) return;
    const t = window.setTimeout(() => {
      saveNotes(lessonId, text);
      setDirty(false);
    }, 600);
    return () => window.clearTimeout(t);
  }, [text, dirty, lessonId, saveNotes]);

  // Flush pending notes on unmount.
  useEffect(() => {
    return () => {
      if (dirtyRef.current) saveNotes(lessonRef.current, textRef.current);
    };
  }, [saveNotes]);

  return (
    <div className="card aside-card">
      <div className="aside-head">
        <h3 className="aside-title">
          <NotebookPen size={15} /> Your notes
        </h3>
        <span className={`notes-status${dirty ? ' saving' : ''}`}>{dirty ? 'Saving…' : 'Saved'}</span>
      </div>
      <textarea
        className="notes-area"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setDirty(true);
        }}
        onBlur={() => {
          if (dirty) {
            saveNotes(lessonId, text);
            setDirty(false);
          }
        }}
        placeholder="Write what you learned in your own words — it is the fastest way to find gaps…"
        rows={6}
        aria-label="Lesson notes"
      />
    </div>
  );
}

export function LessonDetail({ lessonId }: { lessonId: string }) {
  const { state, stats, toggleLessonComplete } = useProgress();
  const lesson = LESSON_MAP[lessonId];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [lessonId]);

  const headings = useMemo(() => {
    if (!lesson) return [];
    const out: Array<{ id: string; text: string }> = [];
    lesson.blocks.forEach((b, i) => {
      if (b.type === 'h') out.push({ id: `sec-${i}`, text: b.text });
    });
    return out;
  }, [lesson]);

  if (!lesson) {
    return (
      <div className="page">
        <div className="card empty-state">
          <h3>Lesson not found</h3>
          <p className="muted">The lesson “{lessonId}” does not exist.</p>
          <a className="btn btn-primary" href="#/lessons">
            Back to lessons
          </a>
        </div>
      </div>
    );
  }

  const phase = PHASE_MAP[lesson.phaseId];
  const idx = LESSONS.findIndex((l) => l.id === lesson.id);
  const prev = idx > 0 ? LESSONS[idx - 1] : undefined;
  const next = idx < LESSONS.length - 1 ? LESSONS[idx + 1] : undefined;
  const lp = state.lessons[lesson.id];
  const done = Boolean(lp?.completed);
  const completedOn = lp?.completedAt
    ? new Date(lp.completedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="page lesson-page">
      <a href="#/lessons" className="back-link">
        <ArrowLeft size={15} /> All lessons
      </a>

      <div className="lesson-layout">
        <article className="lesson-main">
          <header className="lesson-header">
            <div className="lesson-header-chips">
              <span className="phase-chip phase-tint" style={phaseTint(phase)}>
                {phase.short}
              </span>
              <span className="muted small">
                Phase {phase.order + 1} · {phase.title}
              </span>
            </div>
            <h2 className="lesson-title">{lesson.title}</h2>
            <p className="lesson-subtitle">{lesson.subtitle}</p>
            <div className="lesson-meta">
              <span>
                <Clock size={15} /> {lesson.minutes} min
              </span>
              <span>
                <ListChecks size={15} /> {lesson.quiz.length} quiz questions
              </span>
              <span>
                Lesson {lesson.order + 1} of {LESSONS.length}
              </span>
              {done ? (
                <span className="badge badge-success">
                  <CheckCircle2 size={13} /> Completed
                </span>
              ) : (
                <span className="badge">Not completed</span>
              )}
            </div>
          </header>

          <Blocks blocks={lesson.blocks} />

          <section className="lesson-quiz-section" aria-label="Lesson quiz">
            <div className="section-head">
              <h2>Check your understanding</h2>
              <p>
                Answer all {lesson.quiz.length} questions. Every answer reveals an explanation right away, and your
                score is saved automatically.
              </p>
            </div>
            <QuizRunner
              key={lesson.id}
              quizId={`lesson:${lesson.id}`}
              lessonId={lesson.id}
              title={`${lesson.title} — Quiz`}
              mode="lesson"
              questions={lesson.quiz}
            />
          </section>

          <nav className="lesson-pager" aria-label="Lesson navigation">
            {prev ? (
              <a className="pager-card prev" href={`#/lessons/${prev.id}`}>
                <span className="pager-dir">
                  <ChevronLeft size={16} /> Previous
                </span>
                <strong>{prev.title}</strong>
              </a>
            ) : (
              <span />
            )}
            {next ? (
              <a className="pager-card next" href={`#/lessons/${next.id}`}>
                <span className="pager-dir">
                  Next <ChevronRight size={16} />
                </span>
                <strong>{next.title}</strong>
              </a>
            ) : (
              <a className="pager-card next" href="#/practice">
                <span className="pager-dir">
                  Keep going <ChevronRight size={16} />
                </span>
                <strong>Practice quizzes &amp; flashcards</strong>
              </a>
            )}
          </nav>
        </article>

        <aside className="lesson-aside" aria-label="Lesson progress and notes">
          <div className="card aside-card">
            <h3 className="aside-title">Lesson progress</h3>
            <button
              type="button"
              className={`btn btn-block ${done ? 'btn-success-soft' : 'btn-primary'}`}
              onClick={() => toggleLessonComplete(lesson.id, !done)}
            >
              {done ? (
                <>
                  <CheckCircle2 size={17} /> Completed — click to undo
                </>
              ) : (
                <>
                  <Circle size={17} /> Mark lesson complete
                </>
              )}
            </button>
            {done && completedOn && <div className="aside-meta">Completed on {completedOn}</div>}
            {lp?.lastScore !== undefined && lp?.lastTotal !== undefined && (
              <div className="aside-score">
                Last quiz score: <strong>{lp.lastScore}/{lp.lastTotal}</strong>
              </div>
            )}
            <div className="aside-note">Tip: take the quiz first, then mark the lesson complete.</div>
          </div>

          <NotesCard lessonId={lesson.id} />

          {headings.length > 0 && (
            <div className="card aside-card">
              <h3 className="aside-title">
                <List size={15} /> On this page
              </h3>
              <ul className="toc">
                {headings.map((h) => (
                  <li key={h.id}>
                    <button type="button" onClick={() => scrollTo(h.id)}>
                      {h.text}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {next && (
            <a className="card aside-next" href={`#/lessons/${next.id}`}>
              <span className="aside-next-label">Up next</span>
              <strong>{next.title}</strong>
              <span className="aside-next-link">
                Continue <ArrowRight size={14} />
              </span>
            </a>
          )}

          <div className="aside-stat muted small">
            Overall: {stats.completedLessons}/{stats.totalLessons} lessons complete
          </div>
        </aside>
      </div>
    </div>
  );
}
