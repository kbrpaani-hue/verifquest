import {
  BookOpen,
  Clock,
  Flame,
  Target,
  ArrowRight,
  CheckCircle2,
  Circle,
  CalendarDays,
  Timer,
  Layers,
  Footprints,
  Zap,
  Cpu,
  Code2,
  Boxes,
  Plug,
  Award,
  Lock,
  ListChecks,
  Sparkles,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useProgress } from '../state/ProgressContext';
import { phaseTint } from '../lib/phase';
import {
  LESSON_MAP,
  PHASES,
  PHASE_MAP,
  WEEK_ONE_PLAN,
  nextLessonId,
} from '../data';
import {
  dateKey,
  daysUntilStart,
  formatMinutes,
  parseDateKey,
  programDay,
} from '../lib/logic';
import { ACHIEVEMENTS, type AchievementIcon } from '../lib/achievements';
import { ProgressRing } from '../components/ProgressRing';
import { HeroCircuit } from '../components/CircuitArt';

export function StatTrend() {
  return (
    <span className="stat-trend" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
        <i key={n} />
      ))}
    </span>
  );
}

const ACH_ICON: Record<AchievementIcon, LucideIcon> = {
  footprints: Footprints,
  zap: Zap,
  flame: Flame,
  cpu: Cpu,
  code: Code2,
  boxes: Boxes,
  layers: Layers,
  plug: Plug,
  clock: Clock,
  award: Award,
};

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function Dashboard() {
  const { state, stats, toggleTask } = useProgress();
  const now = new Date();
  const todayKey = dateKey(now);
  const dayNum = programDay(state.startDate, todayKey);
  const daysToStart = daysUntilStart(state.startDate, todayKey);
  const startLabel = parseDateKey(state.startDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const nextId = nextLessonId(state.lessons);
  const nextLesson = nextId ? LESSON_MAP[nextId] : undefined;
  const nextPhase = nextLesson ? PHASE_MAP[nextLesson.phaseId] : undefined;

  const currentPhase =
    PHASES.find((p) => (stats.phaseProgress[p.id]?.percent ?? 0) < 100) ?? PHASES[PHASES.length - 1];

  const todayPlan = dayNum >= 1 && dayNum <= WEEK_ONE_PLAN.length ? WEEK_ONE_PLAN[dayNum - 1] : null;
  const previewPlan = dayNum === 0 ? WEEK_ONE_PLAN[0] : null;
  const goalPct = Math.min(100, Math.round((stats.todayMinutes / state.dailyGoalMinutes) * 100));
  const unlocked = ACHIEVEMENTS.filter((a) => a.unlocked(stats)).length;

  return (
    <div className="page dashboard">
      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="hero">
        <HeroCircuit />
        <div className="hero-main">
          <div className="hero-eyebrow">
            <Sparkles size={14} />
            {greeting(now.getHours())} · {now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
          </div>
          {dayNum === 0 ? (
            <>
              <h2 className="hero-title">
                Your journey starts in {daysToStart} day{daysToStart === 1 ? '' : 's'}
              </h2>
              <p className="hero-sub">
                Kickoff is <strong>{startLabel}</strong>. Nothing is locked — preview Day 1, explore the roadmap, or
                get a head start on the first lesson right now.
              </p>
            </>
          ) : stats.completedLessons === stats.totalLessons ? (
            <>
              <h2 className="hero-title">Curriculum complete — you did it! 🎉</h2>
              <p className="hero-sub">
                All {stats.totalLessons} lessons are done. Now sharpen your interview answers, polish your UVM
                projects, and start applying.
              </p>
            </>
          ) : todayPlan ? (
            <>
              <h2 className="hero-title">
                Day {dayNum}: {todayPlan.title}
              </h2>
              <p className="hero-sub">
                Your 2–3 hour block is ready below. Read, build, then check yourself — consistency beats intensity.
              </p>
            </>
          ) : (
            <>
              <h2 className="hero-title">Day {dayNum} of your journey</h2>
              <p className="hero-sub">
                One lesson at a time. Keep the streak alive and let coverage close on your skills.
              </p>
            </>
          )}
          <div className="hero-actions">
            <a
              className="btn btn-hero"
              href={nextLesson ? `#/lessons/${nextLesson.id}` : '#/practice'}
            >
              {nextLesson ? (stats.completedLessons === 0 ? 'Start first lesson' : 'Continue learning') : 'Go to practice'}
              <ArrowRight size={16} />
            </a>
            <a className="btn btn-hero-ghost" href="#/focus">
              <Timer size={16} /> Focus timer
            </a>
          </div>
          <div className="hero-chips">
            <span className="hero-chip">
              <Layers size={13} /> Current phase: {currentPhase.short}
            </span>
            <span className="hero-chip">
              <CalendarDays size={13} /> {dayNum === 0 ? `Starts ${startLabel}` : `Day ${dayNum}`}
            </span>
          </div>
        </div>
        <div className="hero-ring">
          <ProgressRing percent={stats.overallPercent} size={148} stroke={11} color="#ffffff" track="rgba(255,255,255,0.22)">
            <div className="hero-ring-text">
              <strong>{stats.overallPercent}%</strong>
              <span>curriculum</span>
            </div>
          </ProgressRing>
          <div className="hero-ring-caption">
            {stats.completedLessons} of {stats.totalLessons} lessons complete
          </div>
        </div>
      </section>

      {/* ── Stat cards ─────────────────────────────────────── */}
      <section className="stat-grid" aria-label="Your stats">
        <div className="stat-card tone-indigo">
          <div className="stat-card-head">
            <div className="stat-icon">
              <BookOpen size={17} />
            </div>
            <span className="stat-kicker">Coverage</span>
            <StatTrend />
          </div>
          <div className="stat-value">
            {stats.completedLessons}
            <span className="stat-of"> / {stats.totalLessons}</span>
          </div>
          <div className="stat-label">Lessons completed</div>
        </div>
        <div className="stat-card tone-teal">
          <div className="stat-card-head">
            <div className="stat-icon">
              <Clock size={17} />
            </div>
            <span className="stat-kicker">Runtime</span>
            <StatTrend />
          </div>
          <div className="stat-value">{formatMinutes(stats.totalMinutes)}</div>
          <div className="stat-label">Study time · {formatMinutes(stats.todayMinutes)} today</div>
        </div>
        <div className="stat-card tone-amber">
          <div className="stat-card-head">
            <div className="stat-icon">
              <Flame size={17} />
            </div>
            <span className="stat-kicker">Streak</span>
            <StatTrend />
          </div>
          <div className="stat-value">
            {stats.streak}
            <span className="stat-of"> day{stats.streak === 1 ? '' : 's'}</span>
          </div>
          <div className="stat-label">Current streak · best {stats.longest}</div>
        </div>
        <div className="stat-card tone-emerald">
          <div className="stat-card-head">
            <div className="stat-icon">
              <Target size={17} />
            </div>
            <span className="stat-kicker">Accuracy</span>
            <StatTrend />
          </div>
          <div className="stat-value">{stats.quizzesTaken > 0 ? `${stats.quizAccuracy}%` : '—'}</div>
          <div className="stat-label">
            Quiz accuracy · {stats.quizzesTaken} attempt{stats.quizzesTaken === 1 ? '' : 's'}
          </div>
        </div>
      </section>

      {/* ── Up next + daily goal ───────────────────────────── */}
      <section className="dash-grid">
        <div className="card upnext-card">
          <div className="card-head">
            <div>
              <div className="card-kicker">Queue · next module</div>
              <h3 className="card-title">Up next</h3>
            </div>
            {nextLesson && nextPhase && (
              <span className="phase-chip phase-tint" style={phaseTint(nextPhase)}>
                {nextPhase.short}
              </span>
            )}
          </div>
          {nextLesson && nextPhase ? (
            <>
              <div className="upnext-meta">
                <span>
                  Lesson {nextLesson.order + 1} of {stats.totalLessons}
                </span>
                <span>·</span>
                <span>{nextLesson.minutes} min read</span>
                <span>·</span>
                <span>{nextLesson.quiz.length} quiz questions</span>
              </div>
              <h4 className="upnext-title">{nextLesson.title}</h4>
              <p className="upnext-sub">{nextLesson.subtitle}</p>
              <div className="chip-row">
                {nextLesson.tags.map((t) => (
                  <span key={t} className="tag">
                    {t}
                  </span>
                ))}
              </div>
              <div className="upnext-actions">
                <a className="btn btn-primary" href={`#/lessons/${nextLesson.id}`}>
                  {stats.completedLessons === 0 ? 'Start lesson' : 'Continue lesson'} <ArrowRight size={16} />
                </a>
                <a className="btn btn-secondary" href="#/lessons">
                  All lessons
                </a>
              </div>
            </>
          ) : (
            <>
              <h4 className="upnext-title">Every lesson is complete ✅</h4>
              <p className="upnext-sub">
                Keep your knowledge sharp with mixed quizzes, flashcards, and the interview lesson.
              </p>
              <div className="upnext-actions">
                <a className="btn btn-primary" href="#/practice">
                  Mixed quiz <ArrowRight size={16} />
                </a>
                <a className="btn btn-secondary" href="#/lessons/interview-portfolio">
                  Interview prep
                </a>
              </div>
            </>
          )}
        </div>

        <div className="card goal-card">
          <div className="card-head">
            <div>
              <div className="card-kicker">Daily target</div>
              <h3 className="card-title">Today&apos;s goal</h3>
            </div>
            <span className="pill">{state.dailyGoalMinutes} min target</span>
          </div>
          <div className="goal-body">
            <ProgressRing percent={goalPct} size={132} stroke={11} color={goalPct >= 100 ? 'var(--success)' : 'var(--primary)'}>
              <div className="goal-ring-text">
                <strong>{stats.todayMinutes}</strong>
                <span>of {state.dailyGoalMinutes} min</span>
              </div>
            </ProgressRing>
            <div className="goal-side">
              <p className="goal-msg">
                {goalPct >= 100
                  ? 'Daily goal smashed! Every extra minute is a bonus.'
                  : stats.todayMinutes > 0
                    ? `${Math.max(0, state.dailyGoalMinutes - stats.todayMinutes)} minutes left to hit today's goal.`
                    : 'Start a focus session and log your first minutes.'}
              </p>
              <a className="btn btn-primary btn-sm" href="#/focus">
                <Timer size={15} /> Start focusing
              </a>
              <a className="btn btn-secondary btn-sm" href="#/practice?tab=flashcards">
                Review flashcards
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ── Today's plan / preview ─────────────────────────── */}
      {(todayPlan || previewPlan) && (
        <section className="card plan-card">
          <div className="card-head">
            <div>
              <div className="card-kicker">{todayPlan ? 'Day schedule' : 'Day 1 preview'}</div>
              <h3 className="card-title">
                <ListChecks size={18} /> {todayPlan ? `Today's plan — ${todayPlan.title}` : 'Preview: Day 1 plan'}
              </h3>
              <p className="card-sub">
                {todayPlan
                  ? 'Tick tasks off as you finish them. About 2–2.5 hours in total.'
                  : 'Here is what your first day will look like on Jan 1. You can even get a head start.'}
              </p>
            </div>
            {todayPlan && (
              <span className="badge">
                {todayPlan.tasks.filter((t) => state.tasks[t.id]).length}/{todayPlan.tasks.length} done
              </span>
            )}
          </div>
          {(() => {
            const plan = todayPlan ?? previewPlan!;
            return (
              <>
                <ul className="task-list">
                  {plan.tasks.map((t) => {
                    const done = Boolean(state.tasks[t.id]);
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          className={`task-item${done ? ' done' : ''}`}
                          onClick={() => toggleTask(t.id)}
                          aria-pressed={done}
                        >
                          {done ? <CheckCircle2 size={19} /> : <Circle size={19} />}
                          <span className="task-text">{t.text}</span>
                          {t.minutes && <span className="task-min">{t.minutes} min</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {plan.lessonIds.length > 0 && (
                  <div className="plan-links">
                    <span className="muted small">Related lessons:</span>
                    {plan.lessonIds.map((id) => {
                      const l = LESSON_MAP[id];
                      return l ? (
                        <a key={id} className="link-chip" href={`#/lessons/${id}`}>
                          {l.title} <ArrowRight size={13} />
                        </a>
                      ) : null;
                    })}
                  </div>
                )}
              </>
            );
          })()}
        </section>
      )}

      {dayNum > WEEK_ONE_PLAN.length && (
        <section className="card plan-card">
          <div className="card-head">
            <h3 className="card-title">
              <ListChecks size={18} /> Suggested 2–3 hour block
            </h3>
          </div>
          <ul className="task-list static">
            <li className="task-row">
              <span className="task-bullet">1</span>
              <span className="task-text">
                Read the next lesson and take notes in your own words
                {nextLesson ? ` — ${nextLesson.title}` : ''}
              </span>
              <span className="task-min">45 min</span>
            </li>
            <li className="task-row">
              <span className="task-bullet">2</span>
              <span className="task-text">Finish the lesson quiz and log every mistake</span>
              <span className="task-min">15 min</span>
            </li>
            <li className="task-row">
              <span className="task-bullet">3</span>
              <span className="task-text">Code and simulate on EDA Playground, or copy a snippet from the Lab</span>
              <span className="task-min">60 min</span>
            </li>
            <li className="task-row">
              <span className="task-bullet">4</span>
              <span className="task-text">Practice quiz or flashcards to close weak spots</span>
              <span className="task-min">30 min</span>
            </li>
          </ul>
        </section>
      )}

      {/* ── Roadmap progress ───────────────────────────────── */}
      <section className="card">
        <div className="card-head">
          <div>
            <div className="card-kicker">Pipeline status</div>
            <h3 className="card-title">
              <Layers size={18} /> Roadmap progress
            </h3>
            <p className="card-sub">Eight phases from digital fundamentals to job-ready UVM.</p>
          </div>
          <a className="btn btn-secondary btn-sm" href="#/roadmap">
            Open roadmap <ArrowRight size={14} />
          </a>
        </div>
        <div className="phase-progress-grid">
          {PHASES.map((p) => {
            const ps = stats.phaseProgress[p.id];
            const pct = ps?.percent ?? 0;
            return (
              <a key={p.id} href="#/roadmap" className="phase-progress-row">
                <span className="phase-dot" style={{ background: p.color }} />
                <div className="phase-progress-main">
                  <div className="phase-progress-head">
                    <span className="phase-progress-name">{p.short}</span>
                    <span className="phase-progress-count">
                      {ps?.completed ?? 0}/{ps?.total ?? 0}
                    </span>
                  </div>
                  <div className="progress">
                    <div className="progress-bar" style={{ width: `${pct}%`, background: p.color }} />
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* ── Achievements ───────────────────────────────────── */}
      <section className="card">
        <div className="card-head">
          <div>
            <div className="card-kicker">Milestones</div>
            <h3 className="card-title">
              <Award size={18} /> Achievements
            </h3>
            <p className="card-sub">
              {unlocked} of {ACHIEVEMENTS.length} unlocked — keep collecting.
            </p>
          </div>
        </div>
        <div className="ach-grid">
          {ACHIEVEMENTS.map((a) => {
            const isUnlocked = a.unlocked(stats);
            const Icon = isUnlocked ? ACH_ICON[a.icon] : Lock;
            return (
              <div key={a.id} className={`ach-tile${isUnlocked ? ' unlocked' : ' locked'}`}>
                <div className="ach-icon">
                  <Icon size={18} />
                </div>
                <div>
                  <div className="ach-title">{a.title}</div>
                  <div className="ach-desc">{a.description}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
