import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AiQaEntry, Question, SUBJECT_META } from '../types';
import { formatDateTime } from '../utils/exam';

const PRE_ANSWER_PROMPTS = [
  '用語の意味を教えて',
  '解くためのヒントを教えて（答えは伏せて）',
  'この分野の重要ポイントは？',
  '選択肢のポイントを整理して',
];

const POST_ANSWER_PROMPTS = [
  'もっとわかりやすく噛み砕いて',
  '他の選択肢との違いを整理して',
  '覚えやすい語呂合わせを作って',
  '似たひっかけパターンを教えて',
];

function buildQuestionContext(question: Question, selectedChoice: number | null): string {
  const lines: string[] = [];
  lines.push(`問題: ${question.question}`);
  lines.push('選択肢:');

  if (selectedChoice === null) {
    question.choices.forEach((c, idx) => {
      lines.push(`  ${idx + 1}. ${c}`);
    });
    lines.push(
      '\n※ユーザーはまだ解答前です。用語の意味や考え方のヒントを中心に説明し、ユーザーが明示的に答えを求めない限り正解番号は伏せてください。'
    );
    return lines.join('\n');
  }

  question.choices.forEach((c, idx) => {
    const mark = idx === question.answerIndex ? '【正解】' : '【誤答】';
    const exp = question.choiceExplanations?.[idx];
    lines.push(`  ${idx + 1}. ${mark} ${c}${exp ? `（解説: ${exp}）` : ''}`);
  });
  lines.push(`正解番号: ${question.answerIndex + 1}`);
  lines.push(
    `ユーザーの解答: ${
      selectedChoice === -1
        ? 'わからない（スキップ）'
        : `${selectedChoice + 1}. ${question.choices[selectedChoice] ?? ''}`
    }`
  );
  lines.push(`まとめ解説: ${question.explanation}`);
  return lines.join('\n');
}

export function QuestionAiTutor({
  question,
  selectedChoice,
  entries,
  onAddEntry,
  onDeleteEntry,
}: {
  question: Question;
  selectedChoice: number | null;
  entries: AiQaEntry[];
  onAddEntry: (questionText: string, answerText: string) => void;
  onDeleteEntry: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subjectName = SUBJECT_META[question.subject].name;
  const quickPrompts = selectedChoice === null ? PRE_ANSWER_PROMPTS : POST_ANSWER_PROMPTS;
  const guideContext = useMemo(
    () => buildQuestionContext(question, selectedChoice),
    [question, selectedChoice]
  );

  const orderedEntries = useMemo(
    () => [...entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [entries]
  );

  // 問題が変わったら入力中状態とエラーをリセット
  useEffect(() => {
    setPendingQuestion(null);
    setInput('');
    setError(null);
    setLoading(false);
  }, [question.id]);

  const askQuestion = async (rawQuestion: string) => {
    const qText = rawQuestion.trim();
    if (!qText || loading) return;

    const historyToSend = orderedEntries.slice(-3).flatMap((e) => [
      { role: 'user' as const, content: e.question },
      { role: 'assistant' as const, content: e.answer },
    ]);

    setPendingQuestion(qText);
    setInput('');
    setError(null);
    setLoading(true);
    setExpanded(true);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guideTitle: `問題演習（${subjectName}）`,
          subjectName,
          guideContext,
          question: qText,
          history: historyToSend,
        }),
      });

      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          res.status === 404
            ? 'AI API（/api/ask）が見つかりません。ローカル確認時は vercel dev を使うか、Vercel にデプロイしてご利用ください。'
            : `AI応答の取得に失敗しました（HTTP ${res.status}）`
        );
      }

      const data = (await res.json()) as { answer?: string; error?: string };
      if (!res.ok || !data.answer) {
        throw new Error(data.error || `AI応答の取得に失敗しました（HTTP ${res.status}）`);
      }

      onAddEntry(qText, data.answer);
      setPendingQuestion(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '通信エラーが発生しました。';
      setError(msg);
      setPendingQuestion(null);
      setInput(qText);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-indigo-200 shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left bg-indigo-50/70 hover:bg-indigo-50 transition"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-bold text-indigo-950">この問題をAIに質問（Gemini）</p>
              {entries.length > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-600 text-white">
                  保存済 {entries.length}
                </span>
              )}
            </div>
            <p className="text-[11px] text-indigo-700 truncate">
              {selectedChoice === null
                ? '解答前でもヒントや用語の意味を質問・過去履歴を確認できます'
                : '選択肢の違いや語呂合わせをその場で質問できます'}
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-indigo-600 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-indigo-600 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="p-4 space-y-3 border-t border-indigo-100">
          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={loading}
                onClick={() => void askQuestion(prompt)}
                className="px-2.5 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[11px] font-bold text-indigo-800 disabled:opacity-50 transition"
              >
                {prompt}
              </button>
            ))}
          </div>

          {(orderedEntries.length > 0 || pendingQuestion) && (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {orderedEntries.map((entry) => (
                <div key={entry.id} className="space-y-1.5">
                  <div className="flex justify-end">
                    <div className="max-w-[90%] rounded-2xl rounded-br-sm px-3.5 py-2 text-xs leading-relaxed bg-indigo-600 text-white whitespace-pre-wrap">
                      {entry.question}
                    </div>
                  </div>
                  <div className="flex justify-start">
                    <div className="max-w-[95%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs leading-relaxed bg-slate-100 text-slate-800 border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80">
                        <span className="text-[10px] font-medium text-slate-500">
                          {formatDateTime(entry.createdAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          aria-label="この質問と回答を削除"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] font-bold transition"
                        >
                          <Trash2 className="w-3 h-3" />
                          削除
                        </button>
                      </div>
                      <p className="whitespace-pre-wrap">{entry.answer}</p>
                    </div>
                  </div>
                </div>
              ))}

              {pendingQuestion && (
                <div className="space-y-1.5">
                  <div className="flex justify-end">
                    <div className="max-w-[90%] rounded-2xl rounded-br-sm px-3.5 py-2 text-xs leading-relaxed bg-indigo-600 text-white whitespace-pre-wrap">
                      {pendingQuestion}
                    </div>
                  </div>
                  <div className="flex justify-start">
                    <div className="rounded-2xl rounded-bl-sm px-3.5 py-2.5 bg-slate-100 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                      AIが回答を作成中...
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <p className="text-[11px] leading-relaxed font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askQuestion(input);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              placeholder="例：なぜこの選択肢が間違いなの？"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="質問を送信"
              className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40 shrink-0 transition"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
