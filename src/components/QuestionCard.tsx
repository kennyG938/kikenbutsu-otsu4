import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  HelpCircle,
  NotebookPen,
  XCircle,
} from 'lucide-react';
import { AiQaEntry, Question, StudyGuideSection, SUBJECT_META } from '../types';
import { QuestionAiTutor } from './QuestionAiTutor';

interface QuestionCardProps {
  question: Question;
  currentIndex: number;
  totalCount: number;
  isBookmarked: boolean;
  memo: string;
  selectedChoice: number | null;
  isDynamic?: boolean;
  relatedGuide?: StudyGuideSection;
  aiQaEntries?: AiQaEntry[];
  onAddAiQaEntry?: (questionText: string, answerText: string) => void;
  onDeleteAiQaEntry?: (id: string) => void;
  onOpenGuide?: (guideId: string) => void;
  onSelectChoice: (choiceIndex: number) => void;
  onGiveUp?: () => void;
  onToggleBookmark: () => void;
  onSaveMemo: (text: string) => void;
  onNext: () => void;
  nextLabel?: string;
}

export function QuestionCard({
  question,
  currentIndex,
  totalCount,
  isBookmarked,
  memo,
  selectedChoice,
  isDynamic = false,
  relatedGuide,
  aiQaEntries,
  onAddAiQaEntry,
  onDeleteAiQaEntry,
  onOpenGuide,
  onSelectChoice,
  onGiveUp,
  onToggleBookmark,
  onSaveMemo,
  onNext,
  nextLabel,
}: QuestionCardProps) {
  const [draftMemo, setDraftMemo] = useState(memo);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraftMemo(memo);
    setSavedNotice(false);
  }, [question.id, memo]);

  const answered = selectedChoice !== null;
  const gaveUp = selectedChoice === -1;
  const isCorrect = selectedChoice === question.answerIndex;
  const meta = SUBJECT_META[question.subject];

  const handleMemoChange = (value: string) => {
    setDraftMemo(value);
    onSaveMemo(value);
    setSavedNotice(true);
  };

  useEffect(() => {
    if (!savedNotice) return;
    const timer = window.setTimeout(() => setSavedNotice(false), 1500);
    return () => window.clearTimeout(timer);
  }, [savedNotice, draftMemo]);

  return (
    <div className="space-y-4">
      {/* 進捗バー */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="font-semibold text-slate-700">
            第 {currentIndex + 1} 問 / {totalCount} 問
          </span>
          <span className={`font-bold px-2 py-0.5 rounded-md ${meta.badgeClass}`}>
            {meta.name}
          </span>
        </div>
        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 rounded-full transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / totalCount) * 100}%` }}
          />
        </div>
      </div>

      {/* 問題カード */}
      <article className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[15px] font-bold leading-relaxed text-slate-900">
            {isDynamic && (
              <span className="inline-block mr-2 align-middle text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-700">
                今回自動生成
              </span>
            )}
            {question.question}
          </p>
          {!isDynamic && (
            <button
              type="button"
              onClick={onToggleBookmark}
              aria-label={isBookmarked ? 'ブックマーク解除' : '苦手ブックマーク'}
              className={`shrink-0 flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
                isBookmarked
                  ? 'bg-amber-50 border-amber-300 text-amber-700'
                  : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-amber-600'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
              <span className="hidden sm:inline">苦手</span>
            </button>
          )}
        </div>

        {/* 選択肢 */}
        <div className="space-y-2.5">
          {question.choices.map((choice, idx) => {
            const isSelected = selectedChoice === idx;
            const isAnswer = idx === question.answerIndex;
            const perChoiceExp = question.choiceExplanations?.[idx];

            let styleClass =
              'bg-white border-slate-200 text-slate-800 hover:border-blue-400 hover:bg-blue-50/40 active:bg-blue-50';
            if (answered) {
              if (isAnswer) {
                styleClass = 'bg-emerald-50 border-emerald-500 text-emerald-950';
              } else if (isSelected) {
                styleClass = 'bg-rose-50 border-rose-500 text-rose-950';
              } else {
                styleClass = 'bg-slate-50 border-slate-200 text-slate-700';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={answered}
                onClick={() => onSelectChoice(idx)}
                className={`w-full min-h-[52px] px-3.5 py-3 rounded-xl border-2 text-left transition-all ${styleClass}`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                      answered && isAnswer
                        ? 'bg-emerald-600 text-white'
                        : answered && isSelected
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="text-sm leading-snug flex-1 font-medium">{choice}</span>
                  {answered && isAnswer && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  {answered && isSelected && !isAnswer && (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  )}
                </div>
                {answered && perChoiceExp && (
                  <p
                    className={`mt-2 pt-2 border-t text-[11.5px] leading-relaxed font-normal ${
                      isAnswer
                        ? 'border-emerald-200 text-emerald-900'
                        : isSelected
                          ? 'border-rose-200 text-rose-900'
                          : 'border-slate-200/80 text-slate-600'
                    }`}
                  >
                    <strong className="mr-1">{isAnswer ? '○ 正解：' : '× 誤り：'}</strong>
                    {perChoiceExp}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {/* わからない（解答を見る） */}
        {!answered && onGiveUp && (
          <button
            type="button"
            onClick={onGiveUp}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center gap-1.5 transition"
          >
            <HelpCircle className="w-4 h-4 text-slate-400" />
            わからない（解答を見る・不正解として記録）
          </button>
        )}

        {/* 正誤判定＆解説 */}
        {answered && (
          <div
            className={`rounded-xl p-4 border space-y-2 ${
              isCorrect
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-200 text-rose-950'
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-sm">
              {isCorrect ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span className="text-emerald-800">正解！</span>
                </>
              ) : gaveUp ? (
                <>
                  <HelpCircle className="w-5 h-5 text-rose-600" />
                  <span className="text-rose-800">
                    わからない（不正解として記録・正解は {question.answerIndex + 1}番）
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 text-rose-600" />
                  <span className="text-rose-800">
                    不正解（正解は {question.answerIndex + 1}番）
                  </span>
                </>
              )}
            </div>
            <p className="text-[13px] leading-relaxed text-slate-700">
              <strong className="text-slate-800 mr-1">まとめ解説：</strong>
              {question.explanation}
            </p>
            {relatedGuide && onOpenGuide && (
              <button
                type="button"
                onClick={() => onOpenGuide(relatedGuide.id)}
                className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-blue-700 hover:bg-blue-50 transition"
              >
                <BookOpen className="w-3.5 h-3.5" />
                関連テキスト（第{relatedGuide.chapter}章）で確認する
              </button>
            )}
          </div>
        )}

        {/* 自分用メモ */}
        {!isDynamic && (
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor={`memo-${question.id}`}
                className="text-xs font-bold text-slate-600 flex items-center gap-1.5"
              >
                <NotebookPen className="w-3.5 h-3.5 text-slate-500" />
                自分用メモ（自動保存）
              </label>
              {savedNotice && (
                <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-0.5">
                  <Check className="w-3 h-3" />
                  保存済み
                </span>
              )}
            </div>
            <textarea
              id={`memo-${question.id}`}
              rows={2}
              value={draftMemo}
              onChange={(e) => handleMemoChange(e.target.value)}
              placeholder="語呂合わせや引っかかったポイントをメモ..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
            />
          </div>
        )}
      </article>

      {/* AIに質問（解答前からいつでも利用・過去Q&A再確認可） */}
      {onAddAiQaEntry && onDeleteAiQaEntry && (
        <QuestionAiTutor
          question={question}
          selectedChoice={selectedChoice}
          entries={aiQaEntries ?? []}
          onAddEntry={onAddAiQaEntry}
          onDeleteEntry={onDeleteAiQaEntry}
        />
      )}

      {/* 次へボタン */}
      {answered && (
        <button
          type="button"
          onClick={onNext}
          className="w-full min-h-[52px] rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition"
        >
          {nextLabel ?? (currentIndex + 1 < totalCount ? '次の問題へ' : '結果を見る')}
          <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
