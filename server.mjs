// 誰でも大喜利グランプリ v3（本家完全移植版）サーバー
//
// - 画面: 本家 Space の完成ビルド client/dist をそのまま配信する。
//   index.html 配信時にだけ、右下へ小さなバージョン表記を注入する
//   （バンドルファイル自体は改変しない）。
// - RPC: 本家クライアントの契約どおり POST /actions {action, args} を受け、
//   成功時は {data}、失敗時は {error} を返す。
// - ゲームロジック: 本家 server/src/actions.ts をそのままバンドルした
//   server-bundle/actions.js を実行する。ホスト依存（DB/blob/推論/特権実行）
//   だけ lib/ctx.mjs の自前実装に差し替えてある。
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync, createReadStream } from "node:fs";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { Actions } from "./server-bundle/actions.js";
import { createCtx } from "./lib/ctx.mjs";
import { sttAvailable, ttsAvailable } from "./lib/audio.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const VERSION = process.env.OOGIRI_VERSION || "v3.4";
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || "127.0.0.1";
const PUBLIC_DIR = join(root, "public");
const DATA_DIR = process.env.OOGIRI_DATA_DIR || join(root, "data");

const { ctx, blobs } = createCtx({ dataDir: DATA_DIR });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".webm": "audio/webm",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

// ---- index.html（バージョン表記を配信時に注入） ----
function buildIndexHtml() {
  const raw = readFileSync(join(PUBLIC_DIR, "index.html"), "utf8");
  const badge =
    `<div id="oogiri-version" aria-hidden="true" style="position:fixed;right:8px;bottom:8px;z-index:2147483647;` +
    `font:11px/1.5 system-ui,sans-serif;color:rgba(0,0,0,.55);background:rgba(255,255,255,.65);` +
    `padding:1px 7px;border-radius:999px;pointer-events:none;">${VERSION}</div>`;
  if (raw.includes("</body>")) return raw.replace("</body>", `${badge}</body>`);
  return raw + badge;
}
let indexHtml = buildIndexHtml();

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
  });
  res.end(body);
}

function serveFile(req, res, filePath) {
  const stat = statSync(filePath);
  const type = MIME[extname(filePath).toLowerCase()] || "application/octet-stream";
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      const start = m[1] ? Number(m[1]) : 0;
      const end = m[2] ? Number(m[2]) : stat.size - 1;
      if (start <= end && start < stat.size) {
        res.writeHead(206, {
          "content-type": type,
          "content-length": end - start + 1,
          "content-range": `bytes ${start}-${end}/${stat.size}`,
          "accept-ranges": "bytes",
        });
        createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }
  res.writeHead(200, {
    "content-type": type,
    "content-length": stat.size,
    "accept-ranges": "bytes",
  });
  createReadStream(filePath).pipe(res);
}

function safeJoin(base, urlPath) {
  const p = resolve(base, `.${urlPath}`);
  if (p !== base && !p.startsWith(base + sep)) return null;
  return p;
}

// ---- RPC ----
async function handleAction(req, res) {
  let body = "";
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8 * 1024 * 1024) {
      sendJson(res, 413, { error: "リクエストが大きすぎます" });
      req.destroy();
      return;
    }
    body += chunk;
  }
  let parsed;
  try {
    parsed = JSON.parse(body || "{}");
  } catch {
    sendJson(res, 400, { error: "JSONの形式が正しくありません" });
    return;
  }
  const actionName = parsed?.action;
  const def = typeof actionName === "string" ? Actions[actionName] : undefined;
  if (!def || typeof def.handler !== "function") {
    sendJson(res, 404, { error: `unknown action: ${String(actionName)}` });
    return;
  }
  let args;
  try {
    args = def.request ? def.request.parse(parsed.args ?? {}) : (parsed.args ?? {});
  } catch (e) {
    sendJson(res, 400, {
      error: `action ${actionName} の引数が正しくありません: ${e.message}`.slice(0, 500),
    });
    return;
  }
  try {
    const result = await def.handler(ctx, args);
    if (def.response) {
      try {
        const validated = def.response.parse(result);
        sendJson(res, 200, { data: validated });
        return;
      } catch (e) {
        // 本家ハーネスとの差異をログに残しつつ、生の結果を返す（可用性優先）。
        console.error(`[actions] response validation failed for ${actionName}: ${e.message}`);
      }
    }
    sendJson(res, 200, { data: result });
  } catch (e) {
    console.error(`[actions] ${actionName} threw:`, e);
    sendJson(res, 500, { error: e instanceof Error ? e.message : String(e) });
  }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    const path = decodeURIComponent(url.pathname);

    if (req.method === "POST" && path === "/actions") {
      await handleAction(req, res);
      return;
    }
    if (req.method === "GET" && path === "/healthz") {
      sendJson(res, 200, {
        ok: true,
        version: VERSION,
        stt: sttAvailable(),
        tts: ttsAvailable(),
      });
      return;
    }
    if (req.method === "GET" && path.startsWith("/blobs/")) {
      const key = path.slice("/blobs/".length);
      const filePath = blobs.pathFor(key);
      if (filePath && existsSync(filePath) && statSync(filePath).isFile()) {
        serveFile(req, res, filePath);
      } else {
        sendJson(res, 404, { error: "blob not found" });
      }
      return;
    }
    if (req.method === "GET" || req.method === "HEAD") {
      if (path === "/" || path === "/index.html") {
        res.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "content-length": Buffer.byteLength(indexHtml),
        });
        res.end(req.method === "HEAD" ? undefined : indexHtml);
        return;
      }
      const filePath = safeJoin(PUBLIC_DIR, path);
      if (filePath && existsSync(filePath) && statSync(filePath).isFile()) {
        serveFile(req, res, filePath);
        return;
      }
      // SPAフォールバック（拡張子なしパスは index.html）
      if (!extname(path)) {
        res.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "content-length": Buffer.byteLength(indexHtml),
        });
        res.end(indexHtml);
        return;
      }
      sendJson(res, 404, { error: "not found" });
      return;
    }
    sendJson(res, 405, { error: "method not allowed" });
  } catch (e) {
    console.error("[server] error:", e);
    if (!res.headersSent) sendJson(res, 500, { error: "internal error" });
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log(
    `oogiri v3 server listening on http://${HOST}:${PORT} (version=${VERSION}, stt=${sttAvailable()}, tts=${ttsAvailable()})`,
  );
});
