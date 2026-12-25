// DB層: node:sqlite + drizzle-orm/sqlite-proxy
// 本家は ctx.db() が返す drizzle(bun:sqlite) を使っていた。ここでは
// drizzle のクエリビルダはそのままに、実行ドライバだけ sqlite-proxy 経由で
// node:sqlite (DatabaseSync) に差し替える。テーブル定義は本家 schema.ts 由来。
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { readdirSync, readFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export function openDatabase(dbPath) {
  mkdirSync(dirname(dbPath), { recursive: true });
  const raw = new DatabaseSync(dbPath);
  raw.exec("PRAGMA journal_mode = WAL;");
  raw.exec("PRAGMA busy_timeout = 5000;");
  applyMigrations(raw);
  return raw;
}

function applyMigrations(raw) {
  raw.exec(
    "CREATE TABLE IF NOT EXISTS __v3_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)",
  );
  const applied = new Set(
    raw.prepare("SELECT name FROM __v3_migrations").all().map((r) => r.name),
  );
  const dir = join(root, "migrations");
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(join(dir, file), "utf8");
    const statements = sql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    raw.exec("BEGIN");
    try {
      for (const stmt of statements) raw.exec(stmt);
      raw
        .prepare("INSERT INTO __v3_migrations (name, applied_at) VALUES (?, ?)")
        .run(file, Date.now());
      raw.exec("COMMIT");
    } catch (e) {
      raw.exec("ROLLBACK");
      throw new Error(`migration ${file} failed: ${e.message}`);
    }
  }
}

/**
 * drizzle(sqlite-proxy) インスタンスを作る。
 * クエリは同期的に DatabaseSync で実行されるため、単一プロセス内では
 * 本家の sqlite と同様に逐次化される。
 */
export function createDrizzle(raw) {
  return drizzle(async (sql, params, method) => {
    const stmt = raw.prepare(sql);
    if (method === "run") {
      stmt.run(...params);
      return { rows: [] };
    }
    if (typeof stmt.setReturnArrays === "function") stmt.setReturnArrays(true);
    if (method === "get") {
      const row = stmt.get(...params);
      return { rows: row ? [row] : [] };
    }
    // "all" / "values"
    const rows = stmt.all(...params);
    return { rows };
  });
}
