import { useMemo, useState } from 'react';
import { Clock, ListChecks, CheckCircle2, ArrowRight, BookOpen } from 'lucide-react';
import { LESSONS, PHASES, lessonsByPhase, nextLessonId } from '../data';
import { PHASE_MAP } from '../data/phases';
import { useProgress } from '../state/ProgressContext';
import { phaseTint } from '../lib/phase';

type Filter = 'all' | string;

export function Lessons() {
  const { state, stats } = useProgress();
  const [filter, setFilter] = useState<Filter>('all');
  const nextId = nextLessonId(state.lessons);

  const visiblePhases = useMemo(
    () => (filter === 'all' ? PHASES : PHASES.filter((p) => p.id === filter)),
    [filter],
  );

  const totalMinutes = LESSONS.reduce((s, l) => s + l.minutes, 0);
  const totalQuestions = LESSONS.reduce((s, l) => s + l.quiz.length, 0);
  const visibleIds = useMemo(
    () => new Set(visiblePhases.flatMap((p) => lessonsByPhase(p.id).map((l) => l.id))),
    [visiblePhases],
  );
  const visibleDone = [...visibleIds].filter((id) => state.lessons[id]?.completed).length;
  const visibleTotal = visibleIds.size;

  return (
    <div className="page lessons-page">
      <section className="card lessons-summary">
        <div className="lessons-summary-main">
          <div className="lessons-summary-icon">
            <BookOpen size={22} />
          </div>
          <div>
            <h2 className="lessons-summary-title">The curriculum</h2>
            <p className="card-sub">
              {LESSONS.length} lessons · {totalQuestions} quiz questions · ~{Math.round(totalMinutes / 60)}h core
              reading. Complete the lesson, take the quiz, and mark it done.
            </p>
          </div>
        </div>
        <div className="lessons-summary-progress">
          <div className="lessons-summary-row">
            <span>
              {visibleDone} of {visibleTotal} completed
            </span>
            <strong>{visibleTotal ? Math.round((visibleDone / visibleTotal) * 100) : 0}%</strong>
          </div>
          <div className="progress">
            <div
              className="progress-bar"
              style={{ width: `${visibleTotal ? (visibleDone / visibleTotal) * 100 : 0}%` }}
            />
          </div>
        </div>
      </section>

      <div className="chip-row filter-row" role="group" aria-label="Filter lessons by phase">
        <button
          type="button"
          className={`chip${filter === 'all' ? ' chip-active' : ''}`}
          onClick={() => setFilter('all')}
          aria-pressed={filter === 'all'}
        >
          All phases <span className="chip-count">{stats.completedLessons}/{stats.totalLessons}</span>
        </button>
        {PHASES.map((p) => {
          const ps = stats.phaseProgress[p.id];
          return (
            <button
              key={p.id}
              type="button"
              className={`chip${filter === p.id ? ' chip-active' : ''}`}
              onClick={() => setFilter(p.id)}
              aria-pressed={filter === p.id}
            >
              <span className="chip-dot" style={{ background: p.color }} />
              {p.short} <span className="chip-count">{ps?.completed ?? 0}/{ps?.total ?? 0}</span>
            </button>
          );
        })}
      </div>

      {visiblePhases.map((phase) => {
        const lessons = lessonsByPhase(phase.id);
        if (lessons.length === 0) return null;
        return (
          <section key={phase.id} className="lesson-group">
            <div className="lesson-group-head">
              <span className="lesson-group-bar" style={{ background: phase.color }} />
              <div>
                <h3 className="lesson-group-title">{phase.title}</h3>
                <div className="lesson-group-sub">
                  Phase {phase.order + 1} · {phase.weeks}
                </div>
              </div>
            </div>
            <div className="lesson-grid">
              {lessons.map((lesson) => {
                const lp = state.lessons[lesson.id];
                const done = Boolean(lp?.completed);
                const hasQuizScore = lp?.lastScore !== undefined && lp?.lastTotal !== undefined;
                const isNext = lesson.id === nextId;
                return (
                  <a
                    key={lesson.id}
                    href={`#/lessons/${lesson.id}`}
                    className={`lesson-card${done ? ' completed' : ''}${isNext ? ' is-next' : ''}`}
                  >
                    <div className="lesson-card-top">
                      <span className="lesson-num">{String(lesson.order + 1).padStart(2, '0')}</span>
                      <span className="tag phase-tint" style={phaseTint(phase)}>
                        {phase.short}
                      </span>
                      <span className="lesson-card-status">
                        {done ? (
                          <span className="badge badge-success">
                            <CheckCircle2 size={13} /> Completed
                          </span>
                        ) : isNext ? (
                          <span className="badge badge-primary">Up next</span>
                        ) : (
                          <span className="badge">Not started</span>
                        )}
                      </span>
                    </div>
                    <h4 className="lesson-card-title">{lesson.title}</h4>
                    <p className="lesson-card-sub">{lesson.subtitle}</p>
                    <div className="chip-row lesson-card-tags">
                      {lesson.tags.map((t) => (
                        <span key={t} className="tag">
                          {t}
                        </span>
                      ))}
                    </div>
                    <div className="lesson-card-foot">
                      <span>
                        <Clock size={14} /> {lesson.minutes} min
                      </span>
                      <span>
                        <ListChecks size={14} /> {lesson.quiz.length} questions
                      </span>
                      {hasQuizScore && (
                        <span className="lesson-score">
                          Best quiz: {lp?.lastScore}/{lp?.lastTotal}
                        </span>
                      )}
                      <span className="lesson-open">
                        Open <ArrowRight size={14} />
                      </span>
                    </div>
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}

      {filter !== 'all' && !PHASE_MAP[filter] && (
        <div className="card empty-state">No lessons match this filter.</div>
      )}
    </div>
  );
}
