import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  Map,
  BookOpen,
  Target,
  FlaskConical,
  Timer,
  Settings as SettingsIcon,
  Flame,
  Clock,
  Sun,
  Moon,
  HardDrive,
  Save,
  LoaderCircle,
  Lock,
  LogIn,
  Cloud,
  CircleUserRound,
  type LucideIcon,
} from 'lucide-react';
import type { PageId } from '../types';
import type { Route } from '../lib/router';
import { useProgress } from '../state/ProgressContext';
import { useCloud } from '../state/CloudContext';
import { useLock } from '../state/LockContext';
import { useTimer } from '../state/TimerContext';
import { formatMinutes } from '../lib/logic';
import { isNativeApp } from '../lib/native';
import { BrandMark } from './BrandMark';
import { Avatar } from './Avatar';

interface NavItem {
  page: PageId;
  label: string;
  href: string;
  icon: LucideIcon;
}

const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: 'Learn',
    items: [
      { page: 'dashboard', label: 'Dashboard', href: '#/', icon: LayoutDashboard },
      { page: 'roadmap', label: 'Roadmap', href: '#/roadmap', icon: Map },
      { page: 'lessons', label: 'Lessons', href: '#/lessons', icon: BookOpen },
    ],
  },
  {
    label: 'Practice',
    items: [
      { page: 'practice', label: 'Quizzes & Cards', href: '#/practice', icon: Target },
      { page: 'lab', label: 'Lab & Tools', href: '#/lab', icon: FlaskConical },
      { page: 'focus', label: 'Focus Timer', href: '#/focus', icon: Timer },
    ],
  },
];

const ACCOUNT_ITEM: NavItem = { page: 'login', label: 'Account', href: '#/login', icon: CircleUserRound };
const SETTINGS_ITEM: NavItem = { page: 'settings', label: 'Settings', href: '#/settings', icon: SettingsIcon };

const PAGE_META: Record<PageId, { title: string; sub: string }> = {
  dashboard: { title: 'Dashboard', sub: 'Your verification journey at a glance' },
  roadmap: { title: 'Roadmap', sub: 'Zero → VLSI verification engineer, phase by phase' },
  lessons: { title: 'Lessons', sub: 'Read, practice, and check your understanding' },
  practice: { title: 'Practice', sub: 'Quizzes and flashcards to make it stick' },
  lab: { title: 'Lab & Tools', sub: 'Play with gates, convert number bases, copy Verilog' },
  focus: { title: 'Focus Timer', sub: 'Deep work in focused, logged sessions' },
  login: { title: 'Account & sync', sub: 'Profile, optional cloud sync and device lock' },
  settings: { title: 'Settings', sub: 'Schedule, appearance, and your data' },
};

function PulseTrace() {
  return (
    <span className="topbar-pulse" aria-hidden="true">
      <svg viewBox="0 0 132 24" fill="none" focusable="false">
        <path
          className="pulse-base"
          d="M0 12h18l5-7 5 14 5-7h23l5-4 5 8 5-4h21l5-9 6 18 5-9h24"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          className="pulse-scan"
          d="M0 12h18l5-7 5 14 5-7h23l5-4 5 8 5-4h21l5-9 6 18 5-9h24"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function Layout({ route, children }: { route: Route; children: ReactNode }) {
  const { stats, state, syncMode, toggleTheme } = useProgress();
  const { hasPin, lockNow } = useLock();
  const { config: cloudConfig, session: cloudSession, status: cloudStatus } = useCloud();
  const { running, mode } = useTimer();

  const dateLabel = new Date().toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const meta =
    route.page === 'lessons' && route.lessonId
      ? { title: 'Lesson', sub: 'Read, practice, and check your understanding' }
      : PAGE_META[route.page];

  const goalPct = Math.min(100, Math.round((stats.todayMinutes / state.dailyGoalMinutes) * 100));
  const displayName = state.profile.name || 'Engineer';
  const firstName = displayName.split(' ')[0];

  const native = isNativeApp();
  const syncInfo =
    syncMode === 'disk'
      ? { icon: HardDrive, text: 'Saved to disk', cls: 'sync-disk' }
      : syncMode === 'browser'
        ? { icon: Save, text: native ? 'Saved on device' : 'Saved in browser', cls: 'sync-browser' }
        : { icon: LoaderCircle, text: 'Loading…', cls: 'sync-checking' };
  const SyncIcon = syncInfo.icon;

  const cloudLabel = cloudSession
    ? cloudStatus === 'synced'
      ? 'Cloud synced'
      : cloudStatus === 'syncing'
        ? 'Syncing…'
        : cloudStatus === 'offline'
          ? 'Offline — retrying'
          : cloudStatus === 'error'
            ? 'Sync problem'
            : 'Cloud account'
    : cloudConfig
      ? 'Sign in to sync'
      : 'Sign in & sync';
  const CloudIcon = cloudSession ? Cloud : LogIn;

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Study navigation">
        <a href="#/" className="brand">
          <span className="brand-logo">
            <BrandMark size={26} />
          </span>
          <span className="brand-text">
            <span className="brand-name">VerifQuest</span>
            <span className="brand-sub">VLSI Verification Academy</span>
          </span>
        </a>

        <nav className="nav" aria-label="Primary">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="nav-group">
              <div className="nav-group-label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = route.page === item.page;
                return (
                  <a
                    key={item.page}
                    href={item.href}
                    className={`nav-item${active ? ' active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon size={17} className="nav-icon" />
                    <span>{item.label}</span>
                    {item.page === 'focus' && running && (
                      <span className="nav-live">
                        <i aria-hidden="true" />
                        {mode === 'focus' ? 'focusing' : 'break'}
                      </span>
                    )}
                  </a>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="goal-mini">
            <div className="goal-mini-row">
              <span>Today&apos;s goal</span>
              <strong>
                {formatMinutes(stats.todayMinutes)} / {formatMinutes(state.dailyGoalMinutes)}
              </strong>
            </div>
            <div className="progress">
              <div className="progress-bar" style={{ width: `${goalPct}%` }} />
            </div>
          </div>

          <a
            href="#/login"
            className={`profile-chip${route.page === 'login' ? ' active' : ''}`}
            aria-current={route.page === 'login' ? 'page' : undefined}
            title="Account, cloud sync & this device"
          >
            <Avatar id={state.profile.avatar} size="sm" />
            <span className="profile-chip-text">
              <span className="profile-chip-name">{displayName}</span>
              <span className={`profile-chip-sub${cloudSession && cloudStatus === 'synced' ? ' synced' : ''}`}>{cloudLabel}</span>
            </span>
            <CloudIcon size={14} className="profile-chip-icon" aria-hidden="true" />
          </a>

          <a
            href={SETTINGS_ITEM.href}
            className={`nav-item${route.page === 'settings' ? ' active' : ''}`}
            aria-current={route.page === 'settings' ? 'page' : undefined}
          >
            <SettingsIcon size={17} className="nav-icon" />
            <span>Settings</span>
          </a>

          <div className={`sync-line ${syncInfo.cls}`} title="Where your progress is stored">
            <SyncIcon size={13} />
            <span>{syncInfo.text}</span>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="mobile-bar">
          <a href="#/" className="brand">
            <span className="brand-logo">
              <BrandMark size={22} />
            </span>
            <span className="brand-text">
              <span className="brand-name">VerifQuest</span>
              <span className="brand-sub">VLSI Verification Academy</span>
            </span>
          </a>
          <div className="mobile-bar-right">
            <span className="pill">
              <Flame size={14} /> {stats.streak}
            </span>
            <a
              href="#/login"
              className={`mobile-profile${route.page === 'login' ? ' active' : ''}`}
              aria-label={`Account and sync — ${displayName}`}
              aria-current={route.page === 'login' ? 'page' : undefined}
            >
              <Avatar id={state.profile.avatar} size="xs" />
            </a>
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Toggle theme">
              {state.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        <nav className="mobile-nav" aria-label="Primary mobile">
          {[...NAV_GROUPS.flatMap((g) => g.items), ACCOUNT_ITEM, SETTINGS_ITEM].map((item) => {
            const Icon = item.icon;
            const active = route.page === item.page;
            return (
              <a
                key={item.page}
                href={item.href}
                className={`mobile-nav-item${active ? ' active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        <header className="topbar">
          <div className="topbar-left">
            <div className="topbar-eyebrow">{dateLabel}</div>
            <h1 className="topbar-title">{meta.title}</h1>
            <div className="topbar-sub">{meta.sub}</div>
          </div>
          <div className="topbar-right">
            <PulseTrace />
            <span className="pill" title="Current daily streak">
              <Flame size={15} /> {stats.streak} day{stats.streak === 1 ? '' : 's'} streak
            </span>
            <span className="pill pill-clock" title="Study time logged today">
              <Clock size={15} /> {formatMinutes(stats.todayMinutes)} today
            </span>
            <a
              href="#/login"
              className={`topbar-profile${route.page === 'login' ? ' active' : ''}`}
              aria-label={`Account and sync — ${displayName}`}
              aria-current={route.page === 'login' ? 'page' : undefined}
              title="Account, cloud sync & this device"
            >
              <Avatar id={state.profile.avatar} size="xs" />
              <span className="topbar-profile-name">{firstName}</span>
            </a>
            {hasPin && (
              <button type="button" className="icon-btn" onClick={lockNow} aria-label="Lock VerifQuest now" title="Lock now">
                <Lock size={17} />
              </button>
            )}
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Toggle light or dark theme">
              {state.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        <main className="content" id="main">
          {/* The desktop topbar (with its h1) is hidden on small screens, so keep a page heading here. */}
          <h1 className="mobile-page-title">{meta.title}</h1>
          {children}
        </main>

        <footer className="app-footer">
          <span className="footer-brand">VerifQuest v1.0</span>
          <span className="footer-sep" aria-hidden="true">
            //
          </span>
          <span>built for the zero → DV engineer journey</span>
        </footer>
      </div>
    </div>
  );
}
