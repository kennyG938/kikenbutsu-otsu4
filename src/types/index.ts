export type SubjectId = 'law' | 'physics' | 'properties';

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  shortName: string;
  examCount: number;
  description: string;
  badgeClass: string;
  barClass: string;
  textClass: string;
  softBgClass: string;
  borderClass: string;
}

export const SUBJECT_ORDER: SubjectId[] = ['law', 'physics', 'properties'];

export const SUBJECT_META: Record<SubjectId, SubjectMeta> = {
  law: {
    id: 'law',
    name: '法令',
    shortName: '法令',
    examCount: 15,
    description: '指定数量・製造所等・免状・保安点検など',
    badgeClass: 'bg-blue-100 text-blue-700',
    barClass: 'bg-blue-600',
    textClass: 'text-blue-700',
    softBgClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
  },
  physics: {
    id: 'physics',
    name: '物理・化学',
    shortName: '物理化学',
    examCount: 10,
    description: '燃焼の理論・引火点・静電気・熱と状態変化など',
    badgeClass: 'bg-indigo-100 text-indigo-700',
    barClass: 'bg-indigo-600',
    textClass: 'text-indigo-700',
    softBgClass: 'bg-indigo-50',
    borderClass: 'border-indigo-200',
  },
  properties: {
    id: 'properties',
    name: '性質・消火',
    shortName: '性質消火',
    examCount: 10,
    description: '第4類の共通性質・7区分・代表物質と消火方法',
    badgeClass: 'bg-slate-200 text-slate-700',
    barClass: 'bg-slate-700',
    textClass: 'text-slate-700',
    softBgClass: 'bg-slate-100',
    borderClass: 'border-slate-300',
  },
};

export interface Question {
  id: string;
  subject: SubjectId;
  guideId?: string;
  question: string;
  choices: string[];
  choiceExplanations?: string[];
  answerIndex: number;
  explanation: string;
}

export interface StudyGuideTable {
  headers: string[];
  rows: string[][];
}

export interface StudyGuideSubsection {
  heading: string;
  points: string[];
  table?: StudyGuideTable;
}

export interface StudyGuideSection {
  id: string;
  subject: SubjectId;
  chapter: number;
  title: string;
  summary: string;
  points: string[];
  table?: StudyGuideTable;
  subsections?: StudyGuideSubsection[];
  examTip?: string;
}

export interface QuestionRecord {
  attempts: number;
  correctCount: number;
  lastCorrect: boolean;
  lastAnsweredAt: string;
}

export interface SubjectExamScore {
  correct: number;
  total: number;
  rate: number;
  passed: boolean;
}

export interface MockExamResult {
  id: string;
  takenAt: string;
  passed: boolean;
  totalCorrect: number;
  totalQuestions: number;
  elapsedSeconds?: number;
  subjectScores: Record<SubjectId, SubjectExamScore>;
}

export interface GuideRedSheetConfig {
  added: string[];
  removed: string[];
}

export interface AiQaEntry {
  id: string;
  guideId: string;
  question: string;
  answer: string;
  createdAt: string;
}

export interface StudyStoreData {
  records: Record<string, QuestionRecord>;
  bookmarks: Record<string, boolean>;
  memos: Record<string, string>;
  mockExams: MockExamResult[];
  completedGuides: Record<string, boolean>;
  recentMockQuestionIds: string[];
  redSheetConfigs: Record<string, GuideRedSheetConfig>;
  aiQaHistory: AiQaEntry[];
}

export interface SubjectStats {
  subject: SubjectId;
  totalQuestions: number;
  answeredUnique: number;
  progressRate: number;
  totalAttempts: number;
  totalCorrect: number;
  accuracyRate: number | null;
}

export type AppTab = 'dashboard' | 'study-hub' | 'subject-study' | 'mock-exam' | 'weak-review';
export type StudyHubMode = 'guide' | 'drill';
export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';
