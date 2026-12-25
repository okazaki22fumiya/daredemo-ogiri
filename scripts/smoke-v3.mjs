// v3 総合スモークテスト
// サーバーを一時DB・一時データで起動し、本家クライアントと同じ RPC 契約で
// 主要フローを通す。使い方: node scripts/smoke-v3.mjs
// 環境変数: SMOKE_PORT（既定 18777）, SMOKE_KEEP=1 で一時データを残す
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.SMOKE_PORT || 18777);
const BASE = `http://127.0.0.1:${PORT}`;
const runId = Math.random().toString(36).slice(2, 8);
const pid = (n) => `smoke-${runId}-${n}`;
const SECRET = (n) => `secret-${runId}-${n}-0123456789abcdef`;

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

async function rpc(action, args = {}) {
  const res = await fetch(`${BASE}/actions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, args }),
  });
  const body = await res.json().catch(() => ({}));
  if (body.error) throw new Error(`${action}: ${body.error}`);
  return body.data;
}

async function rpcRaw(action, args = {}) {
  const res = await fetch(`${BASE}/actions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, args }),
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function pollUntil(fn, timeoutMs, intervalMs = 2000) {
  const start = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - start > timeoutMs) return null;
    await sleep(intervalMs);
  }
}

// お題MP3（本家 dist 資産）を回答音声の代わりに使う
const assets = readdirSync(join(root, "public", "assets"));
const promptMp3Name = assets.find((f) => f.startsWith("aruaru-1-") && f.endsWith(".mp3"));
const promptMp3B64 = readFileSync(join(root, "public", "assets", promptMp3Name)).toString("base64");
const photoAsset = assets.find((f) => f.startsWith("photo-") && (f.endsWith(".jpg") || f.endsWith(".webp")));

async function main() {
  // ---------- 静的配信 ----------
  console.log("== static ==");
  const home = await fetch(`${BASE}/`);
  const homeText = await home.text();
  check("GET / 200", home.status === 200);
  check("バージョン表記 v3.0 が注入されている", homeText.includes("v3.0"));
  const jsAsset = assets.find((f) => f.endsWith(".js"));
  const jsRes = await fetch(`${BASE}/assets/${jsAsset}`);
  check(`GET /assets/${jsAsset} 200`, jsRes.status === 200);
  const mp3Res = await fetch(`${BASE}/assets/${promptMp3Name}`);
  check("お題MP3 200 + audio/mpeg", mp3Res.status === 200 && (mp3Res.headers.get("content-type") || "").includes("audio/mpeg"));
  if (photoAsset) {
    const phRes = await fetch(`${BASE}/assets/${photoAsset}`);
    check(`写真資産 ${photoAsset} 200`, phRes.status === 200 && (phRes.headers.get("content-type") || "").startsWith("image/"));
  } else {
    check("写真資産が dist に存在する", false, "photo-* が見つからない");
  }
  const health = await (await fetch(`${BASE}/healthz`)).json();
  check("healthz stt/tts 利用可能", health.stt === true && health.tts === true, JSON.stringify(health));

  // ---------- CPU戦フロー ----------
  console.log("== cpu match ==");
  const p1 = pid("p1");
  const lobby = await rpc("getLobby", { playerId: p1, name: "スモーク太郎", region: "大阪", playerSecret: SECRET("p1") });
  check("getLobby: 自分の戦績が返る", lobby.me.name === "スモーク太郎");
  const { matchId } = await rpc("startCpu", { playerId: p1, name: "スモーク太郎", region: "大阪" });
  check("startCpu: matchId", Number.isInteger(matchId));
  let view = await rpc("getMatch", { matchId, playerId: p1 });
  check("getMatch: answering で開始", view.match?.phase === "answering", view.match?.phase);
  check("getMatch: お題が入っている", typeof view.match?.prompt === "string" && view.match.prompt.length > 0);
  const hold = await rpc("claimAnswerHold", { matchId, playerId: p1, stage: "recording" });
  check("claimAnswerHold ok", hold.ok === true);
  const prep = await rpc("prepareCpuAnswer", { matchId, playerId: p1 });
  check("prepareCpuAnswer ok", prep.ok === true);

  const tr = await rpc("transcribeAnswer", {
    matchId,
    playerId: p1,
    audioBase64: promptMp3B64,
    audioMimeType: "audio/mpeg",
  });
  check("transcribeAnswer: whisperで文字が返る", tr.ok === true && tr.text.length > 0, JSON.stringify(tr).slice(0, 200));

  const sub = await rpc("submitAnswer", {
    matchId,
    playerId: p1,
    text: "",
    audioBase64: promptMp3B64,
    audioMimeType: "audio/mpeg",
    audioDurationMs: 3500,
  });
  check("submitAnswer（サーバーSTT経由）ok", sub.ok === true, JSON.stringify(sub));
  view = await rpc("getMatch", { matchId, playerId: p1 });
  check("提出後に voting へ", view.match?.phase === "voting", view.match?.phase);
  check("自分の回答文が入っている", typeof view.match?.answerA === "string" && view.match.answerA.length > 0);
  check("AI側の回答も確定している", typeof view.match?.answerB === "string" && view.match.answerB.length > 0);
  check("AI音声の blob URL がある", typeof view.match?.audioUrlB === "string" && view.match.audioUrlB.startsWith("/blobs/"), String(view.match?.audioUrlB));
  if (view.match?.audioUrlB) {
    const blobRes = await fetch(`${BASE}${view.match.audioUrlB}`);
    check("AI音声 blob が 200 audio/mpeg", blobRes.status === 200 && (blobRes.headers.get("content-type") || "").includes("audio/mpeg"));
  }
  if (view.match?.audioUrlA) {
    const blobRes = await fetch(`${BASE}${view.match.audioUrlA}`);
    check("自分の音声 blob が 200", blobRes.status === 200);
  }

  const p3 = pid("p3");
  const v1 = await rpc("vote", { matchId, playerId: p3, name: "観客さん", choice: "a" });
  check("観客投票 ok", v1.ok === true && v1.votesA === 1, JSON.stringify(v1));
  const p4 = pid("p4");
  const seat = await rpc("joinJudge", { matchId, playerId: p4, name: "審査員さん" });
  check("joinJudge 席が取れる", seat.ok === true && seat.seat >= 1, JSON.stringify(seat));
  const v2 = await rpc("vote", { matchId, playerId: p4, name: "審査員さん", choice: "b" });
  check("審査員投票 ok", v2.ok === true, JSON.stringify(v2));
  const c1 = await rpc("postComment", { matchId, playerId: p3, name: "観客さん", text: "がんばれー" });
  check("postComment ok", c1.ok === true, JSON.stringify(c1));
  const fin = await rpc("finalizeRound", { matchId, playerId: p1 });
  check("finalizeRound（CPU戦は即締切可）ok", fin.ok === true, JSON.stringify(fin));
  view = await pollUntil(async () => {
    const v = await rpc("getMatch", { matchId, playerId: p1 });
    return v.match && (v.match.phase === "round_result" || v.match.phase === "finished") ? v : null;
  }, 30_000);
  check("round_result へ進む", !!view, view?.match?.phase);
  if (view?.match?.phase === "round_result") {
    check("ラウンド履歴が1件ある", view.rounds.length === 1, String(view.rounds.length));
    const nx = await rpc("nextRound", { matchId, playerId: p1 });
    check("nextRound ok", nx.ok === true);
    view = await rpc("getMatch", { matchId, playerId: p1 });
    check("2ラウンド目 answering", view.match?.phase === "answering" && view.match?.round === 2, `${view.match?.phase}/${view.match?.round}`);
  }
  await rpc("leaveMatch", { matchId, playerId: p1 });
  view = await rpc("getMatch", { matchId, playerId: p1 });
  check("leaveMatch で不戦敗 finished", view.match?.phase === "finished" && view.match?.winnerSide === "b", `${view.match?.phase}/${view.match?.winnerSide}`);

  // ---------- 合言葉部屋 ----------
  console.log("== room match ==");
  const host = pid("host");
  await rpc("getLobby", { playerId: host, name: "司会者", region: "東京", playerSecret: SECRET("host") });
  const room = await rpc("createRoom", { playerId: host, name: "司会者", region: "東京", role: "host" });
  check("createRoom: 4文字コード", typeof room.code === "string" && room.code.length === 4, room.code);
  const pa = pid("pa");
  const pb = pid("pb");
  const j1 = await rpc("joinRoom", { playerId: pa, name: "出場A", code: room.code, role: "player" });
  const j2 = await rpc("joinRoom", { playerId: pb, name: "出場B", code: room.code, role: "player" });
  check("joinRoom 2人とも出場", j1.assignedRole === "player" && j2.assignedRole === "player", JSON.stringify({ j1, j2 }));
  const sm = await rpc("startMatch", { matchId: room.matchId, playerId: host });
  check("startMatch（司会）ok", sm.ok === true, JSON.stringify(sm));
  let rview = await rpc("getMatch", { matchId: room.matchId, playerId: pa });
  check("部屋: answering 開始", rview.match?.phase === "answering", rview.match?.phase);
  const sa = await rpc("submitAnswer", { matchId: room.matchId, playerId: pa, text: "部屋テスト回答Aです", audioBase64: promptMp3B64, audioMimeType: "audio/mpeg", audioDurationMs: 3000 });
  const sb = await rpc("submitAnswer", { matchId: room.matchId, playerId: pb, text: "部屋テスト回答Bです", audioBase64: promptMp3B64, audioMimeType: "audio/mpeg", audioDurationMs: 3000 });
  check("部屋: 両者提出 ok", sa.ok === true && sb.ok === true, JSON.stringify({ sa, sb }));
  rview = await rpc("getMatch", { matchId: room.matchId, playerId: host });
  check("部屋: voting へ", rview.match?.phase === "voting", rview.match?.phase);
  // コメント削除・ミュート（司会権限）
  await rpc("postComment", { matchId: room.matchId, playerId: pa, name: "出場A", text: "コメント失礼します" });
  await sleep(900);
  rview = await rpc("getMatch", { matchId: room.matchId, playerId: host });
  const comment = rview.comments.find((c) => c.text.includes("コメント失礼"));
  check("部屋: コメントが見える", !!comment);
  if (comment) {
    const del = await rpc("deleteComment", { matchId: room.matchId, playerId: host, playerSecret: SECRET("host"), commentId: comment.id });
    check("deleteComment（司会）ok", del.ok === true, JSON.stringify(del));
    const mute = await rpc("mutePlayer", { matchId: room.matchId, playerId: host, playerSecret: SECRET("host"), targetHandle: comment.authorHandle, muted: true });
    check("mutePlayer（司会）ok", mute.ok === true, JSON.stringify(mute));
    const blockedPost = await rpc("postComment", { matchId: room.matchId, playerId: pa, name: "出場A", text: "ミュート中のはず" });
    check("ミュート中は投稿エラー", blockedPost.ok === false && (blockedPost.error || "").includes("制限"), JSON.stringify(blockedPost));
  }
  // 司会の早期締切は発表終了後。ポーリングで待つ
  const finRoom = await pollUntil(async () => {
    const f = await rpc("finalizeRound", { matchId: room.matchId, playerId: host });
    return f.ok ? f : null;
  }, 60_000, 3000);
  check("部屋: finalizeRound（司会）ok", !!finRoom);
  rview = await pollUntil(async () => {
    const v = await rpc("getMatch", { matchId: room.matchId, playerId: host });
    return v.match && (v.match.phase === "round_result" || v.match.phase === "finished") ? v : null;
  }, 30_000);
  check("部屋: round_result へ", !!rview, rview?.match?.phase);

  // ---------- AI同士戦 ----------
  console.log("== ai vs ai ==");
  const pj = pid("pj");
  const { matchId: aiMatchId } = await rpc("startAiVsAi", { playerId: pj, name: "審査する人", region: "京都" });
  let aview = await rpc("getMatch", { matchId: aiMatchId, playerId: pj });
  check("startAiVsAi: 開始者が審査員席1", aview.judges.some((j) => j.isMe && j.seat === 1), JSON.stringify(aview.judges));
  const prepAi = await rpc("prepareCpuAnswer", { matchId: aiMatchId, playerId: pj });
  check("prepareCpuAnswer（AI同士）ok", prepAi.ok === true, JSON.stringify(prepAi));
  aview = await pollUntil(async () => {
    const v = await rpc("getMatch", { matchId: aiMatchId, playerId: pj });
    return v.match?.phase === "voting" ? v : null;
  }, 90_000, 3000);
  check("AI同士: voting へ自動進行", !!aview, aview?.match?.phase);
  if (aview) {
    check("AI同士: 両回答が公開されている", !!aview.match.answerA && !!aview.match.answerB);
    check("AI同士: 両音声URLがある", !!aview.match.audioUrlA && !!aview.match.audioUrlB);
    const jv = await rpc("vote", { matchId: aiMatchId, playerId: pj, name: "審査する人", choice: "a" });
    check("AI同士: 審査員投票 ok", jv.ok === true, JSON.stringify(jv));
  }

  // ---------- ランダムマッチ ----------
  console.log("== random queue ==");
  const q1 = pid("q1");
  const q2 = pid("q2");
  const w1 = await rpc("joinQueue", { playerId: q1, name: "ランダムA" });
  check("joinQueue: 1人目は waiting", w1.status === "waiting", JSON.stringify(w1));
  const w2 = await rpc("joinQueue", { playerId: q2, name: "ランダムB" });
  check("joinQueue: 2人目で matched", w2.status === "matched" && Number.isInteger(w2.matchId), JSON.stringify(w2));
  const qview = await rpc("getMatch", { matchId: w2.matchId, playerId: q1 });
  check("ランダム: q1 からも同じ試合が見える", qview.match?.id === w2.matchId && qview.match?.phase === "answering");
  // 通報・ブロック（本人確認つき）
  await rpc("getLobby", { playerId: q1, name: "ランダムA", playerSecret: SECRET("q1") });
  const oppHandle = qview.match?.opponentHandle;
  check("相手ハンドルが返る", typeof oppHandle === "string" && oppHandle.length >= 8);
  if (oppHandle) {
    const rep = await rpc("reportPlayer", { playerId: q1, playerSecret: SECRET("q1"), targetHandle: oppHandle, matchId: w2.matchId, reason: "other", detail: "スモークテスト", blockToo: false });
    check("reportPlayer ok", rep.ok === true, JSON.stringify(rep));
    const blk = await rpc("blockPlayer", { playerId: q1, playerSecret: SECRET("q1"), targetHandle: oppHandle, matchId: w2.matchId });
    check("blockPlayer ok", blk.ok === true, JSON.stringify(blk));
    const unb = await rpc("unblockPlayer", { playerId: q1, playerSecret: SECRET("q1"), targetHandle: oppHandle, matchId: w2.matchId });
    check("unblockPlayer ok", unb.ok === true, JSON.stringify(unb));
  }
  const q3 = pid("q3");
  await rpc("joinQueue", { playerId: q3, name: "ランダムC" });
  const cq = await rpc("cancelQueue", { playerId: q3 });
  check("cancelQueue ok", cq.ok === true);

  // ---------- 大喜利倉庫 ----------
  console.log("== warehouse ==");
  const wh = await rpc("getWarehouse", { playerId: pid("w0") });
  check("getWarehouse: お題222件", wh.prompts.length === 222, String(wh.prompts.length));
  const wp = await rpc("getWarehousePrompt", { playerId: pid("w0"), promptId: "aruaru-1" });
  check("getWarehousePrompt: お題が返る", wp.prompt?.text?.includes("コンビニ") === true, wp.prompt?.text);
  const w1p = pid("w1");
  const post1 = await rpc("postWarehouseAnswer", { playerId: w1p, name: "倉庫投稿者", promptId: "aruaru-1", text: "レジ横の募金箱に小銭を全部入れる人、絶対いい人" });
  check("postWarehouseAnswer（文字）ok", post1.ok === true && Number.isInteger(post1.answerId), JSON.stringify(post1));
  const w2p = pid("w2");
  const like = await rpc("toggleWarehouseLike", { playerId: w2p, answerId: post1.answerId });
  check("toggleWarehouseLike: liked", like.ok === true && like.liked === true && like.likes === 1, JSON.stringify(like));
  const w3p = pid("w3");
  const post2 = await rpc("postWarehouseAnswer", { playerId: w3p, name: "倉庫投稿者2", promptId: "aruaru-1", text: "削除テスト用の回答です" });
  const del2 = await rpc("deleteWarehouseAnswer", { playerId: w3p, answerId: post2.answerId });
  check("deleteWarehouseAnswer ok", del2.ok === true, JSON.stringify(del2));
  for (const rp of [w2p, w3p, pid("w4")]) {
    await rpc("reportWarehouseAnswer", { playerId: rp, answerId: post1.answerId });
  }
  const wpAfter = await rpc("getWarehousePrompt", { playerId: pid("w0"), promptId: "aruaru-1" });
  check("通報3件で自動非表示", !wpAfter.answers.some((a) => a.answerId === post1.answerId));

  // ---------- エラー形式 ----------
  console.log("== errors ==");
  const bad = await rpcRaw("noSuchAction", {});
  check("未知アクションは error を返す", typeof bad.body.error === "string");
  const badArgs = await rpcRaw("startCpu", { playerId: "x" });
  check("引数不足は 400 + error", badArgs.status === 400 && typeof badArgs.body.error === "string", JSON.stringify(badArgs).slice(0, 200));

  console.log(`\nSMOKE RESULT: passed=${passed} failed=${failed}`);
  if (failures.length) console.log("failures:\n- " + failures.join("\n- "));
  return failed === 0 ? 0 : 1;
}

const dataDir = mkdtempSync(join(tmpdir(), "oogiri-v3-smoke-"));
const child = spawn("node", [join(root, "server.mjs")], {
  env: {
    ...process.env,
    PORT: String(PORT),
    HOST: "127.0.0.1",
    OOGIRI_DATA_DIR: dataDir,
    OOGIRI_DB_PATH: join(dataDir, "smoke.sqlite"),
  },
  stdio: ["ignore", "pipe", "pipe"],
});
child.stderr.on("data", (d) => process.stderr.write(`[server] ${d}`));

let exitCode = 1;
try {
  const ready = await pollUntil(async () => {
    try {
      const r = await fetch(`${BASE}/healthz`);
      return r.ok ? true : null;
    } catch {
      return null;
    }
  }, 20_000, 500);
  if (!ready) throw new Error("server did not start");
  exitCode = await main();
} catch (e) {
  console.error("SMOKE ERROR:", e);
  exitCode = 1;
} finally {
  child.kill("SIGTERM");
  if (!process.env.SMOKE_KEEP) rmSync(dataDir, { recursive: true, force: true });
}
process.exit(exitCode);
