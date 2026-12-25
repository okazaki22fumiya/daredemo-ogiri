// OpenAI 互換スタブによる障害ケース検証（v3.2）
//
// v3.1 本番障害（キーあり環境で OpenAI が失敗すると審査0票・試合が
// 終わらない／AI回答が定型文を連発する）の再現と修正確認のための smoke。
//
// ローカルHTTPサーバーを OpenAI Chat Completions 互換スタブとして立て、
// ゲームサーバーを OPENAI_API_KEY + OPENAI_BASE_URL でスタブへ接続する。
// モードを (a) 正常 (b) HTTP 500 (c) タイムアウト (d) 不正JSON に切り替え、
// 各モードで CPU 戦をプレイして以下を assert する：
//   - 審査員票が毎ラウンド必ず合計3票以上入る
//   - 得点が毎ラウンド付く
//   - 試合が必ず終了する（上限7ラウンド、同点なら引き分け終了）
//   - 障害モードでも AI 回答が同一文を繰り返さない
//
// 使い方: node scripts/smoke-stub.mjs
// 環境変数: SMOKE_STUB_PORT（既定 18793）, SMOKE_KEEP=1 で一時データを残す
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const STUB_PORT = Number(process.env.SMOKE_STUB_PORT || 18793);
const GAME_PORT_BASE = 18811;
const STUB_BASE = `http://127.0.0.1:${STUB_PORT}/v1`;

let passed = 0;
let failed = 0;
const failures = [];
function check(name, cond, detail = "") {
  if (cond) {
    passed += 1;
    console.log(`  PASS ${name}`);
  } else {
    failed += 1;
    failures.push(`${name} ${detail}`);
    console.log(`  FAIL ${name} ${detail}`);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function pollUntil(fn, timeoutMs, intervalMs = 1500) {
  const start = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - start > timeoutMs) return null;
    await sleep(intervalMs);
  }
}

// ---------------------------------------------------------------------------
// OpenAI 互換スタブ
// ---------------------------------------------------------------------------
let stubMode = "ok";
let stubSeq = 0;

function stubPayload(userContent) {
  if (userContent.includes("回答1:")) {
    // 審査員: 3人とも「1番目」を選ぶ（提示順はサーバー側でランダムに
    // 入れ替わるため、票はどちらかに3票入る）
    return {
      judges: [
        { winner: "first", comment: "スタブ審査員、具体性が良かった" },
        { winner: "first", comment: "スタブ審査員、意外性があった" },
        { winner: "first", comment: "スタブ審査員、リズムが良かった" },
      ],
    };
  }
  stubSeq += 1;
  return {
    candidates: [
      {
        style: "言い訳",
        answer: `スタブ回答その${stubSeq}、時計が先に謝ってます`,
        score: 9,
      },
      {
        style: "例え",
        answer: `スタブ候補その${stubSeq}、月曜の朝みたいな顔でした`,
        score: 6,
      },
    ],
  };
}

function stubRespond(res, body) {
  let userContent = "";
  try {
    const parsed = JSON.parse(body || "{}");
    userContent = parsed?.messages?.[1]?.content ?? "";
  } catch {
    userContent = "";
  }
  const payload = stubPayload(userContent);
  res.writeHead(200, { "content-type": "application/json" });
  res.end(
    JSON.stringify({
      id: "chatcmpl-stub",
      object: "chat.completion",
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: JSON.stringify(payload) },
          finish_reason: "stop",
        },
      ],
    }),
  );
}

const stub = createServer((req, res) => {
  req.on("error", () => {});
  res.on("error", () => {});
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    if (stubMode === "http500") {
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: { message: "stub internal error" } }));
      return;
    }
    if (stubMode === "badjson") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          id: "chatcmpl-stub",
          object: "chat.completion",
          choices: [
            {
              index: 0,
              message: { role: "assistant", content: "これはJSONではありません" },
              finish_reason: "stop",
            },
          ],
        }),
      );
      return;
    }
    if (stubMode === "timeout") {
      // クライアント側タイムアウト（審査20秒/回答30秒）より長く遅延させる。
      // クライアントは接続を切るため、応答時はソケット状態を確認する。
      setTimeout(() => {
        try {
          if (!res.destroyed && !res.writableEnded) stubRespond(res, body);
        } catch {
          // 切断済みなら何もしない
        }
      }, 35_000);
      return;
    }
    stubRespond(res, body);
  });
});

// ---------------------------------------------------------------------------
// ゲームサーバーの起動と RPC
// ---------------------------------------------------------------------------
const assets = readdirSync(join(root, "public", "assets"));
const promptMp3Name = assets.find((f) => f.startsWith("aruaru-1-") && f.endsWith(".mp3"));
const promptMp3B64 = readFileSync(join(root, "public", "assets", promptMp3Name)).toString("base64");

const runId = Math.random().toString(36).slice(2, 8);

async function bootGameServer(port) {
  const dataDir = mkdtempSync(join(tmpdir(), "oogiri-v32-stub-"));
  const child = spawn("node", [join(root, "server.mjs")], {
    env: {
      ...process.env,
      PORT: String(port),
      HOST: "127.0.0.1",
      OOGIRI_DATA_DIR: dataDir,
      OOGIRI_DB_PATH: join(dataDir, "stub.sqlite"),
      OPENAI_API_KEY: "sk-stub-test-key",
      OPENAI_BASE_URL: STUB_BASE,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stderr.on("data", (d) => process.stderr.write(`[server] ${d}`));
  const base = `http://127.0.0.1:${port}`;
  const ready = await pollUntil(
    async () => {
      try {
        const r = await fetch(`${base}/healthz`);
        return r.ok ? true : null;
      } catch {
        return null;
      }
    },
    20_000,
    500,
  );
  if (!ready) {
    child.kill("SIGKILL");
    throw new Error(`game server did not start on ${port}`);
  }
  return { child, dataDir, base };
}

function makeRpc(base) {
  return async function rpc(action, args = {}) {
    const res = await fetch(`${base}/actions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, args }),
    });
    const body = await res.json().catch(() => ({}));
    if (body.error) throw new Error(`${action}: ${body.error}`);
    return body.data;
  };
}

// CPU戦を1ラウンド進める。締切まわりの自動進行と競合しても壊れないよう、
// 提出・締切は失敗を許容し、結果フェーズへの到達をポーリングで確認する。
async function playRound(rpc, matchId, playerId, round, timeoutMs) {
  await rpc("claimAnswerHold", { matchId, playerId, stage: "recording" }).catch(() => {});
  await rpc("prepareCpuAnswer", { matchId, playerId }).catch(() => {});
  await rpc("submitAnswer", {
    matchId,
    playerId,
    text: `人間のテスト回答ラウンド${round}です`,
    audioBase64: promptMp3B64,
    audioMimeType: "audio/mpeg",
    audioDurationMs: 3000,
  }).catch(() => {});
  const voting = await pollUntil(async () => {
    const v = await rpc("getMatch", { matchId, playerId });
    return v.match && ["voting", "judging", "round_result", "finished"].includes(v.match.phase)
      ? v
      : null;
  }, timeoutMs);
  if (!voting) return null;
  if (voting.match.phase === "voting") {
    await rpc("finalizeRound", { matchId, playerId }).catch(() => {});
  }
  const result = await pollUntil(async () => {
    const v = await rpc("getMatch", { matchId, playerId });
    return v.match && (v.match.phase === "round_result" || v.match.phase === "finished")
      ? v
      : null;
  }, timeoutMs);
  return result;
}

async function playMatch(rpc, playerId, { maxRounds, roundTimeoutMs }) {
  await rpc("getLobby", {
    playerId,
    name: "スタブ検証",
    region: "大阪",
    playerSecret: `secret-${runId}-${playerId}-0123456789`,
  });
  const { matchId } = await rpc("startCpu", { playerId, name: "スタブ検証", region: "大阪" });
  const rounds = [];
  let finalView = null;
  for (let round = 1; round <= maxRounds; round += 1) {
    const view = await playRound(rpc, matchId, playerId, round, roundTimeoutMs);
    if (!view) break;
    finalView = view;
    const rec = view.rounds?.[view.rounds.length - 1];
    if (rec) rounds.push(rec);
    if (view.match.phase === "finished") break;
    await rpc("nextRound", { matchId, playerId }).catch(() => {});
    const next = await pollUntil(async () => {
      const v = await rpc("getMatch", { matchId, playerId });
      return v.match && (v.match.phase === "answering" || v.match.phase === "finished") ? v : null;
    }, roundTimeoutMs);
    if (!next || next.match.phase === "finished") {
      finalView = next ?? finalView;
      break;
    }
  }
  return { rounds, finalView };
}

function assertRoundBasics(label, rounds) {
  check(`${label}: ラウンド記録が取れている`, rounds.length >= 1, `rounds=${rounds.length}`);
  for (const [i, r] of rounds.entries()) {
    check(
      `${label}: R${i + 1} 審査員票が合計3票以上`,
      r.judgeVotesA + r.judgeVotesB >= 3,
      `A=${r.judgeVotesA} B=${r.judgeVotesB}`,
    );
    check(
      `${label}: R${i + 1} 得点が付いている`,
      r.pointsA + r.pointsB >= 3,
      `A=${r.pointsA} B=${r.pointsB}`,
    );
  }
}

async function runMode(mode, port, opts) {
  console.log(`== stub mode: ${mode} ==`);
  stubMode = mode;
  const { child, dataDir, base } = await bootGameServer(port);
  try {
    const rpc = makeRpc(base);
    const playerId = `stub-${runId}-${mode}`;
    const { rounds, finalView } = await playMatch(rpc, playerId, opts);
    assertRoundBasics(mode, rounds);
    return { rounds, finalView };
  } finally {
    child.kill("SIGTERM");
    if (!process.env.SMOKE_KEEP) rmSync(dataDir, { recursive: true, force: true });
  }
}

async function main() {
  await new Promise((r) => stub.listen(STUB_PORT, "127.0.0.1", r));
  try {
    // (a) 正常: スタブの生成がそのまま使われ、得点で決着する
    const ok = await runMode("ok", GAME_PORT_BASE, { maxRounds: 7, roundTimeoutMs: 60_000 });
    check(
      "ok: AI回答がスタブ生成そのもの（OpenAI経路の実走）",
      (ok.rounds[0]?.answerB ?? "").includes("スタブ回答"),
      ok.rounds[0]?.answerB ?? "なし",
    );
    check(
      "ok: 試合が終了した",
      ok.finalView?.match?.phase === "finished",
      ok.finalView?.match?.phase,
    );
    check(
      "ok: どちらかが5点到達で決着",
      (ok.finalView?.match?.scoreA ?? 0) >= 5 || (ok.finalView?.match?.scoreB ?? 0) >= 5,
      `A=${ok.finalView?.match?.scoreA} B=${ok.finalView?.match?.scoreB}`,
    );

    // (b) HTTP 500: ローカル受け皿で票・得点・終了を保証し、回答も繰り返さない
    const e500 = await runMode("http500", GAME_PORT_BASE + 1, {
      maxRounds: 7,
      roundTimeoutMs: 60_000,
    });
    check(
      "http500: 試合が終了した（7ラウンド以内）",
      e500.finalView?.match?.phase === "finished",
      e500.finalView?.match?.phase,
    );
    const answers500 = e500.rounds.map((r) => r.answerB);
    check(
      "http500: AI回答が同一文を繰り返していない",
      new Set(answers500).size === answers500.length,
      JSON.stringify(answers500),
    );

    // (d) 不正JSON: 同上
    const bad = await runMode("badjson", GAME_PORT_BASE + 2, {
      maxRounds: 7,
      roundTimeoutMs: 60_000,
    });
    check(
      "badjson: 試合が終了した（7ラウンド以内）",
      bad.finalView?.match?.phase === "finished",
      bad.finalView?.match?.phase,
    );
    const answersBad = bad.rounds.map((r) => r.answerB);
    check(
      "badjson: AI回答が同一文を繰り返していない",
      new Set(answersBad).size === answersBad.length,
      JSON.stringify(answersBad),
    );

    // (c) タイムアウト: 1ラウンドだけでも票と得点が保証される
    // （回答生成 30秒×2試行＋審査 20秒×2試行ぶん待つため長めに取る）
    const to = await runMode("timeout", GAME_PORT_BASE + 3, {
      maxRounds: 1,
      roundTimeoutMs: 300_000,
    });
    check(
      "timeout: 1ラウンドが結果まで到達した",
      to.rounds.length === 1,
      `rounds=${to.rounds.length}`,
    );
  } finally {
    stub.close();
  }

  console.log(`\nSMOKE-STUB RESULT: passed=${passed} failed=${failed}`);
  if (failures.length) console.log("failures:\n- " + failures.join("\n- "));
  return failed === 0 ? 0 : 1;
}

let exitCode = 1;
try {
  exitCode = await main();
} catch (e) {
  console.error("SMOKE-STUB ERROR:", e);
  exitCode = 1;
}
process.exit(exitCode);
