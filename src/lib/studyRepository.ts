import {
  AiQaEntry,
  GuideRedSheetConfig,
  MockExamResult,
  QuestionRecord,
  StudyStoreData,
  SubjectExamScore,
  SubjectId,
} from '../types';
import { PROFILE_ID, supabase } from './supabase';

interface QuestionRecordRow {
  question_id: string;
  attempts: number;
  correct_count: number;
  last_correct: boolean;
  last_answered_at: string;
}

interface BookmarkRow {
  question_id: string;
}

interface MemoRow {
  question_id: string;
  content: string;
}

interface CompletedGuideRow {
  guide_id: string;
}

interface MockExamRow {
  id: string;
  taken_at: string;
  passed: boolean;
  total_correct: number;
  total_questions: number;
  elapsed_seconds: number | null;
  subject_scores: Record<SubjectId, SubjectExamScore>;
  question_ids: string[] | null;
}

interface RedSheetRow {
  guide_id: string;
  added_words: string[] | null;
  removed_words: string[] | null;
}

interface AiQaRow {
  id: string;
  guide_id: string;
  question: string;
  answer: string;
  created_at: string;
}

export async function fetchStudyData(): Promise<StudyStoreData | null> {
  if (!supabase) return null;

  const [recordsRes, bookmarksRes, memosRes, guidesRes, examsRes, redSheetsRes, aiQaRes] =
    await Promise.all([
      supabase
        .from('question_records')
        .select('question_id, attempts, correct_count, last_correct, last_answered_at')
        .eq('profile_id', PROFILE_ID),
      supabase
        .from('bookmarks')
        .select('question_id')
        .eq('profile_id', PROFILE_ID),
      supabase
        .from('memos')
        .select('question_id, content')
        .eq('profile_id', PROFILE_ID),
      supabase
        .from('completed_guides')
        .select('guide_id')
        .eq('profile_id', PROFILE_ID),
      supabase
        .from('mock_exam_results')
        .select(
          'id, taken_at, passed, total_correct, total_questions, elapsed_seconds, subject_scores, question_ids'
        )
        .eq('profile_id', PROFILE_ID)
        .order('taken_at', { ascending: false })
        .limit(20),
      supabase
        .from('guide_red_sheets')
        .select('guide_id, added_words, removed_words')
        .eq('profile_id', PROFILE_ID),
      supabase
        .from('ai_qa_history')
        .select('id, guide_id, question, answer, created_at')
        .eq('profile_id', PROFILE_ID)
        .order('created_at', { ascending: false })
        .limit(200),
    ]);

  const firstError =
    recordsRes.error ||
    bookmarksRes.error ||
    memosRes.error ||
    guidesRes.error ||
    examsRes.error ||
    redSheetsRes.error ||
    aiQaRes.error;
  if (firstError) {
    throw new Error(firstError.message);
  }

  const records: Record<string, QuestionRecord> = {};
  for (const row of (recordsRes.data ?? []) as QuestionRecordRow[]) {
    records[row.question_id] = {
      attempts: row.attempts,
      correctCount: row.correct_count,
      lastCorrect: row.last_correct,
      lastAnsweredAt: row.last_answered_at,
    };
  }

  const bookmarks: Record<string, boolean> = {};
  for (const row of (bookmarksRes.data ?? []) as BookmarkRow[]) {
    bookmarks[row.question_id] = true;
  }

  const memos: Record<string, string> = {};
  for (const row of (memosRes.data ?? []) as MemoRow[]) {
    if (row.content.trim().length > 0) {
      memos[row.question_id] = row.content;
    }
  }

  const completedGuides: Record<string, boolean> = {};
  for (const row of (guidesRes.data ?? []) as CompletedGuideRow[]) {
    completedGuides[row.guide_id] = true;
  }

  const examRows = (examsRes.data ?? []) as MockExamRow[];
  const mockExams: MockExamResult[] = examRows.map((row) => ({
    id: row.id,
    takenAt: row.taken_at,
    passed: row.passed,
    totalCorrect: row.total_correct,
    totalQuestions: row.total_questions,
    elapsedSeconds: row.elapsed_seconds ?? undefined,
    subjectScores: row.subject_scores,
  }));

  // 最新2回分の出題IDから重複を除いて再構築（最大70件）
  const recentSet = new Set<string>();
  for (const row of examRows.slice(0, 2)) {
    for (const qid of row.question_ids ?? []) {
      recentSet.add(qid);
    }
  }
  const recentMockQuestionIds = Array.from(recentSet).slice(0, 70);

  const redSheetConfigs: Record<string, GuideRedSheetConfig> = {};
  for (const row of (redSheetsRes.data ?? []) as RedSheetRow[]) {
    const added = Array.isArray(row.added_words) ? row.added_words : [];
    const removed = Array.isArray(row.removed_words) ? row.removed_words : [];
    if (added.length > 0 || removed.length > 0) {
      redSheetConfigs[row.guide_id] = { added, removed };
    }
  }

  const aiQaHistory: AiQaEntry[] = ((aiQaRes.data ?? []) as AiQaRow[]).map((row) => ({
    id: row.id,
    guideId: row.guide_id,
    question: row.question,
    answer: row.answer,
    createdAt: row.created_at,
  }));

  return {
    records,
    bookmarks,
    memos,
    mockExams,
    completedGuides,
    recentMockQuestionIds,
    redSheetConfigs,
    aiQaHistory,
  };
}

export async function syncQuestionRecord(
  questionId: string,
  record: QuestionRecord
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('question_records').upsert(
    {
      profile_id: PROFILE_ID,
      question_id: questionId,
      attempts: record.attempts,
      correct_count: record.correctCount,
      last_correct: record.lastCorrect,
      last_answered_at: record.lastAnsweredAt,
    },
    { onConflict: 'profile_id,question_id' }
  );
  if (error) throw new Error(error.message);
}

export async function syncBookmark(questionId: string, isBookmarked: boolean): Promise<void> {
  if (!supabase) return;
  if (isBookmarked) {
    const { error } = await supabase.from('bookmarks').upsert(
      {
        profile_id: PROFILE_ID,
        question_id: questionId,
      },
      { onConflict: 'profile_id,question_id' }
    );
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from('bookmarks')
      .delete()
      .eq('profile_id', PROFILE_ID)
      .eq('question_id', questionId);
    if (error) throw new Error(error.message);
  }
}

export async function syncMemo(questionId: string, text: string): Promise<void> {
  if (!supabase) return;
  if (text.trim().length === 0) {
    const { error } = await supabase
      .from('memos')
      .delete()
      .eq('profile_id', PROFILE_ID)
      .eq('question_id', questionId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('memos').upsert(
      {
        profile_id: PROFILE_ID,
        question_id: questionId,
        content: text,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'profile_id,question_id' }
    );
    if (error) throw new Error(error.message);
  }
}

export async function syncGuideCompleted(guideId: string, isCompleted: boolean): Promise<void> {
  if (!supabase) return;
  if (isCompleted) {
    const { error } = await supabase.from('completed_guides').upsert(
      {
        profile_id: PROFILE_ID,
        guide_id: guideId,
      },
      { onConflict: 'profile_id,guide_id' }
    );
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from('completed_guides')
      .delete()
      .eq('profile_id', PROFILE_ID)
      .eq('guide_id', guideId);
    if (error) throw new Error(error.message);
  }
}

export async function syncMockExamResult(
  result: MockExamResult,
  staticQuestionIds: string[]
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('mock_exam_results').upsert(
    {
      id: result.id,
      profile_id: PROFILE_ID,
      taken_at: result.takenAt,
      passed: result.passed,
      total_correct: result.totalCorrect,
      total_questions: result.totalQuestions,
      elapsed_seconds: result.elapsedSeconds ?? null,
      subject_scores: result.subjectScores,
      question_ids: staticQuestionIds,
    },
    { onConflict: 'id' }
  );
  if (error) throw new Error(error.message);
}

export async function syncRedSheetConfig(
  guideId: string,
  config: GuideRedSheetConfig
): Promise<void> {
  if (!supabase) return;
  if (config.added.length === 0 && config.removed.length === 0) {
    const { error } = await supabase
      .from('guide_red_sheets')
      .delete()
      .eq('profile_id', PROFILE_ID)
      .eq('guide_id', guideId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('guide_red_sheets').upsert(
      {
        profile_id: PROFILE_ID,
        guide_id: guideId,
        added_words: config.added,
        removed_words: config.removed,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'profile_id,guide_id' }
    );
    if (error) throw new Error(error.message);
  }
}

export async function syncAiQaEntry(entry: AiQaEntry): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('ai_qa_history').upsert(
    {
      id: entry.id,
      profile_id: PROFILE_ID,
      guide_id: entry.guideId,
      question: entry.question,
      answer: entry.answer,
      created_at: entry.createdAt,
    },
    { onConflict: 'id' }
  );
  if (error) throw new Error(error.message);
}

export async function deleteRemoteAiQaEntry(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('ai_qa_history')
    .delete()
    .eq('profile_id', PROFILE_ID)
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function clearRemoteStudyData(): Promise<void> {
  if (!supabase) return;
  const results = await Promise.all([
    supabase.from('question_records').delete().eq('profile_id', PROFILE_ID),
    supabase.from('bookmarks').delete().eq('profile_id', PROFILE_ID),
    supabase.from('memos').delete().eq('profile_id', PROFILE_ID),
    supabase.from('completed_guides').delete().eq('profile_id', PROFILE_ID),
    supabase.from('mock_exam_results').delete().eq('profile_id', PROFILE_ID),
    supabase.from('guide_red_sheets').delete().eq('profile_id', PROFILE_ID),
    supabase.from('ai_qa_history').delete().eq('profile_id', PROFILE_ID),
  ]);
  const firstError = results.find((r) => r.error)?.error;
  if (firstError) throw new Error(firstError.message);
}
