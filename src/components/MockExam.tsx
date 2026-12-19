import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Pause,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  MockExamResult,
  Question,
  QuestionRecord,
  SUBJECT_META,
  SUBJECT_ORDER,
} from '../types';
import {
  EXAM_DURATION_SECONDS,
  formatDuration,
  GeneratedMockExam,
  generateMockExam,
  gradeMockExam,
  isDynamicQuestionId,
  MockExamMode,
  PASSING_THRESHOLD,
} from '../utils/exam';

interface MockExamProps {
  questions: Question[];
  bookmarks: Record<string, boolean>;
  records: Record<string, QuestionRecord>;
  recentMockQuestionIds: string[];
  examCount: number;
  onRecordAnswer: (questionId: string, isCorrect: boolean) => void;
  onToggleBookmark: (questionId: string) => void;
  onSaveResult: (result: MockExamResult, usedQuestionIds: string[]) => void;
}

type ExamPhase = 'intro' | 'running' | 'result';

export function MockExam({
  questions,
  bookmarks,
  records,
  recentMockQuestionIds,
  examCount,
  onRecordAnswer,
  onToggleBookmark,
  onSaveResult,
}: MockExamProps) {
  const [phase, setPhase] = useState<ExamPhase>('intro');
  const [exam, setExam] = useState<GeneratedMockExam | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<MockExamResult | null>(null);
  const [openReviewId, setOpenReviewId] = useState<string | null>(null);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(EXAM_DURATION_SECONDS);
  const [timerPaused, setTimerPaused] = useState(false);
  const [examMode, setExamMode] = useState<MockExamMode>('smart');

  const previewCounts = useMemo(
    () => generateMockExam(questions, recentMockQuestionIds, records, examMode),
    [questions, recentMockQuestionIds, records, examMode]
  );

  const submitExamRef = useRef<() => void>(() => {});

  const startExam = () => {
    const generated = generateMockExam(questions, recentMockQuestionIds, records, examMode);
    setExam(generated);
    setAnswers({});
    setCurrentIndex(0);
    setResult(null);
    setOpenReviewId(null);
    setShowConfirmSubmit(false);
    setRemainingSeconds(EXAM_DURATION_SECONDS);
    setTimerPaused(false);
    setPhase('running');
  };

  const submitExam = useCallback(() => {
    if (!exam) return;
    const elapsed = Math.max(0, EXAM_DURATION_SECONDS - remainingSeconds);
    const graded = gradeMockExam(exam.questions, answers, elapsed);
    for (const q of exam.questions) {
      if (isDynamicQuestionId(q.id)) continue;
      if (answers[q.id] !== undefined) {
        onRecordAnswer(q.id, answers[q.id] === q.answerIndex);
      } else {
        onRecordAnswer(q.id, false);
      }
    }
    onSaveResult(graded, exam.staticQuestionIds);
    setResult(graded);
    setShowConfirmSubmit(false);
    setTimerPaused(false);
    setPhase('result');
  }, [exam, remainingSeconds, answers, onRecordAnswer, onSaveResult]);

  useEffect(() => {
    submitExamRef.current = submitExam;
  }, [submitExam]);

  useEffect(() => {
    if (phase !== 'running' || timerPaused) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          window.setTimeout(() => submitExamRef.current(), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, timerPaused]);

  // 開始前画面
  if (phase === 'intro') {
    return (
      <div className="space-y-4">
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-6 h-6" />
            </span>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                第 {examCount + 1} 回 模擬試験（本番形式）
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                全科目すべて {PASSING_THRESHOLD}% 以上で合格判定
              </p>
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-3.5 space-y-2 border border-slate-200">
            <p className="text-xs font-bold text-slate-700">本番構成と今回の出題数</p>
            <div className="grid grid-cols-3 gap-2">
              {SUBJECT_ORDER.map((id) => (
                <div key={id} className="bg-white rounded-lg border border-slate-200 p-2 text-center">
                  <p className="text-[11px] font-semibold text-slate-600">
                    {SUBJECT_META[id].shortName}
                  </p>
                  <p className="text-base font-bold text-slate-900 mt-0.5">
                    {previewCounts.actualCounts[id]}
                    <span className="text-[10px] text-slate-400 font-normal">
                      /{previewCounts.targetCounts[id]}問
                    </span>
                  </p>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-600 flex items-center justify-between pt-1 border-t border-slate-200/80">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                制限時間：120分（一時停止可）
              </span>
              <span>
                合計 <strong>{previewCounts.totalActual}問</strong>（本番：35問）
              </span>
            </p>
          </div>

          {previewCounts.isFallback && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                現在の収録問題数が本番規定数（35問）未満のため、収録されている問題から可能な上限数（計
                {previewCounts.totalActual}問）をランダム出題します。
              </p>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-700">出題モード</p>
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setExamMode('smart')}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                  examMode === 'smart'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                未解答・誤答優先
              </button>
              <button
                type="button"
                onClick={() => setExamMode('random')}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                  examMode === 'random'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                本番ランダム
              </button>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed bg-blue-50/70 border border-blue-100 rounded-xl p-2.5">
              {examMode === 'smart' ? (
                <>
                  <strong className="text-blue-900">未解答 → 過去の誤答 → 直近未出題</strong>
                  の順で優先出題します。選択肢も毎回シャッフルされ、法令・物理化学の各1問は毎回新規の計算問題を自動生成します。
                </>
              ) : (
                <>
                  直近の模試に出ていない問題からランダムに作成します。選択肢も毎回シャッフルされ、法令・物理化学の各1問は毎回新規の計算問題を自動生成します。
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={startExam}
            className="w-full min-h-[52px] rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold text-sm shadow-sm transition"
          >
            第 {examCount + 1} 回 模擬試験を作成する
          </button>
        </section>
      </div>
    );
  }

  // 受験中画面
  if (phase === 'running' && exam) {
    const q = exam.questions[currentIndex];
    const meta = SUBJECT_META[q.subject];
    const answeredCount = Object.keys(answers).length;
    const isLast = currentIndex + 1 === exam.questions.length;

    return (
      <div className="space-y-4">
        {/* 上部ステータス */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono font-bold text-xs border ${
                  remainingSeconds <= 600
                    ? 'bg-rose-50 text-rose-700 border-rose-300'
                    : timerPaused
                      ? 'bg-amber-50 text-amber-700 border-amber-300'
                      : 'bg-slate-100 text-slate-800 border-slate-200'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {formatDuration(remainingSeconds)}
              </span>
              <button
                type="button"
                onClick={() => setTimerPaused((p) => !p)}
                aria-label={timerPaused ? 'タイマー再開' : 'タイマー一時停止'}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900"
              >
                {timerPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700 text-[11px]">
                {answeredCount}/{exam.questions.length}問
              </span>
              <button
                type="button"
                onClick={() => setShowConfirmSubmit(true)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-white font-bold text-[11px]"
              >
                採点する
              </button>
            </div>
          </div>
          {/* 問題番号ジャンプグリッド */}
          <div className="flex flex-wrap gap-1.5">
            {exam.questions.map((item, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered = answers[item.id] !== undefined;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold border transition ${
                    isCurrent
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : isAnswered
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : 'bg-white text-slate-500 border-slate-200'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* 問題カード */}
        <article className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">
              第 {currentIndex + 1} 問 / {exam.questions.length} 問
            </span>
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${meta.badgeClass}`}>
              {meta.name}
            </span>
          </div>

          <p className="text-[15px] font-bold leading-relaxed text-slate-900">{q.question}</p>

          <div className="space-y-2.5">
            {q.choices.map((choice, idx) => {
              const selected = answers[q.id] === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                  className={`w-full min-h-[52px] px-3.5 py-3 rounded-xl border-2 text-left flex items-center gap-3 transition ${
                    selected
                      ? 'bg-blue-50 border-blue-600 text-blue-950'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-blue-300'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                      selected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="text-sm leading-snug font-medium">{choice}</span>
                </button>
              );
            })}
          </div>
        </article>

        {/* 前後移動 */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="min-h-[48px] rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            <ArrowLeft className="w-4 h-4" />
            前の問題
          </button>
          {!isLast ? (
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.min(exam.questions.length - 1, i + 1))}
              className="min-h-[48px] rounded-xl bg-blue-600 text-white font-bold text-sm flex items-center justify-center gap-1.5"
            >
              次の問題
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowConfirmSubmit(true)}
              className="min-h-[48px] rounded-xl bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-1.5"
            >
              提出して採点
            </button>
          )}
        </div>

        {/* 採点確認 */}
        {showConfirmSubmit && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl">
              <h3 className="text-base font-bold text-slate-900">試験を提出しますか？</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                現在の解答状況：<strong>{answeredCount} / {exam.questions.length} 問</strong>。
                {answeredCount < exam.questions.length && (
                  <span className="block mt-1 text-amber-700 font-semibold">
                    未解答の問題が {exam.questions.length - answeredCount} 問あります（不正解として採点されます）。
                  </span>
                )}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowConfirmSubmit(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
                >
                  戻る
                </button>
                <button
                  type="button"
                  onClick={submitExam}
                  className="min-h-[44px] rounded-xl bg-blue-600 text-xs font-bold text-white"
                >
                  採点する
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 結果画面
  if (phase === 'result' && exam && result) {
    return (
      <div className="space-y-4">
        <section
          className={`rounded-2xl p-5 text-center border-2 space-y-2 ${
            result.passed
              ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
              : 'bg-rose-50 border-rose-400 text-rose-950'
          }`}
        >
          <span
            className={`w-14 h-14 mx-auto rounded-full flex items-center justify-center ${
              result.passed ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
            }`}
          >
            <Award className="w-8 h-8" />
          </span>
          <h1 className="text-2xl font-extrabold">
            {result.passed ? '合格！' : '不合格'}
          </h1>
          <p className="text-sm font-semibold">
            総合 {result.totalCorrect} / {result.totalQuestions} 問正解
            {result.elapsedSeconds !== undefined && (
              <span className="block text-xs font-medium text-slate-600 mt-1">
                所要時間：{formatDuration(result.elapsedSeconds)}
              </span>
            )}
          </p>
          <p className="text-xs text-slate-600">
            {result.passed
              ? '3科目すべてで60%以上の合格基準を達成しました！'
              : 'いずれかの科目が60%未満でした。下の振り返りで復習しましょう。'}
          </p>
        </section>

        {/* 科目別スコア */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3.5 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900">科目別スコア（合格ライン 60%）</h2>
          {SUBJECT_ORDER.map((id) => {
            const s = result.subjectScores[id];
            return (
              <div key={id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800">{SUBJECT_META[id].name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        s.passed
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {s.passed ? '基準達成' : '未達'}
                    </span>
                  </div>
                  <span className="font-bold text-slate-800">
                    {s.correct}/{s.total}問（{s.rate}%）
                  </span>
                </div>
                <div className="relative w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      s.passed ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${s.rate}%` }}
                  />
                  {/* 60%ライン */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-slate-700/70"
                    style={{ left: `${PASSING_THRESHOLD}%` }}
                    title="合格ライン 60%"
                  />
                </div>
              </div>
            );
          })}
        </section>

        {/* 振り返り */}
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-slate-900 px-1">全問振り返り</h2>
          {exam.questions.map((q, idx) => {
            const userAns = answers[q.id];
            const ok = userAns === q.answerIndex;
            const isOpen = openReviewId === q.id;
            const isBookmarked = Boolean(bookmarks[q.id]);

            return (
              <div
                key={q.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenReviewId(isOpen ? null : q.id)}
                  className="w-full p-3.5 flex items-start gap-2.5 text-left"
                >
                  {ok ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="text-[11px] font-bold text-slate-500">第{idx + 1}問</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          SUBJECT_META[q.subject].badgeClass
                        }`}
                      >
                        {SUBJECT_META[q.subject].shortName}
                      </span>
                      {isDynamicQuestionId(q.id) && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                          自動生成計算
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-slate-800 line-clamp-2">
                      {q.question}
                    </p>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                  )}
                </button>

                {isOpen && (
                  <div className="px-3.5 pb-4 pt-1 border-t border-slate-100 space-y-2.5 text-xs">
                    <p className="text-slate-600">
                      あなたの解答：
                      <strong className={ok ? 'text-emerald-700' : 'text-rose-700'}>
                        {userAns !== undefined ? `${userAns + 1}. ${q.choices[userAns]}` : '未解答'}
                      </strong>
                    </p>
                    <p className="text-slate-600">
                      正解：
                      <strong className="text-emerald-700">
                        {q.answerIndex + 1}. {q.choices[q.answerIndex]}
                      </strong>
                    </p>
                    <div className="bg-slate-50 rounded-xl p-3 text-slate-700 leading-relaxed">
                      <strong className="text-slate-800 mr-1">まとめ解説：</strong>
                      {q.explanation}
                    </div>
                    {q.choiceExplanations && q.choiceExplanations.length === q.choices.length && (
                      <div className="space-y-1.5 pt-1">
                        <p className="text-[11px] font-bold text-slate-600">全選択肢の解説</p>
                        {q.choices.map((cText, cIdx) => {
                          const isAns = cIdx === q.answerIndex;
                          const isUser = cIdx === userAns;
                          return (
                            <div
                              key={cIdx}
                              className={`rounded-lg p-2 border text-[11px] leading-relaxed ${
                                isAns
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                                  : isUser
                                    ? 'bg-rose-50 border-rose-200 text-rose-950'
                                    : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              <p className="font-bold">
                                {isAns ? '○' : '×'} {cIdx + 1}. {cText}
                              </p>
                              <p className="mt-0.5 text-slate-600">{q.choiceExplanations![cIdx]}</p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {!isDynamicQuestionId(q.id) && (
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(q.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold ${
                          isBookmarked
                            ? 'bg-amber-50 border-amber-300 text-amber-700'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <Bookmark
                          className="w-3.5 h-3.5"
                          fill={isBookmarked ? 'currentColor' : 'none'}
                        />
                        {isBookmarked ? '苦手ブックマーク済み' : '苦手リストに追加'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <button
          type="button"
          onClick={startExam}
          className="w-full min-h-[52px] rounded-2xl bg-blue-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm"
        >
          <RotateCcw className="w-4 h-4" />
          もう一度模擬試験を受ける
        </button>
      </div>
    );
  }

  return null;
}
