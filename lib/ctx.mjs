// ctx: 本家 actions が期待するホスト環境（@hatch の Ctx）の自前実装。
//   ctx.db()              -> drizzle(sqlite-proxy -> node:sqlite)
//   ctx.blobs.put/getUrl  -> ローカルファイル保存
//   ctx.inference.complete-> OpenAI API or ローカルフォールバック
//   ctx.executePrivileged -> whisper / piper の直接実行
//   ctx.invalidateQueries -> 本家ではクライアント再取得の通知。単体配信では不要
import { join } from "node:path";
import { openDatabase, createDrizzle } from "./db.mjs";
import { createBlobs } from "./blobs.mjs";
import { transcribeAudio, synthesizeSpeech } from "./audio.mjs";
import { inferenceComplete, inferenceCompleteLocal } from "./inference.mjs";

export function createCtx({ dataDir }) {
  const dbPath = process.env.OOGIRI_DB_PATH || join(dataDir, "oogiri.sqlite");
  const raw = openDatabase(dbPath);
  const drizzleDb = createDrizzle(raw);
  const blobs = createBlobs(join(dataDir, "blobs"));

  const ctx = {
    db: () => drizzleDb,
    blobs: {
      put: (key, bytes, opts) => blobs.put(key, bytes, opts),
      getUrl: (key) => blobs.getUrl(key),
    },
    inference: {
      complete: (prompt, opts) => inferenceComplete(prompt, opts),
      // ローカル経路の強制（v3.2）: OpenAI障害時の受け皿として actions が使う
      completeLocal: (prompt, opts) => inferenceCompleteLocal(prompt, opts),
    },
    executePrivileged: async (contract, args) => {
      const name = contract?.__privilegedName;
      if (name === "transcribeAudio") return transcribeAudio(args);
      if (name === "synthesizeSpeech") return synthesizeSpeech(args);
      throw new Error(`unknown privileged contract: ${String(name)}`);
    },
    invalidateQueries: () => {},
  };

  return { ctx, rawDb: raw, blobs };
}
