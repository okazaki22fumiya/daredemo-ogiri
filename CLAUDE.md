# 誰でも大喜利グランプリ（スタンドアロン本番コード）

知らない人同士が声だけで大喜利対戦する参加型サービスの本番コード。現在 v3.4 が https://daredemo-ogiri.com で稼働中（Xserver VPS、/srv/oogiri-v34、systemd: oogiri-v34、ポート8085）。

## 構成
- `server.mjs` — Node製サーバー本体（静的配信・RPC・STT/TTS連携・バージョン定義 `VERSION`）
- `src-original/` — 本家 actions.ts / schema.ts（ゲームロジックの原典）
- `server-bundle/actions.js` — src-original をビルドしたサーバー実行バンドル（`build.mjs`、Bun使用）
- `lib/` `shims/` — DB・音声・推論まわりと @hatch 依存のシム
- `migrations/` — SQLiteマイグレーション
- `public/` — クライアント（ビルド済みバンドル `assets/index-*.js` / CSS、index.html、広告用静的ページ ad-*.html、ads.txt 等）
- `scripts/smoke-v34.mjs` — 総合スモークテスト（専用ポートで自前起動し全フロー検証）

## ローカル実行
```
npm install --no-save --no-audit --no-fund drizzle-orm@0.45.2 zod@4.4.3
node server.mjs   # PORT / HOST / OOGIRI_DATA_DIR を環境変数で指定
node scripts/smoke-v34.mjs   # 全項目 PASS が必須ゲート
```

## リポジトリに含まれないもの
- `.env`（OpenAI APIキー等。本番サーバーのみに存在）
- `node_modules/`、`data/`（SQLite・対戦データ）
- 音声・画像アセット実物（public/assets の mp3/jpg/webp）と vendor-stt / vendor-tts のバイナリ・モデル（whisper 182MB 等、GitHub上限超過のため）。実物はリリース用 tar（Google Drive）と本番サーバーにある。

## 守ること
- **広告タグ（忍者AdMax）は document.write 方式**。React 側から動的 script 注入すると無効化されて広告が出なくなる（v3.3で実際に発生）。現行は ad-*.html を iframe で埋め込む方式。戻さないこと。
- バージョンを上げる時は `server.mjs` の VERSION 既定値と smoke のバージョン表記チェックを一緒に更新する。
- 本番適用は「パッケージ化→VPS上で smoke 全PASS→データ引き継ぎ→nginx切替」の順。**deploy-v3.sh の再実行は禁止**（node_modules が消えて起動失敗する）。
- 「完成」と言うのは、本番環境で実機フルマッチ（開始→回答→審査→得点→試合終了）を通してから。
- 仕様の要点：お題1,080問（写真86問・出現率50%）、回答60秒、審査員5人（不足時AI等で3人判定）、先に5点で優勝、広告は自分の試合数3戦ごと＋観戦・審査は3試合ごと＋ホーム下部バナー常時。
