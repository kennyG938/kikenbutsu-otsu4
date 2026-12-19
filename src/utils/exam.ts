import {
  MockExamResult,
  Question,
  QuestionRecord,
  SUBJECT_META,
  SUBJECT_ORDER,
  SubjectExamScore,
  SubjectId,
} from '../types';
import { generateMultipleExamQuestion } from './designatedQuantity';
import { generatePhysicsCalcExamQuestion } from './physicsCalc';

export type MockExamMode = 'smart' | 'random';

export function isDynamicQuestionId(id: string): boolean {
  return id.startsWith('mock-calc-') || id.startsWith('mock-phys-');
}

export const PASSING_THRESHOLD = 60;
export const EXAM_DURATION_SECONDS = 120 * 60; // 本番制限時間：120分

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function shuffleQuestionChoices(q: Question): Question {
  const paired = q.choices.map((text, idx) => ({
    text,
    explanation: q.choiceExplanations?.[idx],
    isAnswer: idx === q.answerIndex,
    isTail: text.startsWith('（すべて'),
  }));
  const fixedTail = paired.filter((item) => item.isTail);
  const movable = shuffleArray(paired.filter((item) => !item.isTail));
  const nextItems = [...movable, ...fixedTail];
  const nextChoices = nextItems.map((item) => item.text);
  const nextAnswerIndex = nextItems.findIndex((item) => item.isAnswer);
  const hasExplanations =
    Array.isArray(q.choiceExplanations) && q.choiceExplanations.length === q.choices.length;

  return {
    ...q,
    choices: nextChoices,
    choiceExplanations: hasExplanations
      ? nextItems.map((item) => item.explanation ?? '')
      : undefined,
    answerIndex: nextAnswerIndex >= 0 ? nextAnswerIndex : 0,
  };
}

export interface GeneratedMockExam {
  questions: Question[];
  targetCounts: Record<SubjectId, number>;
  actualCounts: Record<SubjectId, number>;
  totalTarget: number;
  totalActual: number;
  isFallback: boolean;
  isDynamicCalcIncluded: boolean;
  staticQuestionIds: string[];
}

/**
 * 未解答 → 直近誤答（直近未出題優先） → 直近未出題の正解済み → その他の正解済み の順で並べる
 */
export function prioritizeQuestions(
  questions: Question[],
  records: Record<string, QuestionRecord>,
  recentIds: string[] = []
): Question[] {
  const recentSet = new Set(recentIds);
  const unanswered: Question[] = [];
  const wrongUnseen: Question[] = [];
  const wrongSeen: Question[] = [];
  const correctUnseen: Question[] = [];
  const correctSeen: Question[] = [];

  for (const q of questions) {
    const rec = records[q.id];
    const isRecent = recentSet.has(q.id);
    if (!rec || rec.attempts === 0) {
      unanswered.push(q);
    } else if (!rec.lastCorrect) {
      if (isRecent) wrongSeen.push(q);
      else wrongUnseen.push(q);
    } else if (!isRecent) {
      correctUnseen.push(q);
    } else {
      correctSeen.push(q);
    }
  }

  return [
    ...shuffleArray(unanswered),
    ...shuffleArray(wrongUnseen),
    ...shuffleArray(wrongSeen),
    ...shuffleArray(correctUnseen),
    ...shuffleArray(correctSeen),
  ];
}

export function generateMockExam(
  allQuestions: Question[],
  recentQuestionIds: string[] = [],
  records: Record<string, QuestionRecord> = {},
  mode: MockExamMode = 'smart'
): GeneratedMockExam {
  const recentSet = new Set(recentQuestionIds);
  const selected: Question[] = [];
  const staticQuestionIds: string[] = [];
  const targetCounts = {} as Record<SubjectId, number>;
  const actualCounts = {} as Record<SubjectId, number>;
  let isFallback = false;
  let isDynamicCalcIncluded = false;

  for (const subject of SUBJECT_ORDER) {
    const target = SUBJECT_META[subject].examCount;
    targetCounts[subject] = target;

    const subjectAll = allQuestions.filter((q) => q.subject === subject);
    const reserveCalcSlot =
      (subject === 'law' || subject === 'physics') && subjectAll.length > 0;
    const staticTarget = reserveCalcSlot ? target - 1 : target;

    const ordered =
      mode === 'smart'
        ? prioritizeQuestions(subjectAll, records, recentQuestionIds)
        : [
            ...shuffleArray(subjectAll.filter((q) => !recentSet.has(q.id))),
            ...shuffleArray(subjectAll.filter((q) => recentSet.has(q.id))),
          ];
    const prioritized = ordered.slice(0, staticTarget);

    for (const q of prioritized) {
      staticQuestionIds.push(q.id);
      selected.push(shuffleQuestionChoices(q));
    }

    let chosenCount = prioritized.length;
    if (reserveCalcSlot) {
      if (subject === 'law') {
        selected.push(generateMultipleExamQuestion(1));
      } else {
        selected.push(generatePhysicsCalcExamQuestion(1));
      }
      chosenCount += 1;
      isDynamicCalcIncluded = true;
    }

    actualCounts[subject] = chosenCount;
    if (chosenCount < target) {
      isFallback = true;
    }
  }

  const totalTarget = SUBJECT_ORDER.reduce((s, id) => s + targetCounts[id], 0);
  const totalActual = selected.length;

  return {
    questions: selected,
    targetCounts,
    actualCounts,
    totalTarget,
    totalActual,
    isFallback,
    isDynamicCalcIncluded,
    staticQuestionIds,
  };
}

export function gradeMockExam(
  questions: Question[],
  answers: Record<string, number>,
  elapsedSeconds?: number
): MockExamResult {
  const subjectScores = {} as Record<SubjectId, SubjectExamScore>;
  let totalCorrect = 0;

  for (const subject of SUBJECT_ORDER) {
    const sq = questions.filter((q) => q.subject === subject);
    const total = sq.length;
    const correct = sq.filter((q) => answers[q.id] === q.answerIndex).length;
    totalCorrect += correct;
    const rate = total > 0 ? Math.round((correct / total) * 100) : 0;
    subjectScores[subject] = {
      correct,
      total,
      rate,
      passed: total > 0 && rate >= PASSING_THRESHOLD,
    };
  }

  const allPassed = SUBJECT_ORDER.every((subject) => {
    const score = subjectScores[subject];
    return score.total === 0 ? false : score.passed;
  });

  return {
    id: `mock-${Date.now()}`,
    takenAt: new Date().toISOString(),
    passed: allPassed,
    totalCorrect,
    totalQuestions: questions.length,
    elapsedSeconds,
    subjectScores,
  };
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}/${m}/${d} ${hh}:${mm}`;
}
