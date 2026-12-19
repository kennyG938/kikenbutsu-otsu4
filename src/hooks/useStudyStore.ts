import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AiQaEntry,
  GuideRedSheetConfig,
  MockExamResult,
  Question,
  QuestionRecord,
  StudyStoreData,
  SUBJECT_ORDER,
  SubjectId,
  SubjectStats,
  SyncStatus,
} from '../types';
import { isSupabaseEnabled } from '../lib/supabase';
import {
  clearRemoteStudyData,
  deleteRemoteAiQaEntry,
  fetchStudyData,
  syncAiQaEntry,
  syncBookmark,
  syncGuideCompleted,
  syncMemo,
  syncMockExamResult,
  syncQuestionRecord,
  syncRedSheetConfig,
} from '../lib/studyRepository';
import { isDynamicQuestionId } from '../utils/exam';

const STORAGE_KEY = 'otsu4_study_data_v1';

const EMPTY_STORE: StudyStoreData = {
  records: {},
  bookmarks: {},
  memos: {},
  mockExams: [],
  completedGuides: {},
  recentMockQuestionIds: [],
  redSheetConfigs: {},
  aiQaHistory: [],
};

function loadStore(): StudyStoreData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STORE;
    const parsed = JSON.parse(raw) as Partial<StudyStoreData>;
    return {
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      bookmarks: parsed.bookmarks && typeof parsed.bookmarks === 'object' ? parsed.bookmarks : {},
      memos: parsed.memos && typeof parsed.memos === 'object' ? parsed.memos : {},
      mockExams: Array.isArray(parsed.mockExams) ? parsed.mockExams : [],
      completedGuides:
        parsed.completedGuides && typeof parsed.completedGuides === 'object'
          ? parsed.completedGuides
          : {},
      recentMockQuestionIds: Array.isArray(parsed.recentMockQuestionIds)
        ? parsed.recentMockQuestionIds
        : [],
      redSheetConfigs:
        parsed.redSheetConfigs && typeof parsed.redSheetConfigs === 'object'
          ? parsed.redSheetConfigs
          : {},
      aiQaHistory: Array.isArray(parsed.aiQaHistory) ? parsed.aiQaHistory : [],
    };
  } catch {
    return EMPTY_STORE;
  }
}

function saveStore(data: StudyStoreData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // localStorage 容量超過やプライベートモード制限時は無視
  }
}

function hasAnyData(data: StudyStoreData): boolean {
  return (
    Object.keys(data.records).length > 0 ||
    Object.keys(data.bookmarks).length > 0 ||
    Object.keys(data.memos).length > 0 ||
    Object.keys(data.completedGuides).length > 0 ||
    Object.keys(data.redSheetConfigs).length > 0 ||
    data.aiQaHistory.length > 0 ||
    data.mockExams.length > 0
  );
}

export function useStudyStore(questions: Question[]) {
  const [data, setData] = useState<StudyStoreData>(() => loadStore());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isSupabaseEnabled ? 'syncing' : 'local'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const memoTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    saveStore(data);
  }, [data]);

  // メモ用デバウンスタイマーの後片付け
  useEffect(() => {
    const timers = memoTimersRef.current;
    return () => {
      for (const id of Object.values(timers)) {
        window.clearTimeout(id);
      }
    };
  }, []);

  const runRemoteTask = useCallback(async (task: () => Promise<void>) => {
    if (!isSupabaseEnabled) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      await task();
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : '同期に失敗しました');
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!isSupabaseEnabled) {
      setSyncStatus('local');
      return;
    }
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const remote = await fetchStudyData();
      if (remote && hasAnyData(remote)) {
        setData(remote);
      } else if (remote) {
        setData(remote);
      }
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : '同期に失敗しました');
    }
  }, []);

  // 初回マウント時 & 別デバイスからタブへ戻った時に自動同期
  useEffect(() => {
    if (!isSupabaseEnabled) return;
    void syncNow();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncNow();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [syncNow]);

  const recordAnswer = useCallback(
    (questionId: string, isCorrect: boolean) => {
      const now = new Date().toISOString();
      let updatedRecord: QuestionRecord | null = null;
      setData((prev) => {
        const existing = prev.records[questionId];
        updatedRecord = {
          attempts: (existing?.attempts ?? 0) + 1,
          correctCount: (existing?.correctCount ?? 0) + (isCorrect ? 1 : 0),
          lastCorrect: isCorrect,
          lastAnsweredAt: now,
        };
        return {
          ...prev,
          records: {
            ...prev.records,
            [questionId]: updatedRecord,
          },
        };
      });
      if (updatedRecord) {
        const recordToSync = updatedRecord;
        void runRemoteTask(() => syncQuestionRecord(questionId, recordToSync));
      }
    },
    [runRemoteTask]
  );

  const toggleBookmark = useCallback(
    (questionId: string) => {
      let nextValue = false;
      setData((prev) => {
        nextValue = !prev.bookmarks[questionId];
        const nextBookmarks = { ...prev.bookmarks };
        if (nextValue) {
          nextBookmarks[questionId] = true;
        } else {
          delete nextBookmarks[questionId];
        }
        return {
          ...prev,
          bookmarks: nextBookmarks,
        };
      });
      void runRemoteTask(() => syncBookmark(questionId, nextValue));
    },
    [runRemoteTask]
  );

  const saveMemo = useCallback(
    (questionId: string, text: string) => {
      setData((prev) => {
        const nextMemos = { ...prev.memos };
        if (text.trim().length === 0) {
          delete nextMemos[questionId];
        } else {
          nextMemos[questionId] = text;
        }
        return {
          ...prev,
          memos: nextMemos,
        };
      });

      if (isSupabaseEnabled) {
        const existingTimer = memoTimersRef.current[questionId];
        if (existingTimer) window.clearTimeout(existingTimer);
        memoTimersRef.current[questionId] = window.setTimeout(() => {
          void runRemoteTask(() => syncMemo(questionId, text));
          delete memoTimersRef.current[questionId];
        }, 600);
      }
    },
    [runRemoteTask]
  );

  const addMockExamResult = useCallback(
    (result: MockExamResult, usedQuestionIds: string[] = []) => {
      const staticIds = usedQuestionIds.filter((id) => !isDynamicQuestionId(id));
      setData((prev) => {
        const merged = [
          ...staticIds,
          ...prev.recentMockQuestionIds.filter((id) => !staticIds.includes(id)),
        ];
        return {
          ...prev,
          mockExams: [result, ...prev.mockExams].slice(0, 20),
          recentMockQuestionIds: merged.slice(0, 70),
        };
      });
      void runRemoteTask(() => syncMockExamResult(result, staticIds));
    },
    [runRemoteTask]
  );

  const toggleGuideCompleted = useCallback(
    (guideId: string) => {
      let nextCompletedState = false;
      setData((prev) => {
        const nextCompleted = { ...prev.completedGuides };
        if (nextCompleted[guideId]) {
          delete nextCompleted[guideId];
          nextCompletedState = false;
        } else {
          nextCompleted[guideId] = true;
          nextCompletedState = true;
        }
        return {
          ...prev,
          completedGuides: nextCompleted,
        };
      });
      void runRemoteTask(() => syncGuideCompleted(guideId, nextCompletedState));
    },
    [runRemoteTask]
  );

  const updateRedSheetConfig = useCallback(
    (guideId: string, config: GuideRedSheetConfig) => {
      const normalized: GuideRedSheetConfig = {
        added: Array.from(new Set(config.added.map((w) => w.trim()).filter(Boolean))),
        removed: Array.from(new Set(config.removed.map((w) => w.trim()).filter(Boolean))),
      };
      setData((prev) => {
        const nextConfigs = { ...prev.redSheetConfigs };
        if (normalized.added.length === 0 && normalized.removed.length === 0) {
          delete nextConfigs[guideId];
        } else {
          nextConfigs[guideId] = normalized;
        }
        return {
          ...prev,
          redSheetConfigs: nextConfigs,
        };
      });
      void runRemoteTask(() => syncRedSheetConfig(guideId, normalized));
    },
    [runRemoteTask]
  );

  const addAiQaEntry = useCallback(
    (guideId: string, question: string, answer: string) => {
      const entry: AiQaEntry = {
        id: `qa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        guideId,
        question: question.trim(),
        answer: answer.trim(),
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        aiQaHistory: [entry, ...prev.aiQaHistory].slice(0, 200),
      }));
      void runRemoteTask(() => syncAiQaEntry(entry));
    },
    [runRemoteTask]
  );

  const deleteAiQaEntry = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        aiQaHistory: prev.aiQaHistory.filter((item) => item.id !== id),
      }));
      void runRemoteTask(() => deleteRemoteAiQaEntry(id));
    },
    [runRemoteTask]
  );

  const resetAllData = useCallback(() => {
    setData(EMPTY_STORE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // 無視
    }
    void runRemoteTask(() => clearRemoteStudyData());
  }, [runRemoteTask]);

  const subjectStats = useMemo<Record<SubjectId, SubjectStats>>(() => {
    const result = {} as Record<SubjectId, SubjectStats>;
    for (const subject of SUBJECT_ORDER) {
      const subjectQuestions = questions.filter((q) => q.subject === subject);
      let answeredUnique = 0;
      let totalAttempts = 0;
      let totalCorrect = 0;
      for (const q of subjectQuestions) {
        const rec = data.records[q.id];
        if (rec && rec.attempts > 0) {
          answeredUnique += 1;
          totalAttempts += rec.attempts;
          totalCorrect += rec.correctCount;
        }
      }
      const totalQuestions = subjectQuestions.length;
      result[subject] = {
        subject,
        totalQuestions,
        answeredUnique,
        progressRate: totalQuestions > 0 ? Math.round((answeredUnique / totalQuestions) * 100) : 0,
        totalAttempts,
        totalCorrect,
        accuracyRate: totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null,
      };
    }
    return result;
  }, [questions, data.records]);

  const totalAttempts = useMemo(
    () => Object.values(data.records).reduce((sum, r) => sum + r.attempts, 0),
    [data.records]
  );

  const totalCorrect = useMemo(
    () => Object.values(data.records).reduce((sum, r) => sum + r.correctCount, 0),
    [data.records]
  );

  const overallAccuracy = useMemo(
    () => (totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null),
    [totalAttempts, totalCorrect]
  );

  const totalQuestionsCount = questions.length;

  const answeredUniqueCount = useMemo(
    () => questions.filter((q) => (data.records[q.id]?.attempts ?? 0) > 0).length,
    [questions, data.records]
  );

  const masteredCount = useMemo(
    () => questions.filter((q) => data.records[q.id]?.lastCorrect === true).length,
    [questions, data.records]
  );

  const masteredRate = useMemo(
    () => (totalQuestionsCount > 0 ? Math.round((masteredCount / totalQuestionsCount) * 100) : 0),
    [masteredCount, totalQuestionsCount]
  );

  const latestMockExam = data.mockExams[0] ?? null;

  const wrongIds = useMemo(
    () =>
      questions
        .filter((q) => data.records[q.id] && !data.records[q.id].lastCorrect)
        .map((q) => q.id),
    [questions, data.records]
  );

  const bookmarkedIds = useMemo(
    () => questions.filter((q) => Boolean(data.bookmarks[q.id])).map((q) => q.id),
    [questions, data.bookmarks]
  );

  const weakIds = useMemo(() => {
    const idSet = new Set([...wrongIds, ...bookmarkedIds]);
    return questions.filter((q) => idSet.has(q.id)).map((q) => q.id);
  }, [questions, wrongIds, bookmarkedIds]);

  return {
    data,
    syncStatus,
    syncError,
    syncNow,
    subjectStats,
    totalAttempts,
    totalCorrect,
    overallAccuracy,
    totalQuestionsCount,
    answeredUniqueCount,
    masteredCount,
    masteredRate,
    latestMockExam,
    wrongIds,
    bookmarkedIds,
    weakIds,
    recordAnswer,
    toggleBookmark,
    saveMemo,
    addMockExamResult,
    toggleGuideCompleted,
    updateRedSheetConfig,
    addAiQaEntry,
    deleteAiQaEntry,
    resetAllData,
  };
}
