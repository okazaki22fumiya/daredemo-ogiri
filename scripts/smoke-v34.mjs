// v3.4 総合スモークテスト（v3.3 の全項目＋v3.4 広告iframe化の追加項目）
// サーバーを一時DB・一時データで起動し、本家クライアントと同じ RPC 契約で
// 主要フローを通す。使い方: node scripts/smoke-v31.mjs
// 環境変数: SMOKE_PORT（既定 18777）, SMOKE_KEEP=1 で一時データを残す
// ※ ファイル名は v3.1 世代から引き継いだもの。中身は現行版（v3.3）用。
//    OpenAI 障害ケースの検証は scripts/smoke-stub.mjs を使うこと。
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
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
  check("バージョン表記 v3.4 が注入されている", homeText.includes("v3.4"));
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
  check("healthz version v3.4", health.version === "v3.4", JSON.stringify(health));

  // ---------- v3.1 追加: メタ・広告・ads.txt・新規資産 ----------
  console.log("== v31 extras ==");
  check("トップに OGP/Twitter メタ", homeText.includes("og:title") && homeText.includes("twitter:card"));
  const adsTxtRes = await fetch(`${BASE}/ads.txt`);
  const adsTxtBody = await adsTxtRes.text();
  check("ads.txt 200 + 先頭行", adsTxtRes.status === 200 && adsTxtBody.startsWith("adm.shinobi.jp,233927,DIRECT"), String(adsTxtRes.status));
  const ogpRes = await fetch(`${BASE}/ogp.png`);
  check("ogp.png 200 image/png", ogpRes.status === 200 && (ogpRes.headers.get("content-type") || "").includes("image/png"), String(ogpRes.status));
  const favRes = await fetch(`${BASE}/favicon.ico`);
  check("favicon.ico 200", favRes.status === 200, String(favRes.status));
  const jsText = await (await fetch(`${BASE}/assets/${jsAsset}`)).text();
  check("広告タグ 枠1 (待機 320x50) がバンドル内", jsText.includes("https://adm.shinobi.jp/s/960d61c4af1dc42ea422b82e614a8ec4"));
  check("広告タグ 枠2 (結果 300x250) がバンドル内", jsText.includes("https://adm.shinobi.jp/s/37cb2e55033fb3a24bf858919baf9e4c"));
  check("案内文が 1,080問", jsText.includes("お題は1,080問") && !jsText.includes("お題は222問") && !jsText.includes("お題は1,030問"));
  check("広告頻度が3戦ごと（%3）", jsText.includes("%3!==0") && !jsText.includes("%5!==0"));
  const photo2Jpg = assets.find((f) => f.startsWith("photo2-001-") && f.endsWith(".jpg"));
  check("写真 photo2-001 資産が存在", !!photo2Jpg, photo2Jpg || "なし");
  if (photo2Jpg) {
    const r = await fetch(`${BASE}/assets/${photo2Jpg}`);
    check("写真 photo2-001 200 image", r.status === 200 && (r.headers.get("content-type") || "").startsWith("image/"), String(r.status));
  }
  const photo2Mp3 = assets.find((f) => f.startsWith("photo2-001-") && f.endsWith(".mp3"));
  check("読み上げ photo2-001 MP3 資産が存在", !!photo2Mp3, photo2Mp3 || "なし");
  if (photo2Mp3) {
    const r = await fetch(`${BASE}/assets/${photo2Mp3}`);
    check("読み上げ photo2-001 MP3 200", r.status === 200 && (r.headers.get("content-type") || "").includes("audio/mpeg"), String(r.status));
  }
  // v3.3 追加: photo3 資産とバンドル内辞書
  const photo3Jpg = assets.find((f) => f.startsWith("photo3-001-") && f.endsWith(".jpg"));
  check("写真 photo3-001 資産が存在", !!photo3Jpg, photo3Jpg || "なし");
  if (photo3Jpg) {
    const r = await fetch(`${BASE}/assets/${photo3Jpg}`);
    check("写真 photo3-001 200 image", r.status === 200 && (r.headers.get("content-type") || "").startsWith("image/"), String(r.status));
  }
  const photo3Mp3 = assets.find((f) => f.startsWith("photo3-001-") && f.endsWith(".mp3"));
  check("読み上げ photo3-001 MP3 資産が存在", !!photo3Mp3, photo3Mp3 || "なし");
  if (photo3Mp3) {
    const r = await fetch(`${BASE}/assets/${photo3Mp3}`);
    check("読み上げ photo3-001 MP3 200", r.status === 200 && (r.headers.get("content-type") || "").includes("audio/mpeg"), String(r.status));
  }
  check("写真 photo3 全50問の資産が存在", assets.filter((f) => f.startsWith("photo3-") && f.endsWith(".jpg")).length === 50
    && assets.filter((f) => f.startsWith("photo3-") && f.endsWith(".mp3")).length === 50);
  check("バンドルに PHOTOS photo3 辞書がある", jsText.includes('"photo3-050":{src:'));
  check("バンドルに読み上げ photo3 対応がある", jsText.includes("写真で一言：料理教室で一人だけ煙を出すこの生徒"));

  // v3.3 追加(4点目): 観戦・審査（非プレイヤー）にも結果画面広告を3回ごとに表示
  console.log("== spectator ads ==");
  check(
    "観戦広告: ヘルパーが index.html に注入されている",
    homeText.includes("window.__oogiriSpecAd") && homeText.includes("oogiri-spec-ad-v1"),
  );
  check(
    "観戦広告: 結果画面の条件がヘルパーを呼ぶ（旧 :0 分岐が無い）",
    jsText.includes("window.__oogiriSpecAd(U?.id)") && !jsText.includes("matchesPlayed:m?J?.matchesPlayed??0:0"),
  );
  check(
    "観戦広告: 待機画面バナーは従来どおり（自分の試合数連動）",
    jsText.includes("matchesPlayed:d.lobby?.me.matchesPlayed??0"),
  );
  {
    // ヘルパーの実物を index.html から取り出し、node vm で数え方を検証する
    const blocks = [...homeText.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    const helperSrc = blocks.find((b) => b.includes("__oogiriSpecAd"));
    check("観戦広告: ヘルパー実物を取り出せる", typeof helperSrc === "string");
    if (helperSrc) {
      const store = {};
      const fakeLS = {
        getItem: (k) => (k in store ? store[k] : null),
        setItem: (k, v) => {
          store[k] = String(v);
        },
      };
      const makeCounter = () => {
        const fakeWindow = { localStorage: fakeLS };
        runInContext(helperSrc, createContext({ window: fakeWindow }));
        return fakeWindow.__oogiriSpecAd;
      };
      const f = makeCounter();
      const visible = (n) => n > 0 && n % 3 === 0; // AdPlaceholder 側の表示条件と同一
      check("観戦広告: matchId なしは数えない", f(null) === 0 && f(undefined) === 0);
      const seq = [f(101), f(101), f(102), f(103), f(104), f(105), f(106)];
      check(
        "観戦広告: 同じ試合は二重に数えない",
        seq[0] === 1 && seq[1] === 1,
        JSON.stringify(seq),
      );
      check(
        "観戦広告: 3回目・6回目だけ表示条件を満たす",
        seq[2] === 2 && !visible(seq[2]) && seq[3] === 3 && visible(seq[3])
          && seq[4] === 4 && !visible(seq[4]) && seq[5] === 5 && !visible(seq[5])
          && seq[6] === 6 && visible(seq[6]),
        JSON.stringify(seq),
      );
      const f2 = makeCounter(); // 別コンテキスト＝再読み込み相当。localStorage は共有
      check("観戦広告: カウントが再読み込み後も続く", f2(107) === 7, String(f2(107)));
    }
  }

  // v3.3 追加(5点目): ホーム画面下部にバナー広告枠（320x50、実タグ 枠ID 1248199）
  console.log("== home ads ==");
  check(
    "ホーム広告: 枠定義（320x50・実タグ）がバンドル内",
    jsText.includes('"ホーム画面の広告枠":{src:') && jsText.includes('"ホーム画面の広告枠":{src:"https://adm.shinobi.jp/s/91893e3c1b0a1ca0e6b35967bd85f86e",width:320,height:50}'),
  );
  check(
    "ホーム広告: ホーム画面末尾に常時表示で描画される",
    jsText.includes('label:"ホーム画面の広告枠",matchesPlayed:3'),
  );
  check(
    "ホーム広告: 広告枠の呼び出しは待機・結果・ホームの3箇所のみ（大会待機には入れない）",
    jsText.split("ek,{label:").length - 1 === 3,
    String(jsText.split("ek,{label:").length - 1),
  );
  check(
    "ホーム広告: 既存2枠のタグは不変",
    jsText.includes('"マッチング待ち画面の広告枠":{src:"https://adm.shinobi.jp/s/960d61c4af1dc42ea422b82e614a8ec4",width:320,height:50}')
      && jsText.includes('"結果画面の広告枠":{src:"https://adm.shinobi.jp/s/37cb2e55033fb3a24bf858919baf9e4c",width:300,height:250}'),
  );

  // v3.4 追加: 広告タグは document.write 方式のため iframe 分離ページ経由で表示
  console.log('== v34 iframe ads ==');
  const adPages = [
    ['/ad-lobby.html', 'https://adm.shinobi.jp/s/960d61c4af1dc42ea422b82e614a8ec4'],
    ['/ad-result.html', 'https://adm.shinobi.jp/s/37cb2e55033fb3a24bf858919baf9e4c'],
    ['/ad-home.html', 'https://adm.shinobi.jp/s/91893e3c1b0a1ca0e6b35967bd85f86e'],
  ];
  for (const [path, tag] of adPages) {
    const r = await fetch(`${BASE}${path}`);
    const t = await r.text();
    check(`広告ページ ${path} 200 + 正しいタグ`, r.status === 200 && t.includes(tag), String(r.status));
  }
  check('広告: バンドルが iframe 生成に切替済み', jsText.includes('createElement(\"iframe\")') && jsText.includes('/ad-lobby.html') && jsText.includes('/ad-result.html') && jsText.includes('/ad-home.html'));
  check('広告: 旧・動的 script 注入が残っていない', !jsText.includes('createElement(\"script\");t.src=d.src'));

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
  if (view?.match?.phase === "round_result" || view?.match?.phase === "finished") {
    // v3.2: 審査員票と得点そのものを assert する（v3.1 の障害の再発検出。
    // 従来はフェーズ遷移と履歴件数しか見ておらず、0票でも PASS していた）
    const r0 = view.rounds?.[0];
    check(
      "審査員票が合計3票以上入っている",
      !!r0 && r0.judgeVotesA + r0.judgeVotesB >= 3,
      r0 ? `A=${r0.judgeVotesA} B=${r0.judgeVotesB}` : "rounds なし",
    );
    check(
      "得点が付いている（審査員点＋観客点）",
      !!r0 && r0.pointsA + r0.pointsB >= 3,
      r0 ? `A=${r0.pointsA} B=${r0.pointsB}` : "rounds なし",
    );
    check(
      "lastJudgeA+lastJudgeB >= 3",
      (view.match.lastJudgeA ?? 0) + (view.match.lastJudgeB ?? 0) >= 3,
      `A=${view.match.lastJudgeA} B=${view.match.lastJudgeB}`,
    );
    check(
      "スコアが加算されている",
      (view.match.scoreA ?? 0) + (view.match.scoreB ?? 0) >= 3,
      `A=${view.match.scoreA} B=${view.match.scoreB}`,
    );
  }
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
  check("getWarehouse: お題1080件", wh.prompts.length === 1080, String(wh.prompts.length));
  const wp = await rpc("getWarehousePrompt", { playerId: pid("w0"), promptId: "aruaru-1" });
  check("getWarehousePrompt: お題が返る", wp.prompt?.text?.includes("コンビニ") === true, wp.prompt?.text);
  check("getWarehouse: 写真お題86件", wh.prompts.filter((p) => p.id.startsWith("photo")).length === 86, String(wh.prompts.filter((p) => p.id.startsWith("photo")).length));
  const wp2 = await rpc("getWarehousePrompt", { playerId: pid("w0"), promptId: "photo2-001" });
  check("getWarehousePrompt: photo2-001 が photo/image 付きで返る", wp2.prompt?.image === "photo2-001" && wp2.prompt?.kind === "photo", JSON.stringify(wp2.prompt));
  const wp3 = await rpc("getWarehousePrompt", { playerId: pid("w0"), promptId: "photo3-050" });
  check("getWarehousePrompt: photo3-050 が photo/image 付きで返る", wp3.prompt?.image === "photo3-050" && wp3.prompt?.kind === "photo", JSON.stringify(wp3.prompt));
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
  console.log("== photo draw ==");
  {
    let found = null;
    for (let i = 0; i < 60 && !found; i++) {
      const dp = pid(`pd${i}`);
      await rpc("getLobby", { playerId: dp, name: "写真確認", region: "東京", playerSecret: SECRET(`pd${i}`) });
      const { matchId } = await rpc("startCpu", { playerId: dp, name: "写真確認", region: "東京" });
      const v = await rpc("getMatch", { matchId, playerId: dp });
      if (v.match?.promptImage) found = v.match.promptImage;
    }
    check("抽選で写真お題が出現する（60回以内）", typeof found === "string", String(found));
    if (found) {
      const prefix = found.startsWith("photo2-") || found.startsWith("photo3-") ? `${found}-` : `photo-${found}-`;
      check("出現した写真の画像資産が public にある", assets.some((f) => f.startsWith(prefix) && (f.endsWith(".jpg") || f.endsWith(".webp"))), prefix);
    }
  }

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
