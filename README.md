# 誰でも大喜利グランプリ v3（本家完全移植版）

Muse Space 版（本家）の**完成ビルドとサーバーロジックをそのまま**単体サーバーで
動かす移植版。従来のスタンドアロン版（近似再現）とは違い、画面・演出・音声・
ゲームルールはすべて本家のものを使う。

## 何が本家と同じで、何が違うか

| 部分 | 実装 |
|---|---|
| 画面（HTML/JS/CSS） | 本家 `client/dist`（2026-12-20 03:46 ビルド、JS: index-c2yw3bba.js）を**無改変で配信** |
| お題読み上げ音声 | dist 資産内の本家原音 MP3 222本 |
| 写真お題 | dist 資産内の本家写真 10点 |
| ゲームロジック | 本家 `server/src/actions.ts` をそのまま Bun でバンドル（`server-bundle/actions.js`）。フェーズ遷移・制限時間・採点・審査員・観客投票・倉庫・通報/ブロック等は本家コードそのもの |
| DB スキーマ | 本家 drizzle マイグレーション 12本（0001〜0012）をそのまま適用 |
| RPC 形式 | 本家クライアント契約どおり `POST /actions {action, args}` → `{data}` / `{error}` |
| DB 実行 | node:sqlite（Node 組み込み）+ drizzle の sqlite-proxy ドライバに差し替え |
| blob 保存 | ローカルファイル（`data/blobs/`）+ `/blobs/<key>` 配信に差し替え |
| 文字起こし | 本家の whisper-cli + ggml-small-q5_1.bin を同梱し直接実行（本家と同一方式） |
| AI芸人の声 | 本家の piper-plus + つくよみちゃんモデルを同梱し直接実行（本家と同一パラメータ） |
| AI芸人の回答文・AI審査員の判定 | 本家はホスト LLM（ctx.inference）。単体では代替（下記「未移植/代替した点」参照） |
| バージョン表示 | index.html 配信時に右下へ小さく `v3.0` を注入（バンドル自体は無改変） |

## 前提（VPS）

- **Node.js 22.5 以上**（node:sqlite が必要。24 LTS 推奨）
- **glibc 2.38 以上**（同梱の whisper-cli / piper-plus の要求。Ubuntu 24.04 は可、
  **Ubuntu 22.04（glibc 2.35）では起動しない**ので注意）
- **ffmpeg / ffprobe**（rubberband フィルタ入り。Ubuntu の ffmpeg パッケージで可）
- libgomp1 / libstdc++6（通常は導入済み）
- ディスク: パッケージ展開後 約 450MB + data（DB・音声 blob が増える）
- メモリ: whisper 同時実行は重い（モデル約 460MB）。2GB 構成では同時対戦数を
  絞る前提が安全

## 配置手順

```bash
tar xzf oogiri-v3.tar.gz -C /srv/oogiri-v3   # 等、任意の場所へ展開
cd /srv/oogiri-v3
# 疎通確認
GET /healthz で {"stt":true,"tts":true} になることを確認する
```

起動:

```bash
PORT=8080 HOST=127.0.0.1 node server.mjs
```

systemd の例:

```ini
[Unit]
Description=Oogiri v3
After=network.target

[Service]
WorkingDirectory=/srv/oogiri-v3
ExecStart=/usr/bin/node server.mjs
Environment=PORT=8080
Environment=HOST=127.0.0.1
# AI芸人・AI審査員をLLM生成にしたい場合のみ（任意）
# Environment=OPENAI_API_KEY=sk-...
# Environment=OPENAI_MODEL=gpt-4o-mini
Restart=always
User=oogiri

[Install]
WantedBy=multi-user.target
```

nginx は既存どおり `127.0.0.1:8080` へ reverse proxy する。
初回起動時に `data/oogiri.sqlite` が作られ、本家マイグレーションが自動適用される。

## 環境変数

| 変数 | 既定値 | 用途 |
|---|---|---|
| `PORT` / `HOST` | 8080 / 127.0.0.1 | 待ち受け |
| `OOGIRI_VERSION` | v3.0 | 画面右下のバージョン表記 |
| `OOGIRI_DATA_DIR` | `./data` | DB と blob の置き場 |
| `OOGIRI_DB_PATH` | `$OOGIRI_DATA_DIR/oogiri.sqlite` | DB ファイル |
| `OOGIRI_STT_DIR` | `./vendor-stt` | whisper-cli とモデルの置き場 |
| `OOGIRI_TTS_DIR` | `./vendor-tts` | piper-plus 一式の置き場 |
| `OPENAI_API_KEY` | （なし） | 設定すると AI芸人の回答生成と AI審査員の判定に OpenAI API を使う |
| `OPENAI_MODEL` | gpt-4o-mini | 上記のモデル |
| `FFMPEG_PATH` / `FFPROBE_PATH` | ffmpeg / ffprobe | バイナリのパス |

## 検証

```bash
node scripts/smoke-v3.mjs
```

一時 DB で起動し、静的配信・CPU戦（STT 実動作込み）・合言葉部屋・AI同士戦・
ランダムマッチ・通報/ブロック・大喜利倉庫・エラー形式まで通す（全64項目）。

## 未移植 / 代替した点（正直な一覧）

1. **AI芸人の回答文と AI審査員の判定（ctx.inference）**
   本家は Muse ホストの LLM が生成していた。単体サーバーには同等のホストが
   ないため:
   - `OPENAI_API_KEY` がある場合: OpenAI Chat Completions（JSON モード）で
     本家と同じプロンプト・同じ zod スキーマ検証を通す。
   - 無い場合: ローカルフォールバック（AI芸人=型テンプレート15種からの生成、
     AI審査員=文章特徴スコア+乱数）。**本家のような LLM 生成ではないため、
     回答の面白さ・判定の質は本家に劣る。** 本番では API キーの設定を推奨。
   なお本家コード側にもフォールバックがあり、推論が失敗しても対戦は止まらない。
2. **ctx.invalidateQueries** は no-op。本家ではクライアント再取得の通知だが、
   クライアントはポーリングで状態を取るため単体配信では不要。
3. **レスポンスの zod 検証**: 本家ハーネス相当として検証し、失敗した場合は
   ログに残して生の結果を返す（可用性優先）。スモーク範囲では失敗ゼロ。
4. **プレイヤー識別**: 本家と同じくクライアント生成の playerId + ハッシュ照合
   （playerSecret はクライアント側 localStorage 由来）。本家の DB に入っていた
   既存プレイヤーの秘密情報は持ち込んでいない（新規 DB から開始）。
5. 音声まわり（whisper / piper の引数・後処理フィルタ・ラウドネス）は本家
   `server/src/privileged.ts` と同一。配置パスだけ環境変数に置き換えた。
6. お題読み上げは dist 資産の原音 MP3 をそのまま使うため、本家と同一の声。

## 構成

```
server.mjs            HTTPサーバー（静的配信 / /actions RPC / /blobs 配信）
server-bundle/        本家 actions.ts のバンドル（Bun で生成、再生成は build.mjs）
src-original/         本家 server/src のコピー（actions.ts / schema.ts、参照用）
migrations/           本家 drizzle マイグレーション 12本
lib/                  自前ホスト実装（db / blobs / ctx / audio / inference）
public/               本家 client/dist のコピー（無改変）
vendor-stt/           whisper-cli + ggml-small-q5_1.bin（約184MB）
vendor-tts/           piper-plus + つくよみちゃんモデル等（約162MB）
scripts/smoke-v3.mjs  総合スモークテスト
shims/                ビルド時の @hatch 依存差し替え（実行時には使わない）
build.mjs             server-bundle の再生成（要 Bun。通常は不要）
```
