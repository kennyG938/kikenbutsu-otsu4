-- 乙4マスター（危険物取扱者 乙種第4類 学習アプリ）
-- Supabase SQL Editor に貼り付けて実行してください。
-- ログイン不要・個人専用のマルチデバイス進捗共有スキーマです。

-- 1. 問題ごとの解答履歴
create table if not exists public.question_records (
  profile_id text not null default 'default',
  question_id text not null,
  attempts integer not null default 0 check (attempts >= 0),
  correct_count integer not null default 0 check (correct_count >= 0),
  last_correct boolean not null default false,
  last_answered_at timestamptz not null default now(),
  primary key (profile_id, question_id)
);

-- 2. 苦手ブックマーク
create table if not exists public.bookmarks (
  profile_id text not null default 'default',
  question_id text not null,
  created_at timestamptz not null default now(),
  primary key (profile_id, question_id)
);

-- 3. 自分用メモ
create table if not exists public.memos (
  profile_id text not null default 'default',
  question_id text not null,
  content text not null,
  updated_at timestamptz not null default now(),
  primary key (profile_id, question_id)
);

-- 4. テキスト単元の読了チェック
create table if not exists public.completed_guides (
  profile_id text not null default 'default',
  guide_id text not null,
  completed_at timestamptz not null default now(),
  primary key (profile_id, guide_id)
);

-- 5. 模擬試験の履歴・スコア・出題ID
create table if not exists public.mock_exam_results (
  id text primary key,
  profile_id text not null default 'default',
  taken_at timestamptz not null default now(),
  passed boolean not null,
  total_correct integer not null,
  total_questions integer not null,
  elapsed_seconds integer,
  subject_scores jsonb not null,
  question_ids text[] not null default '{}'
);

create index if not exists idx_mock_exam_results_profile_taken_at
  on public.mock_exam_results (profile_id, taken_at desc);

-- 6. 要点テキストごとの赤シート単語カスタマイズ
create table if not exists public.guide_red_sheets (
  profile_id text not null default 'default',
  guide_id text not null,
  added_words text[] not null default '{}',
  removed_words text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (profile_id, guide_id)
);

-- 7. 要点テキストのAI質問・回答履歴
create table if not exists public.ai_qa_history (
  id text primary key,
  profile_id text not null default 'default',
  guide_id text not null,
  question text not null,
  answer text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_qa_history_profile_created_at
  on public.ai_qa_history (profile_id, created_at desc);

-- =====================================================================
-- RLS（Row Level Security）設定
-- ※ 個人専用・ログインなし運用のため anon ロールからの読み書きを許可しています。
--    他人に URL や Anon Key を共有する公開運用へ切り替える場合は、
--    Supabase Auth を導入して auth.uid() ベースのポリシーへ変更してください。
-- =====================================================================

alter table public.question_records enable row level security;
alter table public.bookmarks enable row level security;
alter table public.memos enable row level security;
alter table public.completed_guides enable row level security;
alter table public.mock_exam_results enable row level security;
alter table public.guide_red_sheets enable row level security;
alter table public.ai_qa_history enable row level security;

create policy "Allow anon full access on question_records"
  on public.question_records for all to anon
  using (true) with check (true);

create policy "Allow anon full access on bookmarks"
  on public.bookmarks for all to anon
  using (true) with check (true);

create policy "Allow anon full access on memos"
  on public.memos for all to anon
  using (true) with check (true);

create policy "Allow anon full access on completed_guides"
  on public.completed_guides for all to anon
  using (true) with check (true);

create policy "Allow anon full access on mock_exam_results"
  on public.mock_exam_results for all to anon
  using (true) with check (true);

create policy "Allow anon full access on guide_red_sheets"
  on public.guide_red_sheets for all to anon
  using (true) with check (true);

create policy "Allow anon full access on ai_qa_history"
  on public.ai_qa_history for all to anon
  using (true) with check (true);
