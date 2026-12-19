import { useState } from 'react';
import {
  Award,
  BookMarked,
  BookmarkCheck,
  Calculator,
  ChevronRight,
  ClipboardCheck,
  Layers,
  RotateCcw,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  AppTab,
  MockExamResult,
  StudyHubMode,
  SUBJECT_META,
  SUBJECT_ORDER,
  SubjectId,
  SubjectStats,
} from '../types';
import { formatDateTime } from '../utils/exam';

interface DashboardProps {
  subjectStats: Record<SubjectId, SubjectStats>;
  totalAttempts: number;
  overallAccuracy: number | null;
  totalQuestionsCount: number;
  answeredUniqueCount: number;
  masteredCount: number;
  masteredRate: number;
  latestMockExam: MockExamResult | null;
  weakCount: number;
  wrongCount: number;
  bookmarkedCount: number;
  guidesCompletedCount: number;
  guidesTotalCount: number;
  onNavigate: (tab: AppTab) => void;
  onOpenStudyHub: (mode: StudyHubMode) => void;
  onResetAll: () => void;
}

export function Dashboard({
  subjectStats,
  totalAttempts,
  overallAccuracy,
  totalQuestionsCount,
  answeredUniqueCount,
  masteredCount,
  masteredRate,
  latestMockExam,
  weakCount,
  wrongCount,
  bookmarkedCount,
  guidesCompletedCount,
  guidesTotalCount,
  onNavigate,
  onOpenStudyHub,
  onResetAll,
}: DashboardProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-5">
      {/* サマリーカード */}
      <section className="bg-gradient-to-br from-blue-600 to-slate-800 rounded-2xl p-5 text-white shadow-sm space-y-4">
        <div>
          <p className="text-xs font-medium text-blue-100 mb-1">学習サマリー</p>
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs text-blue-100">総解答数</p>
              <p className="text-3xl font-bold tracking-tight">
                {totalAttempts}
                <span className="text-sm font-medium text-blue-100 ml-1">問</span>
              </p>
            </div>
            <div className="h-10 w-px bg-white/20" />
            <div className="text-right">
              <p className="text-xs text-blue-100 flex items-center justify-end gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                全体正答率
              </p>
              <p className="text-3xl font-bold tracking-tight">
                {overallAccuracy === null ? '—' : `${overallAccuracy}%`}
              </p>
            </div>
          </div>
        </div>

        <div className="pt-3.5 border-t border-white/20 space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="text-blue-100 font-medium">正解済み（直近正解）</span>
            <span className="font-bold text-white">
              {masteredCount} / {totalQuestionsCount} 問
              <span className="ml-1.5 text-emerald-300 text-sm">({masteredRate}%)</span>
            </span>
          </div>
          <div className="w-full h-2.5 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-400 rounded-full transition-all duration-300"
              style={{ width: `${masteredRate}%` }}
            />
          </div>
          <p className="text-[11px] text-blue-100/90 text-right">
            演習済み {answeredUniqueCount} / {totalQuestionsCount} 問
          </p>
        </div>
      </section>

      {/* 科目別進捗・正答率 */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Target className="w-4 h-4 text-blue-600" />
            科目別の正答率・進捗
          </h2>
          <span className="text-[11px] text-slate-500">合格ライン 60%</span>
        </div>

        <div className="space-y-3.5">
          {SUBJECT_ORDER.map((subjectId) => {
            const meta = SUBJECT_META[subjectId];
            const stats = subjectStats[subjectId];
            return (
              <div key={subjectId} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${meta.badgeClass}`}>
                      {meta.name}
                    </span>
                    <span className="text-xs text-slate-500">
                      {stats.answeredUnique}/{stats.totalQuestions}問 演習済
                    </span>
                  </div>
                  <span className="text-sm font-bold text-slate-800">
                    正答率 {stats.accuracyRate === null ? '—' : `${stats.accuracyRate}%`}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                    style={{ width: `${stats.progressRate}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 直近の模擬試験結果 */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-blue-600" />
            直近の模擬試験結果
          </h2>
          {latestMockExam && (
            <span className="text-[11px] text-slate-500">
              {formatDateTime(latestMockExam.takenAt)}
            </span>
          )}
        </div>

        {latestMockExam ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    latestMockExam.passed
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {latestMockExam.passed ? '合格判定' : '不合格'}
                </span>
                <span className="text-sm font-bold text-slate-800">
                  {latestMockExam.totalCorrect} / {latestMockExam.totalQuestions} 問正解
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('mock-exam')}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                再受験
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SUBJECT_ORDER.map((id) => {
                const s = latestMockExam.subjectScores[id];
                return (
                  <div
                    key={id}
                    className={`rounded-xl p-2 text-center border ${
                      s.passed
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-rose-50/70 border-rose-200'
                    }`}
                  >
                    <p className="text-[11px] text-slate-600 font-medium">
                      {SUBJECT_META[id].shortName}
                    </p>
                    <p
                      className={`text-base font-bold ${
                        s.passed ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {s.rate}%
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {s.correct}/{s.total}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 py-1">
            <p className="text-xs text-slate-500 leading-relaxed">
              まだ受験履歴がありません。本番基準（各科目60%以上）で実力を試してみましょう。
            </p>
            <button
              type="button"
              onClick={() => onNavigate('mock-exam')}
              className="shrink-0 px-3 py-2 rounded-xl bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100 transition-colors"
            >
              挑戦する
            </button>
          </div>
        )}
      </section>

      {/* 学習メニュー導線 */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-900 px-1">学習モード</h2>

        <button
          type="button"
          onClick={() => onNavigate('subject-study')}
          className="w-full bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-4 flex items-center gap-3.5 text-left shadow-xs active:scale-[0.99] transition"
        >
          <span className="w-11 h-11 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-slate-900">科目別学習</p>
            <p className="text-xs text-slate-500 mt-0.5">1問ずつ即時判定・解説・メモ保存</p>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('mock-exam')}
          className="w-full bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-4 flex items-center gap-3.5 text-left shadow-xs active:scale-[0.99] transition"
        >
          <span className="w-11 h-11 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-slate-900">模擬試験（本番形式）</p>
            <p className="text-xs text-slate-500 mt-0.5">全35問構成・各科目60%以上で合格判定</p>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('weak-review')}
          className="w-full bg-white border border-slate-200 hover:border-amber-300 rounded-2xl p-4 flex items-center gap-3.5 text-left shadow-xs active:scale-[0.99] transition"
        >
          <span className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <BookmarkCheck className="w-5 h-5" />
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-slate-900">苦手復習</p>
              {weakCount > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  {weakCount}問
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              誤答 {wrongCount}問・ブックマーク {bookmarkedCount}問
            </p>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onOpenStudyHub('guide')}
            className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-3.5 text-left shadow-xs active:scale-[0.99] transition"
          >
            <span className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center mb-2">
              <BookMarked className="w-4.5 h-4.5" />
            </span>
            <p className="text-sm font-bold text-slate-900">完全版テキスト</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              読了 {guidesCompletedCount}/{guidesTotalCount} 単元
            </p>
          </button>

          <button
            type="button"
            onClick={() => onOpenStudyHub('drill')}
            className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-3.5 text-left shadow-xs active:scale-[0.99] transition"
          >
            <span className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-2">
              <Calculator className="w-4.5 h-4.5" />
            </span>
            <p className="text-sm font-bold text-slate-900">倍数計算ドリル</p>
            <p className="text-[11px] text-slate-500 mt-0.5">指定数量を自動出題</p>
          </button>
        </div>
      </section>

      {/* 学習データリセット */}
      <section className="pt-2">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="w-full py-2.5 text-xs font-medium text-slate-400 hover:text-rose-600 flex items-center justify-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            学習履歴をリセット
          </button>
        ) : (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-3">
            <p className="text-xs font-semibold text-rose-800">
              解答履歴・ブックマーク・メモ・模擬試験結果をすべて削除しますか？この操作は取り消せません。
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="py-2.5 rounded-xl bg-rose-600 text-xs font-bold text-white"
              >
                リセット実行
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
