export type CalloutVariant = 'tip' | 'warn' | 'key' | 'info' | 'success';

export type Block =
  | { type: 'h'; text: string }
  | { type: 'p'; text: string }
  | { type: 'list'; ordered?: boolean; items: string[] }
  | { type: 'code'; lang: string; title?: string; code: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'callout'; variant: CalloutVariant; title?: string; text: string }
  | { type: 'compare'; leftTitle: string; rightTitle: string; left: string[]; right: string[] };

export interface QuizQuestion {
  id: string;
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface Lesson {
  id: string;
  phaseId: string;
  order: number;
  title: string;
  subtitle: string;
  minutes: number;
  tags: string[];
  blocks: Block[];
  quiz: QuizQuestion[];
}

export type PhaseIconKey =
  | 'rocket'
  | 'cpu'
  | 'code'
  | 'boxes'
  | 'shield'
  | 'layers'
  | 'plug'
  | 'briefcase';

export interface Phase {
  id: string;
  order: number;
  title: string;
  short: string;
  weeks: string;
  summary: string;
  topics: string[];
  milestone: string;
  color: string;
  /** Darker shade of `color` used for tinted text/badges in the light theme (WCAG AA contrast). */
  colorInk: string;
  icon: PhaseIconKey;
}

export interface Flashcard {
  id: string;
  phaseId: string;
  front: string;
  back: string;
}

export interface Snippet {
  id: string;
  title: string;
  description: string;
  lang: string;
  tags: string[];
  code: string;
}

export interface PlanTask {
  id: string;
  text: string;
  minutes?: number;
}

export interface PlanDay {
  day: number;
  title: string;
  focus: string;
  tasks: PlanTask[];
  lessonIds: string[];
}

export interface LessonProgress {
  completed: boolean;
  completedAt?: string;
  notes?: string;
  lastScore?: number;
  lastTotal?: number;
}

export interface QuizResult {
  id: string;
  quizId: string;
  lessonId?: string;
  title: string;
  score: number;
  total: number;
  at: string;
  mode: 'lesson' | 'practice' | 'mixed';
}

export interface FlashcardProgress {
  box: 0 | 1 | 2 | 3;
  lastSeen: string;
}

export interface StudySession {
  id: string;
  at: string;
  minutes: number;
  label: string;
}

export type AvatarId = 'chip' | 'bug' | 'wave' | 'rocket' | 'target' | 'cap' | 'radar' | 'atom';

export interface Profile {
  name: string;
  avatar: AvatarId;
  /** False only for brand-new local profiles — shows the welcome screen once. */
  onboarded: boolean;
}

export interface ProgressState {
  version: 1;
  startDate: string;
  dailyGoalMinutes: number;
  theme: 'light' | 'dark';
  profile: Profile;
  lessons: Record<string, LessonProgress>;
  quizzes: QuizResult[];
  flashcards: Record<string, FlashcardProgress>;
  sessions: StudySession[];
  tasks: Record<string, string>;
  updatedAt: string;
}

export type PageId =
  | 'dashboard'
  | 'roadmap'
  | 'lessons'
  | 'practice'
  | 'lab'
  | 'focus'
  | 'login'
  | 'settings';
