import type { CSSProperties } from 'react';
import {
  Rocket,
  Cpu,
  Code2,
  Boxes,
  ShieldCheck,
  Layers,
  Plug,
  Briefcase,
  CheckCircle2,
  Circle,
  Flag,
  Clock,
  ListChecks,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react';
import { LESSONS, PHASES, lessonsByPhase } from '../data';
import { PHASE_MAP } from '../data/phases';
import { useProgress } from '../state/ProgressContext';
import { LESSON_MAP } from '../data';
import { phaseTint } from '../lib/phase';

const PHASE_ICON: Record<string, LucideIcon> = {
  rocket: Rocket,
  cpu: Cpu,
  code: Code2,
  boxes: Boxes,
  shield: ShieldCheck,
  layers: Layers,
  plug: Plug,
  briefcase: Briefcase,
};

export function Roadmap() {
  const { state, stats } = useProgress();
  const totalMinutes = LESSONS.reduce((s, l) => s + l.minutes, 0);
  const totalQuestions = LESSONS.reduce((s, l) => s + l.quiz.length, 0);

  return (
    <div className="page roadmap-page">
      <section className="card roadmap-hero">
        <div className="roadmap-hero-main">
          <div className="eyebrow">THE FULL PATH</div>
          <h2 className="roadmap-hero-title">Zero → VLSI Verification Engineer</h2>
          <p className="roadmap-hero-sub">
            Eight phases, {LESSONS.length} lessons and {totalQuestions}+ quiz questions. Each phase ends with a
            milestone you can show an interviewer. Follow it in order — every lesson builds on the previous one.
          </p>
          <div className="roadmap-facts">
            <span className="pill">
              <Layers size={14} /> {PHASES.length} phases
            </span>
            <span className="pill">
              <ListChecks size={14} /> {LESSONS.length} lessons · {totalQuestions} questions
            </span>
            <span className="pill">
              <Clock size={14} /> ~{Math.round(totalMinutes / 60)}h core reading
            </span>
          </div>
        </div>
        <div className="roadmap-hero-progress">
          <div className="roadmap-hero-pct">{stats.overallPercent}%</div>
          <div className="roadmap-hero-pct-label">
            {stats.completedLessons} of {stats.totalLessons} lessons completed
          </div>
          <div className="progress">
            <div className="progress-bar" style={{ width: `${stats.overallPercent}%` }} />
          </div>
          <a className="btn btn-primary btn-sm" href="#/lessons">
            Browse all lessons <ArrowRight size={14} />
          </a>
        </div>
      </section>

      <ol className="timeline">
        {PHASES.map((phase) => {
          const lessons = lessonsByPhase(phase.id);
          const ps = stats.phaseProgress[phase.id];
          const Icon = PHASE_ICON[phase.icon] ?? Layers;
          const style = { '--phase': phase.color } as CSSProperties;
          return (
            <li key={phase.id} className="timeline-item" style={style}>
              <div className="timeline-rail">
                <div className="timeline-node">
                  <Icon size={20} />
                </div>
              </div>
              <article className="card phase-card">
                <div className="phase-card-head">
                  <div className="phase-card-title-wrap">
                    <div className="phase-card-kicker">
                      Phase {phase.order + 1} · {phase.weeks}
                    </div>
                    <h3 className="phase-card-title">{phase.title}</h3>
                  </div>
                  <div className="phase-card-status">
                    <span className="badge phase-tint" style={phaseTint(phase)}>
                      {ps?.completed ?? 0}/{ps?.total ?? 0} lessons
                    </span>
                    {(ps?.percent ?? 0) === 100 && (
                      <span className="badge badge-success">
                        <CheckCircle2 size={13} /> Complete
                      </span>
                    )}
                  </div>
                </div>

                <p className="phase-card-summary">{phase.summary}</p>

                <div className="chip-row">
                  {phase.topics.map((t) => (
                    <span key={t} className="tag">
                      {t}
                    </span>
                  ))}
                </div>

                <div className="phase-lessons">
                  {lessons.map((lesson) => {
                    const done = Boolean(state.lessons[lesson.id]?.completed);
                    return (
                      <a
                        key={lesson.id}
                        href={`#/lessons/${lesson.id}`}
                        className={`phase-lesson${done ? ' done' : ''}`}
                      >
                        {done ? (
                          <CheckCircle2 size={18} className="pl-status done" />
                        ) : (
                          <Circle size={18} className="pl-status" />
                        )}
                        <span className="pl-num">{String(lesson.order + 1).padStart(2, '0')}</span>
                        <span className="pl-title">{lesson.title}</span>
                        <span className="pl-meta">
                          <Clock size={13} /> {lesson.minutes}m
                        </span>
                        <ArrowRight size={15} className="pl-arrow" />
                      </a>
                    );
                  })}
                </div>

                <div className="phase-milestone">
                  <Flag size={16} style={{ color: phase.color }} />
                  <span>
                    <strong>Milestone:</strong> {phase.milestone}
                  </span>
                </div>

                <div className="progress">
                  <div
                    className="progress-bar"
                    style={{ width: `${ps?.percent ?? 0}%`, background: phase.color }}
                  />
                </div>
              </article>
            </li>
          );
        })}
      </ol>

      <section className="card roadmap-footnote">
        <h3 className="card-title">
          <Flag size={18} /> How to use this roadmap
        </h3>
        <ul className="block-list">
          <li>
            <strong>One phase at a time.</strong> Finish the lessons, then build the phase project — the milestone is
            what goes on your resume and GitHub.
          </li>
          <li>
            <strong>Practice &gt; reading.</strong> Aim for 40% reading, 60% coding, solving and simulating.
          </li>
          <li>
            <strong>Log your time.</strong> Use the Focus Timer so your streak and study stats stay accurate.
          </li>
          <li>
            <strong>Two deep projects</strong> (self-checking SV FIFO + UVM AXI-Lite) beat ten shallow ones.
          </li>
        </ul>
      </section>
    </div>
  );
}

// Re-export for convenience in other modules that only import the page.
export { LESSON_MAP, PHASE_MAP };
