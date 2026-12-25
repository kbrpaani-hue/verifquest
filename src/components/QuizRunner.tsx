import { useEffect, useRef, useState } from 'react';
import { Check, X, RotateCcw, Trophy, CircleHelp } from 'lucide-react';
import { RichText } from './RichText';
import { ProgressRing } from './ProgressRing';
import { useProgress } from '../state/ProgressContext';

export interface QuizQuestionLite {
  id: string;
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

interface QuizRunnerProps {
  quizId: string;
  title: string;
  questions: QuizQuestionLite[];
  mode: 'lesson' | 'practice' | 'mixed';
  lessonId?: string;
  onExit?: () => void;
  exitLabel?: string;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function verdict(percent: number): { title: string; text: string } {
  if (percent === 100) return { title: 'Perfect score!', text: 'You have nailed this material. Lock it in and move on.' };
  if (percent >= 80) return { title: 'Great work!', text: 'Review the questions you missed, then keep the momentum going.' };
  if (percent >= 60) return { title: 'Solid effort.', text: 'Revisit the explanations for the missed questions and retry to confirm.' };
  return { title: 'Keep building.', text: 'Go back through the lesson slowly, then retry the quiz. Repetition is how it sticks.' };
}

export function QuizRunner({
  quizId,
  title,
  questions,
  mode,
  lessonId,
  onExit,
  exitLabel = 'Back to practice',
}: QuizRunnerProps) {
  const { recordQuiz } = useProgress();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [attempt, setAttempt] = useState(1);
  const recordedRef = useRef(0);

  const total = questions.length;
  const answeredCount = questions.reduce((n, q) => (answers[q.id] !== undefined ? n + 1 : n), 0);
  const score = questions.reduce((n, q) => (answers[q.id] === q.answer ? n + 1 : n), 0);
  const allAnswered = total > 0 && answeredCount === total;
  const percent = total > 0 ? Math.round((score / total) * 100) : 0;

  useEffect(() => {
    if (!allAnswered) return;
    if (recordedRef.current === attempt) return;
    recordedRef.current = attempt;
    recordQuiz({ quizId, lessonId, title, score, total, mode });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allAnswered, attempt]);

  function choose(q: QuizQuestionLite, idx: number) {
    if (answers[q.id] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [q.id]: idx }));
  }

  function retry() {
    setAnswers({});
    setAttempt((a) => a + 1);
  }

  const result = verdict(percent);

  return (
    <section className="quiz" aria-label={title}>
      <div className="quiz-head">
        <div className="quiz-head-left">
          <div className="quiz-icon">
            <CircleHelp size={20} />
          </div>
          <div>
            <h3 className="quiz-title">{title}</h3>
            <div className="quiz-meta">
              {total} questions · {answeredCount} answered · score {score}/{total}
            </div>
          </div>
        </div>
        {onExit && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onExit}>
            {exitLabel}
          </button>
        )}
      </div>

      <div className="progress quiz-progress" aria-hidden="true">
        <div className="progress-bar" style={{ width: `${total ? (answeredCount / total) * 100 : 0}%` }} />
      </div>

      <ol className="quiz-list">
        {questions.map((q, qi) => {
          const chosen = answers[q.id];
          const isAnswered = chosen !== undefined;
          return (
            <li key={q.id} className="quiz-q">
              <div className="quiz-q-head">
                <span className="quiz-num">Q{qi + 1}</span>
                <div className="quiz-q-text">
                  <RichText text={q.q} />
                </div>
              </div>
              <div className="quiz-options" role="group" aria-label={`Options for question ${qi + 1}`}>
                {q.options.map((opt, oi) => {
                  const correct = oi === q.answer;
                  const picked = chosen === oi;
                  let cls = 'quiz-opt';
                  if (isAnswered) {
                    if (correct) cls += ' correct';
                    else if (picked) cls += ' wrong';
                  }
                  return (
                    <button
                      key={oi}
                      type="button"
                      className={cls}
                      onClick={() => choose(q, oi)}
                      aria-disabled={isAnswered}
                      aria-pressed={picked}
                    >
                      <span className="quiz-letter">{LETTERS[oi] ?? oi + 1}</span>
                      <span className="quiz-opt-text">
                        <RichText text={opt} />
                      </span>
                      {isAnswered && correct && <Check size={18} className="quiz-mark ok" />}
                      {isAnswered && picked && !correct && <X size={18} className="quiz-mark bad" />}
                    </button>
                  );
                })}
              </div>
              {isAnswered && (
                <div className={`quiz-explain ${chosen === q.answer ? 'ok' : 'bad'}`}>
                  <strong>{chosen === q.answer ? 'Correct. ' : 'Not quite. '}</strong>
                  <RichText text={q.explain} />
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {allAnswered && (
        <div className="quiz-summary">
          <ProgressRing percent={percent} size={104} stroke={9} color={percent >= 60 ? 'var(--success)' : 'var(--warn)'}>
            <div className="quiz-score">
              <strong>{percent}%</strong>
              <span>
                {score}/{total}
              </span>
            </div>
          </ProgressRing>
          <div className="quiz-summary-body">
            <div className="quiz-summary-title">
              <Trophy size={18} /> {result.title}
            </div>
            <p>{result.text}</p>
            <div className="quiz-summary-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={retry}>
                <RotateCcw size={15} /> Retry quiz
              </button>
              {onExit && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={onExit}>
                  {exitLabel}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
