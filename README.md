# 乙4マスター｜危険物取扱者 乙種第4類 学習アプリ

危険物取扱者 乙種第4類（乙4）の合格を目指すモバイルファーストの学習用Webアプリです。
完全版テキスト（全21単元）・赤シート暗記・倍数計算ドリル・問題演習105問・本番形式の35問模擬試験（120分タイマー）を備えています。

## 技術スタック
- React + Vite + TypeScript + Tailwind CSS
- アイコン: `lucide-react`
- データ保存: `localStorage`（ローカル即時反映）＋ Supabase（マルチデバイス進捗同期・ログイン不要構成）
- ホスティング: Vercel（GitHub連携）

## ローカル開発手順
```bash
npm install
npm run dev
```

## Supabase セットアップ（マルチデバイス同期）
1. Supabase の **SQL Editor** で `supabase/schema.sql` を実行します。
2. `.env.example` を `.env` にコピーし、以下を設定します（未設定の場合は `localStorage` のみで動作します）。
   ```env
   VITE_SUPABASE_URL=https://xxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   VITE_PROFILE_ID=default
   ```
> ※ ログインなし・個人専用の構成です。URLを他人に公開する場合は Supabase Auth と `auth.uid()` ベースの RLS に切り替えてください。

## GitHub + Vercel デプロイ手順
1. GitHub で新しいリポジトリ（空）を作成し、このプロジェクトをプッシュします。
   ```bash
   git remote add origin <GitHubリポジトリURL>
   git push -u origin main
   ```
2. Vercel で「Add New Project」から該当リポジトリを Import します（`vite` / `dist` が自動認識されます）。
3. **Environment Variables** に `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` / `VITE_PROFILE_ID` を登録して **Deploy** します。
4. 以降は `main` ブランチへ `git push` するたびに自動デプロイされます。
