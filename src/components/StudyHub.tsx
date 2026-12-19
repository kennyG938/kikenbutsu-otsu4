import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Circle,
  Eye,
  EyeOff,
  HelpCircle,
  Lightbulb,
  MessageSquareText,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  AiQaEntry,
  GuideRedSheetConfig,
  Question,
  StudyGuideSection,
  StudyGuideTable,
  StudyHubMode,
  SUBJECT_META,
  SUBJECT_ORDER,
  SubjectId,
} from '../types';
import { formatDateTime } from '../utils/exam';
import {
  formatMultiple,
  generateMultipleProblem,
  MultipleDrillProblem,
  SUBSTANCE_MASTER,
} from '../utils/designatedQuantity';
import {
  generatePhysicsCalcDrill,
  PHYSICS_FORMULAS,
  PhysicsCalcDrillProblem,
} from '../utils/physicsCalc';
import { GuideAiTutor } from './GuideAiTutor';
import { DrillAiTutor } from './DrillAiTutor';

interface StudyHubProps {
  guides: StudyGuideSection[];
  questions: Question[];
  completedGuides: Record<string, boolean>;
  onToggleGuideCompleted: (guideId: string) => void;
  redSheetConfigs: Record<string, GuideRedSheetConfig>;
  onUpdateRedSheetConfig: (guideId: string, config: GuideRedSheetConfig) => void;
  aiQaHistory: AiQaEntry[];
  onAddAiQaEntry: (guideId: string, question: string, answer: string) => void;
  onDeleteAiQaEntry: (id: string) => void;
  mode: StudyHubMode;
  onModeChange: (mode: StudyHubMode) => void;
  onPracticeSubject: (subject: SubjectId) => void;
  onPracticeGuide: (guideId: string) => void;
  initialGuideId?: string | null;
  onClearInitialGuide?: () => void;
}

const EMPTY_RED_SHEET: GuideRedSheetConfig = { added: [], removed: [] };

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractPresetWords(guide: StudyGuideSection): string[] {
  const words: string[] = [];
  const collect = (text: string) => {
    const matches = text.match(/\{\{([^}]+)\}\}/g);
    if (!matches) return;
    for (const m of matches) {
      words.push(m.slice(2, -2));
    }
  };
  for (const p of guide.points) collect(p);
  if (guide.table) {
    for (const row of guide.table.rows) {
      for (const cell of row) collect(cell);
    }
  }
  if (guide.subsections) {
    for (const sub of guide.subsections) {
      for (const p of sub.points) collect(p);
      if (sub.table) {
        for (const row of sub.table.rows) {
          for (const cell of row) collect(cell);
        }
      }
    }
  }
  return Array.from(new Set(words));
}

function renderCustomMaskedSegment(
  segment: string,
  addedWords: string[],
  redSheet: boolean,
  revealedKeys: Set<string>,
  keyPrefix: string,
  onToggleKey: (key: string) => void
) {
  if (addedWords.length === 0) return segment;
  const sorted = [...addedWords].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`(${sorted.map(escapeRegExp).join('|')})`, 'g');
  const pieces = segment.split(pattern);
  const addedSet = new Set(addedWords);
  return pieces.map((piece, idx) => {
    if (addedSet.has(piece)) {
      const tokenKey = `${keyPrefix}-a-${idx}`;
      const isHidden = redSheet && !revealedKeys.has(tokenKey);
      return (
        <button
          key={tokenKey}
          type="button"
          onClick={() => {
            if (redSheet) onToggleKey(tokenKey);
          }}
          className={`inline-block px-1.5 py-0.5 mx-0.5 rounded font-bold transition ${
            isHidden
              ? 'bg-rose-500 text-transparent select-none cursor-pointer'
              : redSheet
                ? 'bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer'
                : 'text-rose-700 bg-rose-50/70'
          }`}
        >
          {piece}
        </button>
      );
    }
    return <span key={`${keyPrefix}-t-${idx}`}>{piece}</span>;
  });
}

/** `{{重要語句}}` およびユーザー追加・除外設定を赤シート対応テキストに変換する */
function MaskedText({
  text,
  redSheet,
  revealedKeys,
  keyPrefix,
  onToggleKey,
  redSheetConfig = EMPTY_RED_SHEET,
}: {
  text: string;
  redSheet: boolean;
  revealedKeys: Set<string>;
  keyPrefix: string;
  onToggleKey: (key: string) => void;
  redSheetConfig?: GuideRedSheetConfig;
}) {
  const removedSet = new Set(redSheetConfig.removed);
  const parts = text.split(/(\{\{[^}]+\}\})/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('{{') && part.endsWith('}}')) {
          const content = part.slice(2, -2);
          if (removedSet.has(content)) {
            return (
              <span key={`${keyPrefix}-r-${idx}`}>
                {renderCustomMaskedSegment(
                  content,
                  redSheetConfig.added,
                  redSheet,
                  revealedKeys,
                  `${keyPrefix}-r-${idx}`,
                  onToggleKey
                )}
              </span>
            );
          }
          const tokenKey = `${keyPrefix}-${idx}`;
          const isHidden = redSheet && !revealedKeys.has(tokenKey);
          return (
            <button
              key={tokenKey}
              type="button"
              onClick={() => {
                if (redSheet) onToggleKey(tokenKey);
              }}
              className={`inline-block px-1.5 py-0.5 mx-0.5 rounded font-bold transition ${
                isHidden
                  ? 'bg-rose-500 text-transparent select-none cursor-pointer'
                  : redSheet
                    ? 'bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer'
                    : 'text-rose-700 bg-rose-50/70'
              }`}
            >
              {content}
            </button>
          );
        }
        return (
          <span key={`${keyPrefix}-p-${idx}`}>
            {renderCustomMaskedSegment(
              part,
              redSheetConfig.added,
              redSheet,
              revealedKeys,
              `${keyPrefix}-p-${idx}`,
              onToggleKey
            )}
          </span>
        );
      })}
    </>
  );
}

function GuideTableView({
  table,
  redSheet,
  revealedKeys,
  keyPrefix,
  onToggleKey,
  redSheetConfig,
}: {
  table: StudyGuideTable;
  redSheet: boolean;
  revealedKeys: Set<string>;
  keyPrefix: string;
  onToggleKey: (key: string) => void;
  redSheetConfig: GuideRedSheetConfig;
}) {
  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="bg-slate-100 text-slate-700">
            {table.headers.map((h, i) => (
              <th
                key={i}
                className="border border-slate-200 px-2.5 py-2 text-left font-bold whitespace-nowrap"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rIdx) => (
            <tr key={rIdx} className="even:bg-slate-50/60">
              {row.map((cell, cIdx) => (
                <td key={cIdx} className="border border-slate-200 px-2.5 py-2 text-slate-700">
                  <MaskedText
                    text={cell}
                    redSheet={redSheet}
                    revealedKeys={revealedKeys}
                    keyPrefix={`${keyPrefix}-t-${rIdx}-${cIdx}`}
                    onToggleKey={onToggleKey}
                    redSheetConfig={redSheetConfig}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StudyHub({
  guides,
  questions,
  completedGuides,
  onToggleGuideCompleted,
  redSheetConfigs,
  onUpdateRedSheetConfig,
  aiQaHistory,
  onAddAiQaEntry,
  onDeleteAiQaEntry,
  mode,
  onModeChange,
  onPracticeSubject,
  onPracticeGuide,
  initialGuideId,
  onClearInitialGuide,
}: StudyHubProps) {
  return (
    <div className="space-y-4">
      {/* セグメント切替 */}
      <div className="grid grid-cols-2 gap-1.5 bg-slate-200/80 p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => onModeChange('guide')}
          className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            mode === 'guide' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <BookMarked className="w-4 h-4" />
          完全版テキスト
        </button>
        <button
          type="button"
          onClick={() => onModeChange('drill')}
          className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            mode === 'drill' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Calculator className="w-4 h-4" />
          計算ドリル
        </button>
      </div>

      {mode === 'guide' ? (
        <StudyGuideView
          guides={guides}
          questions={questions}
          completedGuides={completedGuides}
          onToggleGuideCompleted={onToggleGuideCompleted}
          redSheetConfigs={redSheetConfigs}
          onUpdateRedSheetConfig={onUpdateRedSheetConfig}
          aiQaHistory={aiQaHistory}
          onAddAiQaEntry={onAddAiQaEntry}
          onDeleteAiQaEntry={onDeleteAiQaEntry}
          onPracticeSubject={onPracticeSubject}
          onPracticeGuide={onPracticeGuide}
          initialGuideId={initialGuideId}
          onClearInitialGuide={onClearInitialGuide}
        />
      ) : (
        <CalcDrillHub
          aiQaHistory={aiQaHistory}
          onAddAiQaEntry={onAddAiQaEntry}
          onDeleteAiQaEntry={onDeleteAiQaEntry}
        />
      )}
    </div>
  );
}

function guideMatchesQuery(guide: StudyGuideSection, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystacks: string[] = [guide.title, guide.summary, ...guide.points];
  if (guide.examTip) haystacks.push(guide.examTip);
  if (guide.table) {
    haystacks.push(...guide.table.headers, ...guide.table.rows.flat());
  }
  if (guide.subsections) {
    for (const sub of guide.subsections) {
      haystacks.push(sub.heading, ...sub.points);
      if (sub.table) {
        haystacks.push(...sub.table.headers, ...sub.table.rows.flat());
      }
    }
  }
  return haystacks.some((text) => text.replace(/\{\{|\}\}/g, '').toLowerCase().includes(q));
}

function StudyGuideView({
  guides,
  questions,
  completedGuides,
  onToggleGuideCompleted,
  redSheetConfigs,
  onUpdateRedSheetConfig,
  aiQaHistory,
  onAddAiQaEntry,
  onDeleteAiQaEntry,
  onPracticeSubject,
  onPracticeGuide,
  initialGuideId,
  onClearInitialGuide,
}: {
  guides: StudyGuideSection[];
  questions: Question[];
  completedGuides: Record<string, boolean>;
  onToggleGuideCompleted: (guideId: string) => void;
  redSheetConfigs: Record<string, GuideRedSheetConfig>;
  onUpdateRedSheetConfig: (guideId: string, config: GuideRedSheetConfig) => void;
  aiQaHistory: AiQaEntry[];
  onAddAiQaEntry: (guideId: string, question: string, answer: string) => void;
  onDeleteAiQaEntry: (id: string) => void;
  onPracticeSubject: (subject: SubjectId) => void;
  onPracticeGuide: (guideId: string) => void;
  initialGuideId?: string | null;
  onClearInitialGuide?: () => void;
}) {
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('law');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeGuideId, setActiveGuideId] = useState<string | null>(null);
  const [redSheet, setRedSheet] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(new Set());
  const [editingRedSheet, setEditingRedSheet] = useState(false);
  const [newWord, setNewWord] = useState('');
  const [editorNotice, setEditorNotice] = useState<string | null>(null);
  const [showAllQa, setShowAllQa] = useState(false);
  const [openQaId, setOpenQaId] = useState<string | null>(null);
  const [selectedSnippet, setSelectedSnippet] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 2200);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  useEffect(() => {
    if (!activeGuideId) {
      setSelectedSnippet('');
      return;
    }
    const handleSelectionChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const text = sel.toString().trim();
      if (!text) return;
      const anchorNode = sel.anchorNode;
      if (articleRef.current && anchorNode && articleRef.current.contains(anchorNode)) {
        if (text.length <= 40) {
          setSelectedSnippet(text);
        }
      }
    };
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, [activeGuideId]);

  useEffect(() => {
    if (!initialGuideId) return;
    const found = guides.find((g) => g.id === initialGuideId);
    if (found) {
      setSelectedSubject(found.subject);
      setActiveGuideId(found.id);
      setRevealedKeys(new Set());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    onClearInitialGuide?.();
  }, [initialGuideId, guides, onClearInitialGuide]);

  const activeGuide = useMemo(
    () => (activeGuideId ? guides.find((g) => g.id === activeGuideId) ?? null : null),
    [activeGuideId, guides]
  );

  const sameSubjectGuides = useMemo(
    () =>
      activeGuide
        ? guides
            .filter((g) => g.subject === activeGuide.subject)
            .sort((a, b) => a.chapter - b.chapter)
        : [],
    [activeGuide, guides]
  );

  const activeIndexInSubject = activeGuide
    ? sameSubjectGuides.findIndex((g) => g.id === activeGuide.id)
    : -1;
  const prevGuide = activeIndexInSubject > 0 ? sameSubjectGuides[activeIndexInSubject - 1] : null;
  const nextGuide =
    activeIndexInSubject >= 0 && activeIndexInSubject + 1 < sameSubjectGuides.length
      ? sameSubjectGuides[activeIndexInSubject + 1]
      : null;

  const isSearching = searchQuery.trim().length > 0;

  const visibleGuides = useMemo(() => {
    if (isSearching) {
      return guides.filter((g) => guideMatchesQuery(g, searchQuery));
    }
    return guides
      .filter((g) => g.subject === selectedSubject)
      .sort((a, b) => a.chapter - b.chapter);
  }, [guides, isSearching, searchQuery, selectedSubject]);

  const subjectGuidesAll = useMemo(
    () => guides.filter((g) => g.subject === selectedSubject),
    [guides, selectedSubject]
  );
  const subjectDoneCount = subjectGuidesAll.filter((g) => completedGuides[g.id]).length;
  const subjectProgress =
    subjectGuidesAll.length > 0
      ? Math.round((subjectDoneCount / subjectGuidesAll.length) * 100)
      : 0;

  const totalDoneCount = guides.filter((g) => completedGuides[g.id]).length;

  const toggleKey = (key: string) => {
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const openGuide = (guideId: string) => {
    setActiveGuideId(guideId);
    setRevealedKeys(new Set());
    setEditingRedSheet(false);
    setNewWord('');
    setEditorNotice(null);
    setSelectedSnippet('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleRedSheet = () => {
    setRedSheet((prev) => !prev);
    setRevealedKeys(new Set());
  };

  // 単元リーダー画面
  if (activeGuide) {
    const meta = SUBJECT_META[activeGuide.subject];
    const isCompleted = Boolean(completedGuides[activeGuide.id]);
    const currentConfig = redSheetConfigs[activeGuide.id] ?? EMPTY_RED_SHEET;
    const presetWords = extractPresetWords(activeGuide);
    const hasCustom = currentConfig.added.length > 0 || currentConfig.removed.length > 0;

    const addWordToRedSheet = (rawWord: string) => {
      const word = rawWord.trim();
      if (!word) {
        setEditorNotice('追加する単語を入力してください。');
        return;
      }
      if (presetWords.includes(word)) {
        if (currentConfig.removed.includes(word)) {
          onUpdateRedSheetConfig(activeGuide.id, {
            added: currentConfig.added,
            removed: currentConfig.removed.filter((w) => w !== word),
          });
          setEditorNotice(`「${word}」を赤シート対象に戻しました。`);
        } else {
          setEditorNotice(`「${word}」はすでに赤シート対象です。`);
        }
        setNewWord('');
        return;
      }
      if (currentConfig.added.includes(word)) {
        setEditorNotice(`「${word}」はすでに追加済みです。`);
        setNewWord('');
        return;
      }
      onUpdateRedSheetConfig(activeGuide.id, {
        added: [...currentConfig.added, word],
        removed: currentConfig.removed,
      });
      setNewWord('');
      setEditorNotice(`「${word}」を追加しました。`);
      setToastMessage(`「${word}」を赤シートに追加しました`);
      setSelectedSnippet('');
      window.getSelection()?.removeAllRanges();
    };

    const removeAddedWord = (word: string) => {
      onUpdateRedSheetConfig(activeGuide.id, {
        added: currentConfig.added.filter((w) => w !== word),
        removed: currentConfig.removed,
      });
    };

    const togglePresetWord = (word: string) => {
      const isRemoved = currentConfig.removed.includes(word);
      onUpdateRedSheetConfig(activeGuide.id, {
        added: currentConfig.added,
        removed: isRemoved
          ? currentConfig.removed.filter((w) => w !== word)
          : [...currentConfig.removed, word],
      });
    };

    const addSelectedText = () => {
      const selected = window.getSelection()?.toString().trim() || selectedSnippet;
      if (!selected) {
        setEditorNotice('本文の文字を長押し選択してから押してください。');
        return;
      }
      if (selected.length > 40) {
        setEditorNotice('40文字以内で選択してください。');
        return;
      }
      addWordToRedSheet(selected);
    };

    return (
      <div className="space-y-4">
        {/* 上部操作バー */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveGuideId(null)}
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 py-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            目次へ戻る
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setEditingRedSheet((v) => !v);
                setEditorNotice(null);
              }}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition ${
                editingRedSheet
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              単語編集
            </button>
            <button
              type="button"
              onClick={handleToggleRedSheet}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition ${
                redSheet
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {redSheet ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {redSheet ? '赤シート ON' : '赤シート'}
            </button>
          </div>
        </div>

        {/* 赤シート単語編集パネル */}
        {editingRedSheet && (
          <section className="bg-white rounded-2xl border border-rose-200 p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-900">
                この単元の赤シート単語を編集
              </h2>
              {hasCustom && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateRedSheetConfig(activeGuide.id, EMPTY_RED_SHEET);
                    setEditorNotice('初期状態に戻しました。');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600"
                >
                  <RotateCcw className="w-3 h-3" />
                  初期に戻す
                </button>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addWordToRedSheet(newWord);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                placeholder="隠したい単語を入力..."
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                追加
              </button>
            </form>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={addSelectedText}
              className="w-full py-2 px-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 transition truncate"
            >
              {selectedSnippet
                ? `選択中「${selectedSnippet}」を赤シートに追加`
                : '本文で選択中の文字を赤シートに追加'}
            </button>

            {editorNotice && (
              <p className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2.5 py-1.5 rounded-lg">
                {editorNotice}
              </p>
            )}

            {currentConfig.added.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-600">追加した単語（×で削除）</p>
                <div className="flex flex-wrap gap-1.5">
                  {currentConfig.added.map((word) => (
                    <button
                      key={word}
                      type="button"
                      onClick={() => removeAddedWord(word)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-bold"
                    >
                      {word}
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {presetWords.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-600">
                  標準の重要語句（タップで対象 ON/OFF）
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {presetWords.map((word) => {
                    const isExcluded = currentConfig.removed.includes(word);
                    return (
                      <button
                        key={word}
                        type="button"
                        onClick={() => togglePresetWord(word)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                          isExcluded
                            ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {word}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* 単元本文カード */}
        <article
          ref={articleRef}
          className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-5"
        >
          <header className="space-y-2 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${meta.badgeClass}`}>
                {meta.name} 第{activeGuide.chapter}章
              </span>
              {isCompleted && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  読了済
                </span>
              )}
            </div>
            <h1 className="text-lg font-bold text-slate-900 leading-snug">{activeGuide.title}</h1>
            <p className="text-xs text-slate-500 leading-relaxed">{activeGuide.summary}</p>
          </header>

          {/* 導入ポイント */}
          <ul className="space-y-2.5 text-[13px] leading-relaxed text-slate-700">
            {activeGuide.points.map((point, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-2 shrink-0" />
                <div className="flex-1">
                  <MaskedText
                    text={point}
                    redSheet={redSheet}
                    revealedKeys={revealedKeys}
                    keyPrefix={`${activeGuide.id}-p-${idx}`}
                    onToggleKey={toggleKey}
                    redSheetConfig={currentConfig}
                  />
                </div>
              </li>
            ))}
          </ul>

          {/* メイン比較表 */}
          {activeGuide.table && (
            <GuideTableView
              table={activeGuide.table}
              redSheet={redSheet}
              revealedKeys={revealedKeys}
              keyPrefix={activeGuide.id}
              onToggleKey={toggleKey}
              redSheetConfig={currentConfig}
            />
          )}

          {/* サブセクション */}
          {activeGuide.subsections?.map((sub, sIdx) => (
            <section
              key={sIdx}
              className="space-y-2.5 pt-3 border-t border-slate-100"
            >
              <h2 className="text-sm font-bold text-slate-900 border-l-4 border-blue-600 pl-2.5">
                {sub.heading}
              </h2>
              <ul className="space-y-2 text-[13px] leading-relaxed text-slate-700">
                {sub.points.map((point, pIdx) => (
                  <li key={pIdx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-2 shrink-0" />
                    <div className="flex-1">
                      <MaskedText
                        text={point}
                        redSheet={redSheet}
                        revealedKeys={revealedKeys}
                        keyPrefix={`${activeGuide.id}-s${sIdx}-p${pIdx}`}
                        onToggleKey={toggleKey}
                        redSheetConfig={currentConfig}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              {sub.table && (
                <GuideTableView
                  table={sub.table}
                  redSheet={redSheet}
                  revealedKeys={revealedKeys}
                  keyPrefix={`${activeGuide.id}-s${sIdx}`}
                  onToggleKey={toggleKey}
                  redSheetConfig={currentConfig}
                />
              )}
            </section>
          ))}

          {/* 試験の重要ポイント・ひっかけ注意 */}
          {activeGuide.examTip && (
            <aside className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 space-y-1.5">
              <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-amber-600" />
                試験の重要ポイント・ひっかけ注意
              </p>
              <p className="text-xs leading-relaxed text-amber-950">{activeGuide.examTip}</p>
            </aside>
          )}
        </article>

        {/* AIに質問（Gemini） */}
        <GuideAiTutor
          guide={activeGuide}
          entries={aiQaHistory.filter((e) => e.guideId === activeGuide.id)}
          onAddEntry={(q, a) => onAddAiQaEntry(activeGuide.id, q, a)}
          onDeleteEntry={onDeleteAiQaEntry}
        />

        {/* 読了チェックボタン */}
        <button
          type="button"
          onClick={() => onToggleGuideCompleted(activeGuide.id)}
          className={`w-full min-h-[50px] rounded-2xl border-2 font-bold text-sm flex items-center justify-center gap-2 transition ${
            isCompleted
              ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
              : 'bg-white border-slate-300 text-slate-800 hover:border-emerald-400'
          }`}
        >
          {isCompleted ? (
            <>
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              この単元は読了済み（タップで解除）
            </>
          ) : (
            <>
              <Circle className="w-5 h-5 text-slate-400" />
              この単元を理解した（読了チェック）
            </>
          )}
        </button>

        {/* 前後の単元ナビ */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!prevGuide}
            onClick={() => prevGuide && openGuide(prevGuide.id)}
            className="min-h-[48px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-start gap-1.5 disabled:opacity-35"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {prevGuide ? `第${prevGuide.chapter}章へ` : '最初の章'}
            </span>
          </button>
          <button
            type="button"
            disabled={!nextGuide}
            onClick={() => nextGuide && openGuide(nextGuide.id)}
            className="min-h-[48px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-end gap-1.5 disabled:opacity-35"
          >
            <span className="truncate">
              {nextGuide ? `第${nextGuide.chapter}章へ` : '最後の章'}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>

        {/* 関連問題へ */}
        {(() => {
          const guideQuestionCount = questions.filter((q) => q.guideId === activeGuide.id).length;
          return (
            <div className="space-y-2">
              {guideQuestionCount > 0 && (
                <button
                  type="button"
                  onClick={() => onPracticeGuide(activeGuide.id)}
                  className="w-full min-h-[50px] rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition"
                >
                  この単元の確認問題を解く（{guideQuestionCount}問）
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onPracticeSubject(activeGuide.subject)}
                className="w-full min-h-[44px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition"
              >
                「{meta.name}」の全問題を解く
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

        {/* スマホ親指操作用：選択テキストを赤シートに追加するフローティングバー */}
        {selectedSnippet && (
          <div className="fixed bottom-[64px] inset-x-0 z-40 px-4 pointer-events-none">
            <div className="max-w-lg mx-auto bg-slate-900 text-white rounded-2xl shadow-lg p-2.5 flex items-center gap-2 pointer-events-auto border border-slate-700">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={addSelectedText}
                className="flex-1 min-w-0 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold flex items-center justify-center gap-1.5 transition"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="truncate">「{selectedSnippet}」を赤シートに追加</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedSnippet('');
                  window.getSelection()?.removeAllRanges();
                }}
                aria-label="閉じる"
                className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* 追加完了トースト */}
        {toastMessage && !selectedSnippet && (
          <div className="fixed bottom-[72px] inset-x-0 z-40 px-4 pointer-events-none">
            <div className="max-w-sm mx-auto bg-emerald-600 text-white text-xs font-bold text-center py-2.5 px-4 rounded-full shadow-lg">
              {toastMessage}
            </div>
          </div>
        )}
      </div>
    );
  }

  // 目次画面（単元一覧）
  return (
    <div className="space-y-4">
      {/* 進捗＆検索 */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-sm font-bold text-slate-900">完全版テキスト（全{guides.length}単元）</h1>
            <p className="text-[11px] text-slate-500 mt-0.5">
              全単元の読了：{totalDoneCount} / {guides.length} 単元
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
            {guides.length > 0 ? Math.round((totalDoneCount / guides.length) * 100) : 0}%
          </span>
        </div>

        {/* AI質問履歴一覧トグル */}
        <button
          type="button"
          onClick={() => setShowAllQa((v) => !v)}
          className={`w-full py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-between transition ${
            showAllQa
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-indigo-50/70 text-indigo-800 border-indigo-200 hover:bg-indigo-50'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <MessageSquareText className="w-4 h-4" />
            過去のAI質問・回答を確認（{aiQaHistory.length}件）
          </span>
          {showAllQa ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {/* 全単元のAI質問履歴パネル */}
        {showAllQa && (
          <div className="space-y-2 pt-1 border-t border-slate-100">
            {aiQaHistory.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">
                まだ保存されたAI質問履歴はありません。各単元の「この単元をAIに質問」から質問すると自動で保存されます。
              </p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-0.5">
                {aiQaHistory.map((entry) => {
                  const isQuestionEntry = entry.guideId.startsWith('question:');
                  const isDrillLaw = entry.guideId === 'drill:law';
                  const isDrillPhysics = entry.guideId === 'drill:physics';
                  const targetQuestion = isQuestionEntry
                    ? questions.find((q) => `question:${q.id}` === entry.guideId)
                    : undefined;
                  const targetGuide =
                    isQuestionEntry || isDrillLaw || isDrillPhysics
                      ? targetQuestion?.guideId
                        ? guides.find((g) => g.id === targetQuestion.guideId)
                        : undefined
                      : guides.find((g) => g.id === entry.guideId);
                  const isOpen = openQaId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden"
                    >
                      <div className="flex items-start gap-1 pr-2">
                        <button
                          type="button"
                          onClick={() => setOpenQaId(isOpen ? null : entry.id)}
                          className="flex-1 min-w-0 p-3 text-left flex items-start gap-2"
                        >
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isDrillLaw ? (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                                  計算ドリル（法令）
                                </span>
                              ) : isDrillPhysics ? (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">
                                  計算ドリル（物理化学）
                                </span>
                              ) : isQuestionEntry && targetQuestion ? (
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                    SUBJECT_META[targetQuestion.subject].badgeClass
                                  }`}
                                >
                                  問題演習（{SUBJECT_META[targetQuestion.subject].shortName}）
                                </span>
                              ) : targetGuide ? (
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                    SUBJECT_META[targetGuide.subject].badgeClass
                                  }`}
                                >
                                  {SUBJECT_META[targetGuide.subject].shortName} 第{targetGuide.chapter}章
                                </span>
                              ) : null}
                              <span className="text-[10px] text-slate-400">
                                {formatDateTime(entry.createdAt)}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-slate-800 line-clamp-2">
                              Q. {entry.question}
                            </p>
                          </div>
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAiQaEntry(entry.id)}
                          aria-label="この質問と回答を削除"
                          className="mt-2.5 p-2 rounded-lg text-rose-500 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {isOpen && (
                        <div className="px-3 pb-3 pt-2 border-t border-slate-200/80 bg-white space-y-2.5 text-xs">
                          <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                            {entry.answer}
                          </p>
                          <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                            {targetGuide ? (
                              <button
                                type="button"
                                onClick={() => openGuide(targetGuide.id)}
                                className="text-[11px] font-bold text-blue-600 hover:underline"
                              >
                                第{targetGuide.chapter}章を開く →
                              </button>
                            ) : (
                              <span />
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteAiQaEntry(entry.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-600 hover:bg-rose-100 transition"
                            >
                              <Trash2 className="w-3 h-3" />
                              削除
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 横断検索 */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="キーワード検索（例：二硫化炭素、保安距離）"
            className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="検索をクリア"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 科目タブ（検索時は非アクティブ表示） */}
        {!isSearching && (
          <>
            <div className="grid grid-cols-3 gap-1.5">
              {SUBJECT_ORDER.map((id) => {
                const count = guides.filter((g) => g.subject === id).length;
                const done = guides.filter((g) => g.subject === id && completedGuides[g.id]).length;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedSubject(id)}
                    className={`py-2 px-1 rounded-xl border transition text-center ${
                      selectedSubject === id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    <p className="text-xs font-bold leading-tight">{SUBJECT_META[id].shortName}</p>
                    <p
                      className={`text-[10px] mt-0.5 ${
                        selectedSubject === id ? 'text-blue-100' : 'text-slate-400'
                      }`}
                    >
                      {done}/{count}章
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>{SUBJECT_META[selectedSubject].name}の読了進捗</span>
                <span className="font-semibold text-slate-700">
                  {subjectDoneCount} / {subjectGuidesAll.length} 単元（{subjectProgress}%）
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${SUBJECT_META[selectedSubject].barClass}`}
                  style={{ width: `${subjectProgress}%` }}
                />
              </div>
            </div>
          </>
        )}
      </section>

      {/* 単元一覧 */}
      {isSearching && (
        <p className="text-xs text-slate-500 px-1">
          「<strong className="text-slate-800">{searchQuery}</strong>」の検索結果：{visibleGuides.length}件
        </p>
      )}

      {visibleGuides.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          一致する単元が見つかりませんでした。別のキーワードで検索してみてください。
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleGuides.map((guide) => {
            const meta = SUBJECT_META[guide.subject];
            const isCompleted = Boolean(completedGuides[guide.id]);
            return (
              <button
                key={guide.id}
                type="button"
                onClick={() => openGuide(guide.id)}
                className="w-full bg-white rounded-2xl border border-slate-200 hover:border-blue-400 p-4 text-left shadow-xs active:scale-[0.99] transition flex items-start gap-3"
              >
                <span className="mt-0.5 shrink-0">
                  {isCompleted ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-300" />
                  )}
                </span>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${meta.badgeClass}`}>
                      {isSearching ? `${meta.shortName} ` : ''}第{guide.chapter}章
                    </span>
                    {guide.examTip && (
                      <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                        対策メモ付
                      </span>
                    )}
                  </div>
                  <h2 className="text-sm font-bold text-slate-900 leading-snug">{guide.title}</h2>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {guide.summary}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CalcDrillHub({
  aiQaHistory,
  onAddAiQaEntry,
  onDeleteAiQaEntry,
}: {
  aiQaHistory: AiQaEntry[];
  onAddAiQaEntry: (guideId: string, question: string, answer: string) => void;
  onDeleteAiQaEntry: (id: string) => void;
}) {
  const [drillTab, setDrillTab] = useState<'law' | 'physics'>('law');
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
        <button
          type="button"
          onClick={() => setDrillTab('law')}
          className={`py-2 rounded-lg text-xs font-bold transition ${
            drillTab === 'law'
              ? 'bg-white text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-800'
          }`}
        >
          指定数量の倍数（法令）
        </button>
        <button
          type="button"
          onClick={() => setDrillTab('physics')}
          className={`py-2 rounded-lg text-xs font-bold transition ${
            drillTab === 'physics'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-800'
          }`}
        >
          物理・化学の計算
        </button>
      </div>
      {drillTab === 'law' ? (
        <MultipleDrillView
          entries={aiQaHistory.filter((e) => e.guideId === 'drill:law')}
          onAddEntry={(q, a) => onAddAiQaEntry('drill:law', q, a)}
          onDeleteEntry={onDeleteAiQaEntry}
        />
      ) : (
        <PhysicsCalcDrillView
          entries={aiQaHistory.filter((e) => e.guideId === 'drill:physics')}
          onAddEntry={(q, a) => onAddAiQaEntry('drill:physics', q, a)}
          onDeleteEntry={onDeleteAiQaEntry}
        />
      )}
    </div>
  );
}

function PhysicsCalcDrillView({
  entries,
  onAddEntry,
  onDeleteEntry,
}: {
  entries: AiQaEntry[];
  onAddEntry: (question: string, answer: string) => void;
  onDeleteEntry: (id: string) => void;
}) {
  const [problem, setProblem] = useState<PhysicsCalcDrillProblem>(() => generatePhysicsCalcDrill());
  const [selected, setSelected] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [streak, setStreak] = useState(0);
  const [solved, setSolved] = useState(0);
  const [correctTotal, setCorrectTotal] = useState(0);

  const answered = selected !== null;
  const isCorrect = selected === problem.answerIndex;

  const handleSelect = (idx: number) => {
    if (answered) return;
    setSelected(idx);
    setSolved((s) => s + 1);
    if (idx === problem.answerIndex) {
      setCorrectTotal((c) => c + 1);
      setStreak((st) => st + 1);
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    setProblem(generatePhysicsCalcDrill());
    setSelected(null);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs flex items-center justify-between">
        <div>
          <p className="text-xs font-bold text-slate-900">物理・化学 計算ドリル</p>
          <p className="text-[11px] text-slate-500">温度・ボイル・蒸気比重・熱量を自動生成</p>
        </div>
        <div className="flex items-center gap-3 text-right">
          <div>
            <p className="text-[10px] text-slate-400">正答</p>
            <p className="text-sm font-bold text-slate-800">
              {correctTotal}/{solved}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-slate-400">連続正解</p>
            <p className="text-sm font-bold text-indigo-600">{streak}回</p>
          </div>
        </div>
      </div>

      <article className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
        <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-700">
          {problem.categoryLabel}
        </span>
        <p className="text-[15px] font-bold text-slate-900 leading-relaxed">
          {problem.question}
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          {problem.choices.map((choice, idx) => {
            const isSel = selected === idx;
            const isAns = idx === problem.answerIndex;
            let cls =
              'bg-white border-slate-200 text-slate-800 hover:border-indigo-400 hover:bg-indigo-50/40';
            if (answered) {
              if (isAns) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900';
              else if (isSel) cls = 'bg-rose-50 border-rose-500 text-rose-900';
              else cls = 'bg-slate-50 border-slate-200 text-slate-400';
            }
            return (
              <button
                key={idx}
                type="button"
                disabled={answered}
                onClick={() => handleSelect(idx)}
                className={`min-h-[54px] px-2 rounded-xl border-2 font-bold text-sm flex items-center justify-center gap-1.5 transition ${cls}`}
              >
                <span>{choice}</span>
                {answered && isAns && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                {answered && isSel && !isAns && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
              </button>
            );
          })}
        </div>

        {answered && (
          <div
            className={`rounded-xl p-4 border space-y-2 text-xs ${
              isCorrect
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-200 text-rose-950'
            }`}
          >
            <p className="font-bold text-sm">
              {isCorrect ? '正解！' : `不正解（正解は ${problem.choices[problem.answerIndex]}）`}
            </p>
            <p className="text-[11px] font-mono bg-white/70 rounded-lg px-2.5 py-1.5 border border-slate-200/70 text-slate-800">
              公式：{problem.formula}
            </p>
            <p className="text-slate-700 leading-relaxed">{problem.explanation}</p>
          </div>
        )}

        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="w-full py-2 px-3 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-between"
          >
            <span className="flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-slate-500" />
              頻出公式の早見表（ヒント）
            </span>
            {showHint ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showHint && (
            <div className="mt-2 space-y-1.5 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
              {PHYSICS_FORMULAS.map((f) => (
                <div key={f.name} className="flex flex-col border-b border-slate-200/70 pb-1.5 last:border-b-0 last:pb-0">
                  <span className="font-bold text-slate-800">{f.name}</span>
                  <span className="font-mono text-indigo-700">{f.formula}</span>
                  <span className="text-[11px] text-slate-500">{f.note}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </article>

      <DrillAiTutor
        title={`物理・化学の計算（${problem.categoryLabel}）`}
        subjectName="物理・化学"
        problemId={problem.id}
        answered={answered}
        context={[
          `分野: ${problem.categoryLabel}`,
          `問題: ${problem.question}`,
          `選択肢: ${problem.choices.join(' / ')}`,
          answered
            ? `正解: ${problem.choices[problem.answerIndex]}\n公式: ${problem.formula}\n解説: ${problem.explanation}`
            : '※ユーザーはまだ解答前です。答えは伏せて、公式や式の立て方・ヒントを中心に説明してください。',
        ].join('\n')}
        entries={entries}
        onAddEntry={onAddEntry}
        onDeleteEntry={onDeleteEntry}
      />

      {answered && (
        <button
          type="button"
          onClick={handleNext}
          className="w-full min-h-[52px] rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition"
        >
          次の計算問題へ
          <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

function MultipleDrillView({
  entries,
  onAddEntry,
  onDeleteEntry,
}: {
  entries: AiQaEntry[];
  onAddEntry: (question: string, answer: string) => void;
  onDeleteEntry: (id: string) => void;
}) {
  const [problem, setProblem] = useState<MultipleDrillProblem>(() => generateMultipleProblem());
  const [selected, setSelected] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [streak, setStreak] = useState(0);
  const [solved, setSolved] = useState(0);
  const [correctTotal, setCorrectTotal] = useState(0);

  const answered = selected !== null;
  const isCorrect = selected === problem.answer;

  const handleSelect = (choice: number) => {
    if (answered) return;
    setSelected(choice);
    setSolved((s) => s + 1);
    if (choice === problem.answer) {
      setCorrectTotal((c) => c + 1);
      setStreak((st) => st + 1);
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    setProblem(generateMultipleProblem());
    setSelected(null);
  };

  return (
    <div className="space-y-4">
      {/* スコアバー */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs flex items-center justify-between">
        <div>
          <p className="text-xs font-bold text-slate-900">指定数量の倍数計算ドリル</p>
          <p className="text-[11px] text-slate-500">自動生成で何度でも練習できます</p>
        </div>
        <div className="flex items-center gap-3 text-right">
          <div>
            <p className="text-[10px] text-slate-400">正答</p>
            <p className="text-sm font-bold text-slate-800">
              {correctTotal}/{solved}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-slate-400">連続正解</p>
            <p className="text-sm font-bold text-blue-600">{streak}回</p>
          </div>
        </div>
      </div>

      {/* 問題カード */}
      <article className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
        <p className="text-[15px] font-bold text-slate-900 leading-relaxed">
          次の第4類危険物を同一の場所で貯蔵する場合、指定数量の合計は何倍か？
        </p>

        <div className="space-y-2">
          {problem.items.map((item, idx) => (
            <div
              key={idx}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-bold text-slate-800">{item.substance.name}</p>
                <p className="text-[11px] text-slate-500">
                  {item.substance.category}
                  {item.substance.solubility !== '—' ? `（${item.substance.solubility}）` : ''}
                </p>
              </div>
              <span className="text-base font-extrabold text-blue-700">
                {item.amount.toLocaleString()} L
              </span>
            </div>
          ))}
        </div>

        {/* 選択肢 */}
        <div className="grid grid-cols-2 gap-2.5">
          {problem.choices.map((choice) => {
            const isSel = selected === choice;
            const isAns = choice === problem.answer;

            let cls =
              'bg-white border-slate-200 text-slate-800 hover:border-blue-400 hover:bg-blue-50/40';
            if (answered) {
              if (isAns) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900';
              else if (isSel) cls = 'bg-rose-50 border-rose-500 text-rose-900';
              else cls = 'bg-slate-50 border-slate-200 text-slate-400';
            }

            return (
              <button
                key={choice}
                type="button"
                disabled={answered}
                onClick={() => handleSelect(choice)}
                className={`min-h-[54px] rounded-xl border-2 font-bold text-base flex items-center justify-center gap-1.5 transition ${cls}`}
              >
                <span>{formatMultiple(choice)}</span>
                {answered && isAns && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                {answered && isSel && !isAns && <XCircle className="w-4 h-4 text-rose-600" />}
              </button>
            );
          })}
        </div>

        {/* 解説 */}
        {answered && (
          <div
            className={`rounded-xl p-4 border space-y-2.5 text-xs ${
              isCorrect
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-200 text-rose-950'
            }`}
          >
            <p className="font-bold text-sm">
              {isCorrect ? '正解！' : `不正解（正解は ${formatMultiple(problem.answer)}）`}
            </p>
            <div className="space-y-1.5 text-slate-700">
              {problem.items.map((item, idx) => (
                <p key={idx} className="font-mono">
                  ・{item.substance.name}：{item.amount.toLocaleString()}L ÷{' '}
                  {item.substance.designatedQuantity.toLocaleString()}L ={' '}
                  <strong>{item.multiple}倍</strong>
                </p>
              ))}
              <p className="pt-1.5 border-t border-slate-300/60 font-bold text-slate-900">
                合計：{formatMultiple(problem.answer)}（
                {problem.answer >= 1
                  ? '1倍以上のため、許可を受けた製造所等が必要'
                  : '1倍未満のため、少量危険物として市町村条例が適用'}
                ）
              </p>
            </div>
          </div>
        )}

        {/* 早見表ヒント */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="w-full py-2 px-3 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-between"
          >
            <span className="flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-slate-500" />
              指定数量の早見表（ヒント）
            </span>
            {showHint ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showHint && (
            <div className="mt-2 border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="px-2.5 py-1.5 text-left">品名</th>
                    <th className="px-2.5 py-1.5 text-left">区分</th>
                    <th className="px-2.5 py-1.5 text-right">指定数量</th>
                  </tr>
                </thead>
                <tbody>
                  {SUBSTANCE_MASTER.map((s) => (
                    <tr key={s.name} className="border-t border-slate-100">
                      <td className="px-2.5 py-1.5 font-medium text-slate-800">{s.name}</td>
                      <td className="px-2.5 py-1.5 text-slate-500">{s.category}</td>
                      <td className="px-2.5 py-1.5 text-right font-bold text-slate-800">
                        {s.designatedQuantity.toLocaleString()}L
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </article>

      <DrillAiTutor
        title="指定数量の倍数計算ドリル（法令）"
        subjectName="法令"
        problemId={problem.id}
        answered={answered}
        context={[
          '問題: 次の第4類危険物を同一の場所で貯蔵する場合、指定数量の合計は何倍か？',
          ...problem.items.map(
            (item) =>
              `- ${item.substance.name}（${item.substance.category}${
                item.substance.solubility !== '—' ? `・${item.substance.solubility}` : ''
              }）: ${item.amount.toLocaleString()}L`
          ),
          `選択肢: ${problem.choices.map((c) => formatMultiple(c)).join(' / ')}`,
          answered
            ? [
                `正解: ${formatMultiple(problem.answer)}`,
                ...problem.items.map(
                  (item) =>
                    `途中式: ${item.substance.name} ${item.amount.toLocaleString()}L ÷ ${item.substance.designatedQuantity.toLocaleString()}L = ${item.multiple}倍`
                ),
              ].join('\n')
            : '※ユーザーはまだ解答前です。答えの合計倍数は伏せて、各品目の指定数量や計算の立て方を説明してください。',
        ].join('\n')}
        entries={entries}
        onAddEntry={onAddEntry}
        onDeleteEntry={onDeleteEntry}
      />

      {answered && (
        <button
          type="button"
          onClick={handleNext}
          className="w-full min-h-[52px] rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition"
        >
          次の計算問題へ
          <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
