import { useEffect } from 'react';
import { useHashRoute } from './lib/router';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Roadmap } from './pages/Roadmap';
import { Lessons } from './pages/Lessons';
import { LessonDetail } from './pages/LessonDetail';
import { Practice } from './pages/Practice';
import { Lab } from './pages/Lab';
import { Focus } from './pages/Focus';
import { Login } from './pages/Login';
import { Settings } from './pages/Settings';
import { LockScreen } from './pages/LockScreen';
import { WelcomeScreen } from './pages/WelcomeScreen';
import { useProgress } from './state/ProgressContext';
import { useLock } from './state/LockContext';
import { formatClock, useTimer } from './state/TimerContext';
import { LESSON_MAP } from './data';

const TITLES: Record<string, string> = {
  dashboard: 'Dashboard',
  roadmap: 'Roadmap',
  lessons: 'Lessons',
  practice: 'Practice',
  lab: 'Lab & Tools',
  focus: 'Focus Timer',
  login: 'Account & sync',
  settings: 'Settings',
};

export function App() {
  const route = useHashRoute();
  const { ready, state } = useProgress();
  const { locked } = useLock();
  const { running, mode, remainingSec } = useTimer();

  // Scroll to top when switching pages (lesson sub-navigation keeps its own handling).
  useEffect(() => {
    if (route.page !== 'lessons' || !route.lessonId) {
      window.scrollTo(0, 0);
    }
  }, [route.page, route.lessonId]);

  // Single source of truth for the tab title: gate screens win, then a running focus session, then the page.
  useEffect(() => {
    if (locked) {
      document.title = 'Locked · VerifQuest';
      return;
    }
    if (ready && !state.profile.onboarded) {
      document.title = 'Welcome · VerifQuest';
      return;
    }
    if (running && mode === 'focus') {
      document.title = `${formatClock(remainingSec)} · Focus · VerifQuest`;
      return;
    }
    const base = 'VerifQuest — VLSI Verification Academy';
    if (route.page === 'lessons' && route.lessonId) {
      const lesson = LESSON_MAP[route.lessonId];
      document.title = lesson ? `${lesson.title} · VerifQuest` : base;
    } else {
      document.title = route.page === 'dashboard' ? base : `${TITLES[route.page]} · VerifQuest`;
    }
  }, [route.page, route.lessonId, running, mode, remainingSec, locked, ready, state.profile.onboarded]);

  // Full-screen gates: a PIN lock always wins; a brand-new local profile gets the welcome screen.
  if (locked) return <LockScreen />;
  if (ready && !state.profile.onboarded) return <WelcomeScreen />;

  let content;
  switch (route.page) {
    case 'roadmap':
      content = <Roadmap />;
      break;
    case 'lessons':
      content = route.lessonId ? <LessonDetail lessonId={route.lessonId} /> : <Lessons />;
      break;
    case 'practice':
      content = <Practice tab={route.query.get('tab') ?? 'quizzes'} />;
      break;
    case 'lab':
      content = <Lab tab={route.query.get('tab') ?? 'gates'} />;
      break;
    case 'focus':
      content = <Focus />;
      break;
    case 'login':
      content = <Login />;
      break;
    case 'settings':
      content = <Settings />;
      break;
    default:
      content = <Dashboard />;
  }

  return (
    <Layout route={route}>
      {ready ? (
        content
      ) : (
        <div className="page">
          <div className="card loading-card">
            <div className="spinner" aria-hidden="true" />
            <p className="muted">Loading your progress…</p>
          </div>
        </div>
      )}
    </Layout>
  );
}

export default App;
