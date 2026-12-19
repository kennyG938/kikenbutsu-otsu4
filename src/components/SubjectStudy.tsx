import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  Shuffle,
  ListOrdered,
  Sparkles,
} from 'lucide-react';
import {
  AiQaEntry,
  Question,
  QuestionRecord,
  StudyGuideSection,
  SUBJECT_META,
  SUBJECT_ORDER,
  SubjectId,
  SubjectStats,
} from '../types';
import { generateMultipleExamQuestion } from '../utils/designatedQuantity';
import {
  isDynamicQuestionId,
  prioritizeQuestions,
  shuffleArray,
  shuffleQuestionChoices,
} from '../utils/exam';
import { generatePhysicsCalcExamQuestion } from '../utils/physicsCalc';
import { QuestionCard } from './QuestionCard';

type StudyOrder = 'smart' | 'sequential' | 'random';

interface SubjectStudyProps {
  questions: Question[];
  guides: StudyGuideSection[];
  subjectStats: Record<SubjectId, SubjectStats>;
  records: Record<string, QuestionRecord>;
  bookmarks: Record<string, boolean>;
  memos: Record<string, string>;
  aiQaHistory: AiQaEntry[];
  onAddAiQaEntry: (guideId: string, question: string, answer: string) => void;
  onDeleteAiQaEntry: (id: string) => void;
  initialSubject?: SubjectId | null;
  onClearInitialSubject?: () => void;
  initialGuideId?: string | null;
  onClearInitialGuide?: () => void;
  onOpenGuide?: (guideId: string) => void;
  onRecordAnswer: (questionId: string, isCorrect: boolean) => void;
  onToggleBookmark: (questionId: string) => void;
  onSaveMemo: (questionId: string, text: string) => void;
}

export function SubjectStudy({
  questions,
  guides,
  subjectStats,
  records,
  bookmarks,
  memos,
  aiQaHistory,
  onAddAiQaEntry,
  onDeleteAiQaEntry,
  initialSubject,
  onClearInitialSubject,
  initialGuideId,
  onClearInitialGuide,
  onOpenGuide,
  onRecordAnswer,
  onToggleBookmark,
  onSaveMemo,
}: SubjectStudyProps) {
  const [studyOrder, setStudyOrder] = useState<StudyOrder>('smart');
  const [activeSubject, setActiveSubject] = useState<SubjectId | null>(null);
  const [activeGuideId, setActiveGuideId] = useState<string | null>(null);
  const [sessionQuestions, setSessionQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [finished, setFinished] = useState(false);

  const startSession = (subject: SubjectId, order: StudyOrder = studyOrder) => {
    const filtered = questions.filter((q) => q.subject === subject);
    const list = (
      order === 'smart'
        ? prioritizeQuestions(filtered, records)
        : order === 'random'
          ? shuffleArray(filtered)
          : filtered
    ).map(shuffleQuestionChoices);
    if (subject === 'law') {
      list.unshift(generateMultipleExamQuestion(1));
    } else if (subject === 'physics') {
      list.unshift(generatePhysicsCalcExamQuestion(1));
    }
    setActiveSubject(subject);
    setActiveGuideId(null);
    setSessionQuestions(list);
    setCurrentIndex(0);
    setSelectedChoice(null);
    setSessionCorrect(0);
    setFinished(false);
  };

  const startGuideSession = (guideId: string) => {
    const guide = guides.find((g) => g.id === guideId);
    const filtered = questions.filter((q) => q.guideId === guideId);
    if (!guide || filtered.length === 0) return;
    const list = prioritizeQuestions(filtered, records).map(shuffleQuestionChoices);
    setActiveSubject(guide.subject);
    setActiveGuideId(guideId);
    setSessionQuestions(list);
    setCurrentIndex(0);
    setSelectedChoice(null);
    setSessionCorrect(0);
    setFinished(false);
  };

  useEffect(() => {
    if (initialGuideId) {
      startGuideSession(initialGuideId);
      onClearInitialGuide?.();
      return;
    }
    if (initialSubject) {
      startSession(initialSubject, studyOrder);
      onClearInitialSubject?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialGuideId, initialSubject]);

  const exitSession = () => {
    setActiveSubject(null);
    setActiveGuideId(null);
    setSessionQuestions([]);
    setFinished(false);
  };

  if (activeSubject && sessionQuestions.length > 0) {
    const meta = SUBJECT_META[activeSubject];
    const activeGuide = activeGuideId
      ? guides.find((g) => g.id === activeGuideId)
      : undefined;

    if (finished) {
      const rate = Math.round((sessionCorrect / sessionQuestions.length) * 100);
      return (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-4 shadow-xs">
            <span className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </span>
            <div>
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md ${meta.badgeClass}`}>
                {activeGuide ? `${meta.name} 第${activeGuide.chapter}章` : meta.name}
              </span>
              {activeGuide && (
                <p className="text-xs font-bold text-slate-700 mt-1.5">{activeGuide.title}</p>
              )}
              <h2 className="text-xl font-bold text-slate-900 mt-2">お疲れさまでした！</h2>
              <p className="text-sm text-slate-500 mt-1">
                {sessionQuestions.length}問中 <strong className="text-slate-900">{sessionCorrect}問</strong> 正解（{rate}%）
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={exitSession}
                className="min-h-[48px] rounded-xl bg-slate-100 text-slate-700 font-bold text-sm hover:bg-slate-200 transition"
              >
                科目一覧へ
              </button>
              <button
                type="button"
                onClick={() =>
                  activeGuideId ? startGuideSession(activeGuideId) : startSession(activeSubject)
                }
                className="min-h-[48px] rounded-xl bg-blue-600 text-white font-bold text-sm flex items-center justify-center gap-1.5 hover:bg-blue-700 transition"
              >
                <RotateCcw className="w-4 h-4" />
                もう一度
              </button>
            </div>
          </div>
        </div>
      );
    }

    const currentQuestion = sessionQuestions[currentIndex];
    const relatedGuide = currentQuestion.guideId
      ? guides.find((g) => g.id === currentQuestion.guideId)
      : undefined;
    const qaKey = isDynamicQuestionId(currentQuestion.id)
      ? currentQuestion.guideId ?? 'guide-law-02'
      : `question:${currentQuestion.id}`;
    const currentQaEntries = aiQaHistory.filter((e) => e.guideId === qaKey);

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={exitSession}
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800 py-1"
          >
            <ArrowLeft className="w-4 h-4" />
            科目選択に戻る
          </button>
          {activeGuide && (
            <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full truncate max-w-[60%]">
              第{activeGuide.chapter}章の確認問題
            </span>
          )}
        </div>

        <QuestionCard
          question={currentQuestion}
          currentIndex={currentIndex}
          totalCount={sessionQuestions.length}
          isBookmarked={Boolean(bookmarks[currentQuestion.id])}
          memo={memos[currentQuestion.id] ?? ''}
          selectedChoice={selectedChoice}
          isDynamic={isDynamicQuestionId(currentQuestion.id)}
          relatedGuide={relatedGuide}
          aiQaEntries={currentQaEntries}
          onAddAiQaEntry={(qText, aText) => onAddAiQaEntry(qaKey, qText, aText)}
          onDeleteAiQaEntry={onDeleteAiQaEntry}
          onOpenGuide={onOpenGuide}
          onSelectChoice={(idx) => {
            if (selectedChoice !== null) return;
            setSelectedChoice(idx);
            const ok = idx === currentQuestion.answerIndex;
            if (ok) setSessionCorrect((c) => c + 1);
            if (!isDynamicQuestionId(currentQuestion.id)) {
              onRecordAnswer(currentQuestion.id, ok);
            }
          }}
          onGiveUp={() => {
            if (selectedChoice !== null) return;
            setSelectedChoice(-1);
            if (!isDynamicQuestionId(currentQuestion.id)) {
              onRecordAnswer(currentQuestion.id, false);
            }
          }}
          onToggleBookmark={() => onToggleBookmark(currentQuestion.id)}
          onSaveMemo={(text) => onSaveMemo(currentQuestion.id, text)}
          onNext={() => {
            if (currentIndex + 1 < sessionQuestions.length) {
              setCurrentIndex((i) => i + 1);
              setSelectedChoice(null);
            } else {
              setFinished(true);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
        <h1 className="text-base font-bold text-slate-900">科目別学習モード</h1>
        <p className="text-xs text-slate-500 leading-relaxed">
          学習したい科目を選んで1問ずつ演習できます。選択肢をタップするとすぐに正誤と解説が表示されます。
        </p>
        <div className="space-y-1.5 pt-1">
          <span className="text-xs font-semibold text-slate-600">出題順：</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStudyOrder('smart')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border transition ${
                studyOrder === 'smart'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              未解答・誤答優先
            </button>
            <button
              type="button"
              onClick={() => setStudyOrder('sequential')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border transition ${
                studyOrder === 'sequential'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              順番通り
            </button>
            <button
              type="button"
              onClick={() => setStudyOrder('random')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border transition ${
                studyOrder === 'random'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              ランダム
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {SUBJECT_ORDER.map((id) => {
          const meta = SUBJECT_META[id];
          const stats = subjectStats[id];
          const subjectQs = questions.filter((q) => q.subject === id);
          const unansweredCount = subjectQs.filter(
            (q) => !records[q.id] || records[q.id].attempts === 0
          ).length;
          const wrongCount = subjectQs.filter(
            (q) => records[q.id] && records[q.id].attempts > 0 && !records[q.id].lastCorrect
          ).length;
          return (
            <button
              key={id}
              type="button"
              onClick={() => startSession(id)}
              className="w-full bg-white rounded-2xl border border-slate-200 hover:border-blue-400 p-4 text-left shadow-xs active:scale-[0.99] transition space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-md ${meta.badgeClass}`}>
                      {meta.name}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">
                      全 {stats.totalQuestions} 問
                    </span>
                    {unansweredCount > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">
                        未解答 {unansweredCount}
                      </span>
                    )}
                    {wrongCount > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700">
                        誤答 {wrongCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1.5">{meta.description}</p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-medium text-slate-600">
                  <span>進捗 {stats.answeredUnique}/{stats.totalQuestions}問（{stats.progressRate}%）</span>
                  <span>正答率 {stats.accuracyRate === null ? '—' : `${stats.accuracyRate}%`}</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${meta.barClass}`}
                    style={{ width: `${stats.progressRate}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
