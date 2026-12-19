import { ReactNode } from 'react';
import {
  BookmarkCheck,
  BookMarked,
  ClipboardCheck,
  Cloud,
  CloudOff,
  Flame,
  Home,
  Layers,
  RefreshCw,
} from 'lucide-react';
import { AppTab, SyncStatus } from '../types';

interface LayoutProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  weakCount: number;
  title?: string;
  syncStatus: SyncStatus;
  syncError?: string | null;
  onSyncNow?: () => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'ホーム', icon: Home },
  { id: 'study-hub', label: '要点・計算', icon: BookMarked },
  { id: 'subject-study', label: '科目別', icon: Layers },
  { id: 'mock-exam', label: '模擬試験', icon: ClipboardCheck },
  { id: 'weak-review', label: '苦手', icon: BookmarkCheck },
];

export function Layout({
  activeTab,
  onTabChange,
  weakCount,
  title,
  syncStatus,
  syncError,
  onSyncNow,
  children,
}: LayoutProps) {
  const renderSyncBadge = () => {
    if (syncStatus === 'syncing') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
          <RefreshCw className="w-3 h-3 animate-spin" />
          同期中
        </span>
      );
    }
    if (syncStatus === 'synced') {
      return (
        <button
          type="button"
          onClick={onSyncNow}
          title="Supabaseと同期済み（タップで再同期）"
          className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition"
        >
          <Cloud className="w-3 h-3" />
          DB同期済
        </button>
      );
    }
    if (syncStatus === 'error') {
      return (
        <button
          type="button"
          onClick={onSyncNow}
          title={syncError ?? '同期エラー（タップで再試行）'}
          className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition"
        >
          <CloudOff className="w-3 h-3" />
          同期エラー
        </button>
      );
    }
    return (
      <span
        title="Supabase未設定のためlocalStorageに保存中（.env.example参照）"
        className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full bg-slate-100 text-slate-500 border border-slate-200"
      >
        <CloudOff className="w-3 h-3" />
        ローカル
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col">
      {/* 上部ヘッダー */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onTabChange('dashboard')}
            className="flex items-center gap-2 text-left"
          >
            <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-sm">
              <Flame className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-bold leading-tight text-slate-900">乙4マスター</p>
              <p className="text-[11px] leading-tight text-slate-500">危険物取扱者 乙種第4類</p>
            </div>
          </button>
          <div className="flex items-center gap-2">
            {renderSyncBadge()}
            {title && (
              <span className="hidden sm:inline text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                {title}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* メインコンテンツ */}
      <main className="flex-1 max-w-lg w-full mx-auto px-4 pt-4 pb-24">
        {children}
      </main>

      {/* 下部ボトムナビゲーション */}
      <nav
        aria-label="メインナビゲーション"
        className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            const showBadge = id === 'weak-review' && weakCount > 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`relative flex flex-col items-center justify-center py-2.5 min-h-[56px] transition-colors ${
                  isActive ? 'text-blue-600' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <span className="relative">
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
                  {showBadge && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                      {weakCount > 99 ? '99+' : weakCount}
                    </span>
                  )}
                </span>
                <span className={`text-[11px] mt-1 ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {label}
                </span>
                {isActive && (
                  <span className="absolute top-0 inset-x-3 h-0.5 bg-blue-600 rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
