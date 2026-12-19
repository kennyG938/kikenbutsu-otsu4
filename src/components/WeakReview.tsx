import { useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import { AiQaEntry, AppTab, Question, StudyGuideSection, SUBJECT_META } from '../types';
import { shuffleArray, shuffleQuestionChoices } from '../utils/exam';
import { QuestionCard } from './QuestionCard';

type FilterMode = 'all' | 'wrong' | 'bookmark';

interface WeakReviewProps {
  questions: Question[];
  guides: StudyGuideSection[];
  wrongIds: string[];
  bookmarkedIds: string[];
  bookmarks: Record<string, boolean>;
  memos: Record<string, string>;
  aiQaHistory: AiQaEntry[];
  onAddAiQaEntry: (guideId: string, question: string, answer: string) => void;
  onDeleteAiQaEntry: (id: string) => void;
  onRecordAnswer: (questionId: string, isCorrect: boolean) => void;
  onToggleBookmark: (questionId: string) => void;
  onSaveMemo: (questionId: string, text: string) => void;
  onOpenGuide: (guideId: string) => void;
  onNavigate: (tab: AppTab) => void;
}

export function WeakReview({
  questions,
  guides,
  wrongIds,
  bookmarkedIds,
  bookmarks,
  memos,
  aiQaHistory,
  onAddAiQaEntry,
  onDeleteAiQaEntry,
  onRecordAnswer,
  onToggleBookmark,
  onSaveMemo,
  onOpenGuide,
  onNavigate,
}: WeakReviewProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [sessionList, setSessionList] = useState<Question[] | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [finished, setFinished] = useState(false);

  const wrongSet = useMemo(() => new Set(wrongIds), [wrongIds]);
  const bookmarkSet = useMemo(() => new Set(bookmarkedIds), [bookmarkedIds]);

  const filteredQuestions = useMemo(() => {
    if (filter === 'wrong') return questions.filter((q) => wrongSet.has(q.id));
    if (filter === 'bookmark') return questions.filter((q) => bookmarkSet.has(q.id));
    return questions.filter((q) => wrongSet.has(q.id) || bookmarkSet.has(q.id));
  }, [filter, questions, wrongSet, bookmarkSet]);

  const allWeakCount = useMemo(
    () => questions.filter((q) => wrongSet.has(q.id) || bookmarkSet.has(q.id)).length,
    [questions, wrongSet, bookmarkSet]
  );

  const startReview = () => {
    setSessionList(shuffleArray(filteredQuestions).map(shuffleQuestionChoices));
    setCurrentIndex(0);
    setSelectedChoice(null);
    setSessionCorrect(0);
    setFinished(false);
  };

  if (sessionList && sessionList.length > 0) {
    if (finished) {
      return (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-4 shadow-xs">
          <span className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </span>
          <div>
            <h2 className="text-xl font-bold text-slate-900">復習完了！</h2>
            <p className="text-sm text-slate-500 mt-1">
              {sessionList.length}問中 <strong className="text-slate-900">{sessionCorrect}問</strong> 正解しました
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSessionList(null)}
              className="min-h-[48px] rounded-xl bg-slate-100 text-slate-700 font-bold text-sm"
            >
              一覧に戻る
            </button>
            <button
              type="button"
              onClick={() => startReview()}
              className="min-h-[48px] rounded-xl bg-blue-600 text-white font-bold text-sm flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              もう一度
            </button>
          </div>
        </div>
      );
    }

    const q = sessionList[currentIndex];
    const relatedGuide = q.guideId ? guides.find((g) => g.id === q.guideId) : undefined;
    const qaKey = `question:${q.id}`;
    const currentQaEntries = aiQaHistory.filter((e) => e.guideId === qaKey);
    return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setSessionList(null)}
          className="text-xs font-bold text-slate-500 hover:text-slate-800 py-1"
        >
          ← 苦手一覧に戻る
        </button>
        <QuestionCard
          question={q}
          currentIndex={currentIndex}
          totalCount={sessionList.length}
          isBookmarked={Boolean(bookmarks[q.id])}
          memo={memos[q.id] ?? ''}
          selectedChoice={selectedChoice}
          relatedGuide={relatedGuide}
          aiQaEntries={currentQaEntries}
          onAddAiQaEntry={(qText, aText) => onAddAiQaEntry(qaKey, qText, aText)}
          onDeleteAiQaEntry={onDeleteAiQaEntry}
          onOpenGuide={onOpenGuide}
          onSelectChoice={(idx) => {
            if (selectedChoice !== null) return;
            setSelectedChoice(idx);
            const ok = idx === q.answerIndex;
            if (ok) setSessionCorrect((c) => c + 1);
            onRecordAnswer(q.id, ok);
          }}
          onGiveUp={() => {
            if (selectedChoice !== null) return;
            setSelectedChoice(-1);
            onRecordAnswer(q.id, false);
          }}
          onToggleBookmark={() => onToggleBookmark(q.id)}
          onSaveMemo={(text) => onSaveMemo(q.id, text)}
          onNext={() => {
            if (currentIndex + 1 < sessionList.length) {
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
      <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
        <div className="flex items-center gap-2">
          <BookmarkCheck className="w-5 h-5 text-amber-600" />
          <h1 className="text-base font-bold text-slate-900">苦手復習モード</h1>
        </div>
        <p className="text-xs text-slate-500 leading-relaxed">
          直近で間違えた問題や、ブックマークした問題だけを集中して復習できます。
        </p>

        {/* フィルタ切替 */}
        <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
          {(
            [
              { id: 'all', label: `すべて (${allWeakCount})` },
              { id: 'wrong', label: `誤答 (${wrongIds.length})` },
              { id: 'bookmark', label: `保存 (${bookmarkedIds.length})` },
            ] as { id: FilterMode; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                filter === item.id
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {filteredQuestions.length === 0 ? (
        <section className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3 shadow-xs">
          <span className="w-12 h-12 mx-auto rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </span>
          <p className="text-sm font-bold text-slate-800">対象の問題はありません</p>
          <p className="text-xs text-slate-500 leading-relaxed">
            科目別学習や模擬試験で間違えた問題、または「苦手」ボタンで保存した問題がここに表示されます。
          </p>
          <button
            type="button"
            onClick={() => onNavigate('subject-study')}
            className="mt-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
          >
            科目別学習へ進む
          </button>
        </section>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={startReview}
            className="w-full min-h-[52px] rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm shadow-sm transition"
          >
            この {filteredQuestions.length} 問を復習スタート
          </button>

          <div className="space-y-2">
            {filteredQuestions.map((q) => {
              const isWrong = wrongSet.has(q.id);
              const isSaved = bookmarkSet.has(q.id);
              return (
                <div
                  key={q.id}
                  className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-start gap-3 shadow-xs"
                >
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          SUBJECT_META[q.subject].badgeClass
                        }`}
                      >
                        {SUBJECT_META[q.subject].shortName}
                      </span>
                      {isWrong && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-700">
                          直近で誤答
                        </span>
                      )}
                      {isSaved && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-700">
                          ブックマーク
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-slate-800 leading-relaxed line-clamp-2">
                      {q.question}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(q.id)}
                    aria-label="ブックマーク切替"
                    className={`p-2 rounded-lg border shrink-0 ${
                      isSaved
                        ? 'bg-amber-50 border-amber-300 text-amber-600'
                        : 'bg-slate-50 border-slate-200 text-slate-400'
                    }`}
                  >
                    <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
