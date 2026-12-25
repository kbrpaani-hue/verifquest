import { useMemo, useState } from 'react';
import {
  Target,
  Brain,
  Shuffle,
  ArrowLeft,
  RotateCcw,
  Sparkles,
  Check,
  X,
  Layers,
  Trophy,
} from 'lucide-react';
import {
  FLASHCARDS,
  PHASES,
  allQuestions,
  allQuestionsForPhase,
  lessonsByPhase,
} from '../data';
import { PHASE_MAP } from '../data/phases';
import { useProgress } from '../state/ProgressContext';
import { QuizRunner, type QuizQuestionLite } from '../components/QuizRunner';
import { shuffle } from '../lib/logic';
import type { Flashcard } from '../types';

interface ActiveQuiz {
  quizId: string;
  title: string;
  questions: QuizQuestionLite[];
  mode: 'practice' | 'mixed';
}

export function Practice({ tab }: { tab: string }) {
  const activeTab = tab === 'flashcards' ? 'flashcards' : 'quizzes';
  return (
    <div className="page practice-page">
      <div className="seg-tabs" role="tablist" aria-label="Practice modes">
        <a
          href="#/practice?tab=quizzes"
          className={`seg-tab${activeTab === 'quizzes' ? ' active' : ''}`}
          role="tab"
          aria-selected={activeTab === 'quizzes'}
        >
          <Target size={16} /> Quizzes
        </a>
        <a
          href="#/practice?tab=flashcards"
          className={`seg-tab${activeTab === 'flashcards' ? ' active' : ''}`}
          role="tab"
          aria-selected={activeTab === 'flashcards'}
        >
          <Brain size={16} /> Flashcards
        </a>
      </div>
      {activeTab === 'quizzes' ? <QuizHub /> : <FlashcardDeck />}
    </div>
  );
}

/* ─────────────────────────── Quiz hub ─────────────────────────── */

function QuizHub() {
  const { state, stats } = useProgress();
  const [active, setActive] = useState<ActiveQuiz | null>(null);
  const [seed, setSeed] = useState(0);

  function startMixed() {
    const picked = shuffle(allQuestions()).slice(0, 10);
    setSeed((s) => s + 1);
    setActive({ quizId: 'mixed', title: 'Mixed Challenge', questions: picked, mode: 'mixed' });
  }

  function startPhase(phaseId: string) {
    const phase = PHASE_MAP[phaseId];
    const pool = allQuestionsForPhase(phaseId);
    const picked = shuffle(pool).slice(0, Math.min(10, pool.length));
    setSeed((s) => s + 1);
    setActive({
      quizId: `phase:${phaseId}`,
      title: `${phase.title} — Practice Quiz`,
      questions: picked,
      mode: 'practice',
    });
  }

  if (active) {
    return (
      <div className="quiz-stage">
        <button type="button" className="back-link link-btn" onClick={() => setActive(null)}>
          <ArrowLeft size={15} /> Back to quizzes
        </button>
        <div className="card quiz-stage-card">
          <QuizRunner
            key={`${active.quizId}-${seed}`}
            quizId={active.quizId}
            title={active.title}
            questions={active.questions}
            mode={active.mode}
            onExit={() => setActive(null)}
            exitLabel="Back to quizzes"
          />
        </div>
      </div>
    );
  }

  const mixedResults = state.quizzes.filter((q) => q.quizId === 'mixed');
  const mixedBest = mixedResults.reduce((best, q) => Math.max(best, Math.round((q.score / q.total) * 100)), 0);

  return (
    <div className="quiz-hub">
      <section className="card quiz-hero">
        <div className="quiz-hero-icon">
          <Sparkles size={22} />
        </div>
        <div className="quiz-hero-main">
          <h2 className="quiz-hero-title">Quiz Arena</h2>
          <p className="quiz-hero-sub">
            Practice sets draw random questions from each phase, so every attempt is a little different. Your best
            scores are tracked and feed your overall accuracy stat.
          </p>
          <div className="quiz-hero-facts">
            <span className="pill">
              <Target size={14} /> {allQuestions().length} questions in the bank
            </span>
            <span className="pill">
              <Layers size={14} /> {stats.quizzesTaken} attempts so far
            </span>
            <span className="pill">
              <Trophy size={14} /> {stats.quizAccuracy}% average accuracy
            </span>
          </div>
        </div>
        <div className="quiz-hero-cta">
          <button type="button" className="btn btn-primary" onClick={startMixed}>
            <Shuffle size={16} /> Start Mixed Challenge
          </button>
          <span className="muted small">10 random questions · all phases</span>
          {mixedResults.length > 0 && (
            <span className="quiz-best">
              Best: <strong>{mixedBest}%</strong> · {mixedResults.length} attempt{mixedResults.length === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </section>

      <h3 className="section-label">Practice by phase</h3>
      <div className="quiz-grid">
        {PHASES.map((phase) => {
          const pool = allQuestionsForPhase(phase.id);
          if (pool.length === 0) return null;
          const results = state.quizzes.filter((q) => q.quizId === `phase:${phase.id}`);
          const best = results.reduce((b, q) => Math.max(b, Math.round((q.score / q.total) * 100)), 0);
          const count = Math.min(10, pool.length);
          return (
            <div key={phase.id} className="card quiz-card">
              <div className="quiz-card-top">
                <span className="phase-chip" style={{ background: `${phase.color}18`, color: phase.color }}>
                  {phase.short}
                </span>
                <span className="muted small">
                  {lessonsByPhase(phase.id).length} lesson{lessonsByPhase(phase.id).length === 1 ? '' : 's'}
                </span>
              </div>
              <h4 className="quiz-card-title">{phase.title}</h4>
              <div className="quiz-card-meta">
                <span>{count} question{count === 1 ? '' : 's'} per attempt</span>
                <span>·</span>
                <span>pool of {pool.length}</span>
              </div>
              <div className="quiz-card-foot">
                {results.length > 0 ? (
                  <span className="quiz-best">
                    Best: <strong>{best}%</strong> · {results.length} attempt{results.length === 1 ? '' : 's'}
                  </span>
                ) : (
                  <span className="muted small">Not attempted yet</span>
                )}
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => startPhase(phase.id)}>
                  Start quiz
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────── Flashcards ─────────────────────────── */

const BOX_LABEL = ['New', 'Learning', 'Mastered', 'Mastered'];

function FlashcardDeck() {
  const { state, stats, recordFlashcard } = useProgress();
  const [phaseFilter, setPhaseFilter] = useState<string>('all');
  const [seed, setSeed] = useState(0);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [session, setSession] = useState({ gotIt: 0, again: 0 });
  const [deckKey, setDeckKey] = useState(0);

  const cardsPhases = useMemo(() => PHASES.filter((p) => FLASHCARDS.some((c) => c.phaseId === p.id)), []);

  const deck: Flashcard[] = useMemo(() => {
    const filtered = FLASHCARDS.filter((c) => phaseFilter === 'all' || c.phaseId === phaseFilter);
    const shuffled = shuffle(filtered);
    return [...shuffled].sort(
      (a, b) => (state.flashcards[a.id]?.box ?? 0) - (state.flashcards[b.id]?.box ?? 0),
    );
    // Rebuild only when the filter or a restart changes; card ratings must not reshuffle mid-deck.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phaseFilter, seed, deckKey]);

  function resetDeck(nextFilter: string) {
    setPhaseFilter(nextFilter);
    setIndex(0);
    setRevealed(false);
    setSession({ gotIt: 0, again: 0 });
    setSeed((s) => s + 1);
    setDeckKey((k) => k + 1);
  }

  const finished = index >= deck.length;
  const card = finished ? undefined : deck[index];
  const cardPhase = card ? PHASE_MAP[card.phaseId] : undefined;
  const box = card ? (state.flashcards[card.id]?.box ?? 0) : 0;

  function rate(gotIt: boolean) {
    if (!card) return;
    recordFlashcard(card.id, gotIt);
    setSession((s) => ({ gotIt: s.gotIt + (gotIt ? 1 : 0), again: s.again + (gotIt ? 0 : 1) }));
    setIndex((i) => i + 1);
    setRevealed(false);
  }

  return (
    <div className="flash-wrap">
      <section className="card flash-top">
        <div className="flash-top-main">
          <div className="flash-top-icon">
            <Brain size={22} />
          </div>
          <div>
            <h2 className="lessons-summary-title">Flashcards</h2>
            <p className="card-sub">
              Active recall beats re-reading. Reveal the answer, be honest, then rate yourself: <strong>Got it</strong>{' '}
              promotes a card toward mastery, <strong>Again</strong> resets it for more practice.
            </p>
          </div>
        </div>
        <div className="flash-mastery">
          <div className="flash-mastery-row">
            <span>Mastered</span>
            <strong>
              {stats.flashcardsMastered} / {stats.totalFlashcards}
            </strong>
          </div>
          <div className="progress">
            <div
              className="progress-bar success"
              style={{ width: `${stats.totalFlashcards ? (stats.flashcardsMastered / stats.totalFlashcards) * 100 : 0}%` }}
            />
          </div>
        </div>
      </section>

      <div className="chip-row filter-row">
        <button
          type="button"
          className={`chip${phaseFilter === 'all' ? ' chip-active' : ''}`}
          onClick={() => resetDeck('all')}
        >
          All cards <span className="chip-count">{FLASHCARDS.length}</span>
        </button>
        {cardsPhases.map((p) => {
          const count = FLASHCARDS.filter((c) => c.phaseId === p.id).length;
          return (
            <button
              key={p.id}
              type="button"
              className={`chip${phaseFilter === p.id ? ' chip-active' : ''}`}
              onClick={() => resetDeck(p.id)}
            >
              <span className="chip-dot" style={{ background: p.color }} />
              {p.short} <span className="chip-count">{count}</span>
            </button>
          );
        })}
      </div>

      {finished ? (
        <section className="card flash-done">
          <div className="flash-done-icon">
            <Trophy size={26} />
          </div>
          <h3>Deck complete!</h3>
          <p className="muted">
            You reviewed {deck.length} card{deck.length === 1 ? '' : 's'} — <strong>{session.gotIt}</strong> got it,{' '}
            <strong>{session.again}</strong> to review again.
          </p>
          <div className="flash-done-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setIndex(0);
                setRevealed(false);
                setSession({ gotIt: 0, again: 0 });
                setSeed((s) => s + 1);
                setDeckKey((k) => k + 1);
              }}
            >
              <RotateCcw size={16} /> Study this deck again
            </button>
            {phaseFilter !== 'all' && (
              <button type="button" className="btn btn-secondary" onClick={() => resetDeck('all')}>
                Study all cards
              </button>
            )}
            <a className="btn btn-secondary" href="#/practice?tab=quizzes">
              Go to quizzes
            </a>
          </div>
        </section>
      ) : card && cardPhase ? (
        <>
          <div className="flash-progress-row">
            <span className="muted small">
              Card {index + 1} of {deck.length}
            </span>
            <div className="flash-session-pills">
              <span className="pill pill-ok">
                <Check size={13} /> {session.gotIt}
              </span>
              <span className="pill pill-bad">
                <X size={13} /> {session.again}
              </span>
            </div>
          </div>
          <div className={`flash-card${revealed ? ' revealed' : ''}`}>
            <div className="flash-card-head">
              <span className="phase-chip" style={{ background: `${cardPhase.color}18`, color: cardPhase.color }}>
                {cardPhase.short}
              </span>
              <span className={`flash-box box-${box}`}>
                <span className="flash-pips" aria-hidden="true">
                  <i className={box >= 1 ? 'on' : ''} />
                  <i className={box >= 2 ? 'on' : ''} />
                  <i className={box >= 3 ? 'on' : ''} />
                </span>
                {BOX_LABEL[box]}
              </span>
            </div>
            <div className="flash-front">{card.front}</div>
            {revealed ? (
              <div className="flash-back">
                <div className="flash-back-label">Answer</div>
                <p>{card.back}</p>
              </div>
            ) : (
              <div className="flash-hint muted small">Think of your answer first, then reveal.</div>
            )}
          </div>
          <div className="flash-actions">
            {!revealed ? (
              <button type="button" className="btn btn-primary btn-lg" onClick={() => setRevealed(true)}>
                Show answer
              </button>
            ) : (
              <>
                <button type="button" className="btn btn-again btn-lg" onClick={() => rate(false)}>
                  <RotateCcw size={17} /> Again
                </button>
                <button type="button" className="btn btn-gotit btn-lg" onClick={() => rate(true)}>
                  <Check size={17} /> Got it
                </button>
              </>
            )}
          </div>
          <div className="flash-controls">
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setIndex(0);
                setRevealed(false);
                setSession({ gotIt: 0, again: 0 });
                setSeed((s) => s + 1);
                setDeckKey((k) => k + 1);
              }}
            >
              <RotateCcw size={14} /> Reshuffle deck
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
