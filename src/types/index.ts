export type ExamPool = 'common' | 'ales' | 'ags';

export type TopicStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed_pending_review'
  | 'mastered';

export type ThemeMode = 'light' | 'dark';

export type NavTab =
  | 'dashboard'
  | 'curriculum'
  | 'planner'
  | 'journal'
  | 'settings';

export interface CurriculumSource {
  id: string;
  title: string;
  organization: string;
  year: string;
  url: string;
  isOfficial: boolean;
  note: string;
}

export interface CurriculumSubtopic {
  id: string;
  title: string;
}

export interface CurriculumSubject {
  id: string;
  pool: ExamPool;
  name: string;
  description?: string;
  /** MEB-AGS ağırlık yüzdesi (AGS oturumunda toplam %100 olacak şekilde) */
  weightPercent?: number;
  questionCount?: number;
  isOabt?: boolean;
  isOfficialScope: boolean;
  isCustom?: boolean;
  order: number;
}

export interface CurriculumTopic {
  id: string;
  pool: ExamPool;
  subjectId: string;
  title: string;
  subtopics: CurriculumSubtopic[];
  isOfficialScope: boolean;
  scopeNote?: string;
  isCustom?: boolean;
  order: number;
}

export interface CurriculumData {
  version: string;
  lastUpdated: string;
  sources: CurriculumSource[];
  subjects: CurriculumSubject[];
  topics: CurriculumTopic[];
}

export interface ReviewStage {
  completed: boolean;
  dueDate: string | null; // YYYY-MM-DD
  completedAt: string | null; // YYYY-MM-DD
}

export interface TopicReviews {
  r1: ReviewStage; // +3 gün
  r2: ReviewStage; // +7 gün
  r3: ReviewStage; // +30 gün
}

export interface TopicProgress {
  topicId: string;
  status: TopicStatus;
  completedAt: string | null; // YYYY-MM-DD
  completedSubtopics?: string[];
  reviews: TopicReviews;
  note: string;
  aiSummary: string | null;
  aiSimpleExplanation: string | null;
  totalStudySeconds: number;
  updatedAt: string; // ISO
}

export interface ActiveTimerState {
  topicId: string | null;
  startedAt: number | null; // epoch ms while running
  accumulatedSeconds: number;
  isRunning: boolean;
}

export interface StudyLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  exam: 'ALES' | 'AGS' | 'ORTAK';
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicTitle: string;
  durationSeconds: number;
  description: string;
  evaluation: 'Verimli' | 'Orta' | 'Zorlayıcı';
  source: 'timer' | 'manual';
  createdAt: string; // ISO
}

export interface WeeklyPlanItem {
  id: string;
  weekStart: string; // YYYY-MM-DD (Pazartesi)
  dayIndex: number; // 0 (Pzt) - 6 (Paz)
  topicId: string;
  plannedMinutes: number;
  completed: boolean;
  note: string;
  createdAt: string;
}

export interface WeeklyDayConfig {
  weekStart: string;
  dayIndex: number;
  targetMinutes: number;
  note: string;
}

export interface GeminiModelConfig {
  summary: string; // default: gemini-4-hydrogen
  planner: string; // default: gemini-4-neon
  explain: string; // default: gemini-4-carbon
}

export interface AppSettings {
  theme: ThemeMode;
  alesDate: string; // YYYY-MM-DD
  alesDateEstimated: boolean;
  agsDate: string; // YYYY-MM-DD
  agsDateEstimated: boolean;
  dailyTargetMinutes: number;
  oabtEnabled: boolean;
  oabtBranchName: string;
  geminiApiKey: string;
  geminiModels: GeminiModelConfig;
  lastApiError: string | null;
}

export interface UserAppState {
  progress: Record<string, TopicProgress>;
  timer: ActiveTimerState;
  logs: StudyLogEntry[];
  weeklyPlans: WeeklyPlanItem[];
  weeklyDayConfigs: Record<string, WeeklyDayConfig>; // key: `${weekStart}_${dayIndex}`
  settings: AppSettings;
}

export interface FullBackupPayload {
  appName: 'ales-ags-kokpit';
  schemaVersion: number;
  exportedAt: string;
  curriculum: CurriculumData;
  userState: UserAppState;
}
