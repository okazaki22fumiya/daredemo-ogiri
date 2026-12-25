// 推論層: 本家の ctx.inference.complete（ホスト側LLM）の自前代替。
//
// 本家では Muse ホストのLLMが「AI芸人の回答生成」と「AI審査員の判定」を
// 行っていた。VPS単体では同等のホスト推論が無いため、優先順位つきで代替する:
//   1. OPENAI_API_KEY があれば OpenAI Chat Completions（JSONモード）を使い、
//      返却を本家と同じ zod スキーマで検証して返す。
//   2. 無ければローカルのヒューリスティクスで同形状の結果を作る
//      （AI芸人=型テンプレート生成、AI審査員=審査軸別の文章特徴スコア＋乱数）。
//      本家のようなLLM生成ではないため、回答の面白さは本家に劣る。
//      これは README と検証レポートに明記する前提の割り切り。
//
// v3.2改訂（2026-12-25, judge-failure-investigation-2026-12-25.md 最小修正案）:
// - 審査用途は「必ず {judges} が返る」ことを保証する。キーあり環境で
//   OpenAI 呼び出しが失敗した場合も、例外を投げずローカル判定へ落とす
//   （v3.1 ではキーあり＝失敗は例外のまま伝わり、審査が0票で確定する
//   障害の原因になった）。
// - リトライは試行ごとにフルタイムアウトを与える（総予算で打ち切らない）。
//   最低1回はフルタイムアウトでの再試行を保証する。
// - 失敗時は console.error に種別（kind）と HTTP ステータスだけを出す
//   （キー・本文は出さない）。再発時に journalctl から切り分けられるように。
// - OPENAI_BASE_URL でエンドポイントを差し替え可能にした
//   （検証用 OpenAI 互換スタブへの接続に使う。通常は未設定でよい）。
//
// v3改訂（2026-12-25, ai-comedian-quality-2026-12-24.md §3-A/§3-D）:
// - system プロンプトに放送作家の役割を与えた（人格は user 側と二重化させない）
// - 既定モデルを gpt-4o に格上げ（OPENAI_MODEL で切替可能）
// - temperature を用途別に（回答生成 1.05 / 審査員判定 0.7）
// - 一時的失敗（429 / 5xx / JSONパース失敗）は 600ms 待って1回だけリトライ
// - ローカルフォールバックを底上げ: お題の中核語抽出（「アレ」化を廃止）、
//   プロンプトで指定された型ごとのテンプレ、kind別×persona別のトーン、
//   固定スコアをやめて簡易スコアで候補を評価

const SYSTEM_PROMPT =
  "あなたは日本のお笑い・大喜利の台本を作るプロの放送作家アシスタントです。ユーザーの指示に厳密に従い、求められた構造のJSONだけを返してください。説明文・前置き・謝罪は一切付けないでください。";

const DEFAULT_MODEL = "gpt-4o";

function schemaShape(schema) {
  if (!schema) return {};
  if (schema.shape && typeof schema.shape === "object") return schema.shape;
  const def = schema._zod?.def ?? schema.def;
  if (def?.shape) return typeof def.shape === "function" ? def.shape() : def.shape;
  return {};
}

// ---------------------------------------------------------------------------
// ローカルフォールバック（キー無し経路）
// ---------------------------------------------------------------------------

// 型ラベル → テンプレ群。テンプレは (subject, desc, persona) を受け取る。
// subject はお題の中核語、desc は写真お題の説明文（photo のみ）。
// どのテンプレも「お題に紐づく・型の意図に沿う・キャラの口調」を最低条件とし、
// LLM 生成の代替ではなく、障害時でも破綻しないための保険として用意する。
const STYLE_TEMPLATES = {
  "あるある共感": [
    (s) => `${s}のときって、限って誰も見ていない場面で起きるんです`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `${s}、毎回同じところで全員が同じ失敗してますよね`
        : `${s}、僕だけかと思ったら全員やってました`,
    (s) => `${s}の直前、みんな急に無口になるの、あるあるです`,
  ],
  "言い訳": [
    (s, d, p) =>
      p === "tsukkomi"
        ? `${s}の件、言い訳の前に謝るのが先じゃないですか`
        : `${s}のは僕じゃなくて、流れがそうさせたんです`,
    (s) => `${s}のは事故です。僕の意思は1ミリも入っていません`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `それ、${s}の理由になってないの分かってますよね`
        : `${s}のは、僕の中ではもう終わったことになってます`,
  ],
  "ネーミング": [
    (s) => `「${s}・改」です。前のやつとは気持ちが違います`,
    (s) => `「スーパー${s}」。スーパーなのは名前だけです`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `「${s}DX」。デラックスなのは名前だけですよ`
        : `「${s}DX」です。デラックスです、本人が言ってました`,
  ],
  "セリフ": [
    (s) => `「${s}ですけど、何か文句あります？」`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `「それ、${s}の仕事じゃないですからね」`
        : `「まあまあ、とりあえず${s}の話からしましょう」`,
    (s) => `「今のなしでお願いします。${s}、最初からやり直しで」`,
  ],
  "ツッコミ": [
    (s) => `いや、${s}の時点でだいぶ話がおかしいですよ`,
    (s) => `それ、${s}じゃなくて、ほぼ事故じゃないですか`,
    (s) => `${s}って、誰が得してるのか説明してもらえますか`,
  ],
  "擬人化の本音": [
    (s) => `${s}の立場で言わせてもらうと、こっちにも都合があります`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `${s}側の言い分、誰も聞いてないのが問題ですよ`
        : `${s}だって、本当は休みたい日もあるんです`,
    (s) => `${s}です。毎日同じこと言われて、そろそろ限界です`,
  ],
  "例え": [
    (s) => `${s}って、月曜の朝のエンジンみたいなもので、かかってるけど進まないんです`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `${s}、例えるなら冷蔵庫の奥のタッパーですよ。誰も開けないやつ`
        : `${s}は、学校のプールの水みたいなものです。入るまでが一番つらい`,
    (s) => `言ってみれば${s}は、家族会議で決まったけど誰も守ってないルールです`,
  ],
  "具体数字": [
    (s) => `${s}、数えたら今月でもう14回目です`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `${s}、3秒で終わる話を15分かかってますよ`
        : `${s}にかかる時間、測ったら2時間47分でした`,
    (s) => `${s}の確率は10回に9回です。残り1回はもっとひどいです`,
  ],
  "逆転": [
    (s) => `立場が逆で、${s}の方が僕らに気を使ってるんです`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `困ってるのは${s}じゃなくて、周りの方ですよ`
        : `${s}に振り回されてるのは、実はこっちなんです`,
    (s) => `${s}が主役で、僕らは脇役だったみたいです`,
  ],
  "アナウンス・店員風": [
    (s) => `お知らせいたします。${s}は、本日も通常どおりおかしいです`,
    (s) => `ご案内いたします。${s}の件は、担当の者も困っております`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `ご案内します。${s}については、説明を省略させていただきます`
        : `お待たせいたしました。${s}、ただいま品切れでございます`,
  ],
  "子供の理屈": [
    (s) => `だって${s}は、悪い子じゃないもん。ちょっとだけだもん`,
    (s) => `${s}がダメなら、先生も昨日同じことしてたもん`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `${s}、子供でも分かる順番が逆になってますよ`
        : `ぼくは悪くないです。${s}が先に始めたんです`,
  ],
  "小さい不幸": [
    (s) => `${s}のせいで、地味に今日いちばんの時間を失いました`,
    (s) => `${s}、派手じゃないけど、靴下の片方が消えるレベルの不幸です`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `${s}、小さいけど確実に全員の足を止めてますよ`
        : `${s}の瞬間、心の中で小さいため息が3回出ました`,
  ],
  "過剰反応": [
    (s) => `${s}の件で、緊急の家族会議が招集されました`,
    (s) => `これは事件です。${s}について、全国の皆さんに謝罪します`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `${s}ごときで、なんで全員集合してるんですか`
        : `${s}の問題は、もはや国家レベルで協議すべきです`,
  ],
  "新ルール": [
    (s) => `ルールです。${s}のときは、全員一度座ってから話します`,
    (s) => `${s}をした人は、その日のおやつを1個没収されます`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `決まりです。${s}は週に2回まで。それ以上は申請が必要です`
        : `${s}の回数は、1日3回までと法律で決まりました`,
  ],
  "告白": [
    (s) => `実は私、${s}のことをずっと気にしてました`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `打ち明けますけど、${s}の件、最初から変だと思ってました`
        : `今まで黙ってましたけど、${s}は僕がやりました`,
    (s) => `正直に言います。${s}のとき、僕は寝たふりをしてました`,
  ],
  "第三者のすっとぼけ": [
    (s) => `通りすがりの人が「あら、${s}って今日はそういう日なんですね」と言ってました`,
    (s) => `隣の人が「${s}、素敵ですね」って、全然違う話をしてました`,
    (s) => `関係ない人が「${s}なら、うちにもありますよ」と言い出しました`,
  ],
  "実況中継": [
    (s) => `出た、${s}！ 会場の全員が固唾をのんで見守っています`,
    (s) => `${s}、ここで決まった！ 実況席も思わず立ち上がりました`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `${s}です。解説の私も、言葉を失っております`
        : `さあ${s}、行くのか、行くのか、……行きました！`,
  ],
  "謝罪会見": [
    (s) => `${s}の件は、私の監督不行届きでございます。残りは弟が謝ります`,
    (s) => `このたびの${s}につきまして、心よりお詫び……申し上げる前に、まず座らせてください`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `${s}の謝罪、内容の割に会見が大げさすぎませんか`
        : `${s}は全て私の責任です。ただし半分は運です`,
  ],
  "取り扱い説明書": [
    (s) => `取扱注意：${s}は、朝いちばんに近づかないでください`,
    (s) => `${s}の正しい扱い方。まず深呼吸、次にそっと距離を取ること`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `説明書に書いてあります。${s}は故障ではなく仕様ですよ`
        : `ご注意ください。${s}は週に一度、勝手に機嫌が悪くなります`,
  ],
  "天気予報風": [
    (s) => `${s}の周辺では、ところにより大荒れとなるでしょう`,
    (s) => `今日の${s}は、午前中は穏やか、午後から雲行きが怪しくなるでしょう`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `${s}の予報、昨日からずっと外れてますよ`
        : `${s}は、夕方にかけて次第に収まる見込みです`,
  ],
  "置き手紙・メモ": [
    (s) => `メモが残ってました。「${s}は冷蔵庫の奥。見つけた人は運がいい」`,
    (s) => `置き手紙です。「${s}のことは、帰ってから話そう。ご飯はチンして」`,
    (s, d, p) =>
      p === "tsukkomi"
        ? `メモに書いてありました。「${s}、理由は聞くな」だそうですよ`
        : `冷蔵庫にメモ。「${s}、先に謝っておきます。犯人より」`,
  ],
  "歴史に残る一言": [
    (s) => `我輩は決して負けない。${s}の方が、先に根を上げたのだ`,
    (s) => `歴史は繰り返す。${s}も、また繰り返した`,
    (s) => `後世に伝えよう。${s}の戦いは、静かに、しかし確かに続いている`,
  ],
};

// 型がプロンプトから読めない場合の、kind ごとの既定の型（上記プールから選ぶ）
const KIND_DEFAULT_STYLES = {
  photo: ["セリフ", "ツッコミ", "第三者のすっとぼけ"],
  moshi: ["擬人化の本音", "逆転", "アナウンス・店員風"],
  konna: ["新ルール", "具体数字", "小さい不幸"],
  aruaru: ["あるある共感", "小さい不幸", "例え"],
  serifu: ["セリフ", "逆転", "告白"],
  naming: ["ネーミング", "具体数字", "子供の理屈"],
  excuse: ["言い訳", "謝罪会見", "子供の理屈"],
  other: ["小さい不幸", "例え", "過剰反応"],
};

function parsePersona(prompt) {
  if (prompt.includes("ツッコミ次郎")) return "tsukkomi";
  return "boketaro";
}

function inferKind(text, desc) {
  if (desc) return "photo";
  if (/^こんな/.test(text) || /は嫌だ/.test(text)) return "konna";
  if (/あるある/.test(text)) return "aruaru";
  if (/言い訳/.test(text)) return "excuse";
  if (/商品名|の名前|ネーミング/.test(text)) return "naming";
  if (/^もし/.test(text) || /だったら/.test(text)) return "moshi";
  if (/続きをどうぞ|セリフ/.test(text)) return "serifu";
  return "other";
}

// お題から中核語（subject）を抜く。旧実装の「14文字超で『アレ』」は廃止し、
// kind ごとに文型から対象を抜く。抜けない場合は空文字を返し、
// subject を含まないテンプレ側のスコアが下がるだけで破綻はしない。
function extractSubject(text, desc, kind) {
  let t = (text || "").replace(/^写真で一言：/, "").trim();
  let s = "";
  switch (kind) {
    case "konna":
      s = t.replace(/^こんな/, "").replace(/は嫌だ.*$/, "");
      break;
    case "aruaru":
      s = t.replace(/あるある.*$/, "").replace(/を教えて$/, "");
      break;
    case "excuse":
      s = t.replace(/の言い訳.*$/, "").replace(/言い訳.*$/, "");
      break;
    case "naming":
      s = t.replace(/の商品名.*$/, "").replace(/の名前.*$/, "").replace(/は[？?。]$/, "");
      break;
    case "moshi": {
      const m = t.match(/もし(.+?)が/);
      if (m && m[1].length <= 8) s = m[1];
      else
        s = t
          .replace(/^もし/, "")
          .replace(/だったら.*$/, "")
          .split(/[、にをへと]/)[0];
      break;
    }
    case "photo":
      s = (desc || "").split(/[が、]/)[0] || t.split(/[、]/)[0];
      break;
    case "serifu": {
      const m = t.match(/^(.+?)「/);
      s = m ? m[1] : t.split(/[、。]/)[0];
      break;
    }
    default:
      s = t.split(/[、。？?]/)[0];
  }
  return (s || "").replace(/[「」『』]/g, "").replace(/[？?。]$/, "").trim();
}

// お題文の抽出。お題自体に「」を含む場合（セリフ系）でも壊れないよう、
// 「答え方の指針」より前の範囲で最後の 」 までを取る（写真お題は専用に処理）
function extractPromptText(prompt) {
  const slice = prompt.split("答え方の指針")[0] ?? prompt;
  const photoM = slice.match(/お題「([\s\S]*?)」。写真の内容:/);
  if (photoM) return photoM[1];
  const m = slice.match(/お題「([\s\S]*)」/);
  return m ? m[1] : "";
}

function parsePromptInfo(prompt) {
  const text = extractPromptText(prompt);
  const desc = prompt.match(/写真の内容: ([^。\n]+)/)?.[1] ?? "";
  const kind = inferKind(text, desc);
  return {
    text,
    desc,
    kind,
    subject: extractSubject(text, desc, kind),
    persona: parsePersona(prompt),
  };
}

// プロンプトで指定された型ラベル（「1. 型「〜」: ...」の並び）を読む
function parseRequestedStyles(prompt) {
  const labels = [...prompt.matchAll(/型「([^」]+)」/g)].map((m) => m[1]);
  return [...new Set(labels)].slice(0, 3);
}

// フォールバック候補の簡易スコア（固定 9,8,7 は廃止）。
// subject が自然に入っているか、声で読む長さに収まるか、具体トークンがあるか。
function fallbackScore(answer, subject) {
  let score = 5;
  if (subject && subject.length >= 2 && answer.includes(subject)) score += 2;
  if (answer.length >= 15 && answer.length <= 45) score += 2;
  else if (answer.length >= 10 && answer.length < 60) score += 1;
  if (/[0-9０-９]/.test(answer) || answer.includes("「")) score += 1;
  score += Math.random() * 1.5;
  return Math.min(10, Math.round(score * 10) / 10);
}

function localCpuCandidates(prompt) {
  const info = parsePromptInfo(prompt);
  const requested = parseRequestedStyles(prompt);
  const labels = [...requested];
  for (const d of KIND_DEFAULT_STYLES[info.kind] ?? KIND_DEFAULT_STYLES.other) {
    if (labels.length >= 3) break;
    if (!labels.includes(d)) labels.push(d);
  }
  const usedTemplates = new Set();
  const candidates = [];
  for (const label of labels.slice(0, 3)) {
    const pool = STYLE_TEMPLATES[label];
    if (!pool || pool.length === 0) continue;
    const start = Math.floor(Math.random() * pool.length);
    let picked = null;
    for (let i = 0; i < pool.length; i += 1) {
      const fn = pool[(start + i) % pool.length];
      if (!usedTemplates.has(fn)) {
        picked = fn;
        break;
      }
    }
    picked = picked ?? pool[start];
    usedTemplates.add(picked);
    const answer = picked(info.subject, info.desc, info.persona);
    candidates.push({
      style: label,
      answer,
      score: fallbackScore(answer, info.subject),
    });
  }
  return { candidates };
}

// AI審査員の好みの軸（actions 側プロンプト改訂 E-1 と対応させ、
// ローカル判定でも審査員ごとに物差しと講評の系統を変える）
const JUDGE_AXES = [
  {
    name: "具体性",
    score: (t) =>
      (/[0-9０-９]/.test(t) ? 2 : 0) +
      (/「|『/.test(t) ? 1 : 0) +
      (t && t.length >= 15 ? 1 : 0),
    comments: [
      "具体的な場面が浮かんで笑えた",
      "数字の具体性が効いている",
      "細部の描写が刺さった",
    ],
  },
  {
    name: "意外性",
    score: (t) =>
      (/実は|まさか|なぜか|勝手に|全部|逆に/.test(t) ? 2 : 0) +
      (/！|!/.test(t) ? 1 : 0) +
      (t && t.length >= 12 ? 1 : 0),
    comments: [
      "その発想はなかった、見事だった",
      "逆転の発想が効いていた",
      "斜め上からの切り口が良かった",
    ],
  },
  {
    name: "リズム",
    score: (t) =>
      (t && t.length >= 12 && t.length <= 35 ? 2 : 0) +
      (/、/.test(t) ? 1 : 0) +
      (/(です|ます|よ|だ)$/.test((t || "").trim()) ? 1 : 0),
    comments: [
      "短くて耳に残る一言だった",
      "間（ま）の取り方が良かった",
      "声に出して気持ちいい流れだった",
    ],
  },
];

function localJudgeDecisions(prompt) {
  const countMatch = prompt.match(/審査員(\d+)人分/);
  const count = Math.min(3, Math.max(1, countMatch ? Number(countMatch[1]) : 3));
  const a1 = prompt.match(/回答1: ([^\n]+)/)?.[1] ?? "";
  const a2 = prompt.match(/回答2: ([^\n]+)/)?.[1] ?? "";
  const judges = [];
  for (let i = 0; i < count; i += 1) {
    const axis = JUDGE_AXES[i % JUDGE_AXES.length];
    const sa = axis.score(a1) + Math.random() * 1.5;
    const sb = axis.score(a2) + Math.random() * 1.5;
    const winner = sa === sb ? (Math.random() < 0.5 ? "first" : "second") : sa > sb ? "first" : "second";
    judges.push({
      winner,
      comment: axis.comments[Math.floor(Math.random() * axis.comments.length)],
    });
  }
  return { judges };
}

// ---------------------------------------------------------------------------
// OpenAI 経路
// ---------------------------------------------------------------------------

function classifiedError(kind, message, retryable, status) {
  const e = new Error(message);
  e.kind = kind;
  e.retryable = retryable;
  if (status !== undefined) e.status = status;
  return e;
}

// ログには種別とステータスだけを出す（キー・プロンプト・応答本文は出さない）
function logInferenceError(context, e) {
  const kind = e && typeof e === "object" && "kind" in e ? e.kind : "unknown";
  const status =
    e && typeof e === "object" && "status" in e ? ` status=${e.status}` : "";
  console.error(`[inference] ${context}: kind=${kind}${status}`);
}

async function openAiAttempt(prompt, schema, model, temperature, timeoutMs) {
  const apiKey = process.env.OPENAI_API_KEY;
  const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  let res;
  try {
    res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `${prompt}\n\n必ずJSON形式で返してください。` },
        ],
        response_format: { type: "json_object" },
        temperature,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    // ネットワーク断・タイムアウトは一時的失敗としてリトライ対象にする。
    // 種別だけを保持し、詳細メッセージ（URL等を含みうる）は残さない
    const name = e instanceof Error ? e.name : "";
    const kind = name === "TimeoutError" || name === "AbortError" ? "timeout" : "network";
    throw classifiedError(kind, `OpenAI inference request failed (${kind})`, true);
  }
  if (!res.ok) {
    throw classifiedError(
      "http",
      `OpenAI inference failed: HTTP ${res.status}`,
      res.status === 429 || res.status >= 500,
      res.status,
    );
  }
  const body = await res.json().catch(() => null);
  const content = body?.choices?.[0]?.message?.content;
  if (!content) throw classifiedError("empty", "OpenAI inference returned empty content", true);
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw classifiedError("invalid_json", "OpenAI inference returned invalid JSON", true);
  }
  try {
    return schema.parse(parsed);
  } catch {
    throw classifiedError("schema", "OpenAI inference failed schema validation", true);
  }
}

async function openAiComplete(prompt, schema, timeoutSecs) {
  const model = process.env.OPENAI_MODEL || DEFAULT_MODEL;
  const shape = schemaShape(schema);
  // 用途別 temperature: 回答生成は多様性、審査員判定は安定感
  const temperature = "candidates" in shape ? 1.05 : "judges" in shape ? 0.7 : 0.9;
  // v3.2: リトライは総予算と切り分け、試行ごとにフルタイムアウトを与える。
  // 最低1回はフルタイムアウトでの再試行を保証する（v3.1 は総予算制で、
  // 1回目のタイムアウトが予算を使い切ると実質1試行で終わっていた）。
  const perAttemptMs = Math.max(5, Math.min(60, timeoutSecs ?? 15)) * 1000;
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 600));
    }
    try {
      return await openAiAttempt(prompt, schema, model, temperature, perAttemptMs);
    } catch (e) {
      lastError = e;
      logInferenceError(`openai attempt ${attempt + 1} failed`, e);
      if (!e || e.retryable !== true) throw e;
    }
  }
  throw lastError ?? new Error("OpenAI inference failed");
}

function localComplete(prompt, schema) {
  const shape = schemaShape(schema);
  let raw;
  if ("candidates" in shape) {
    raw = localCpuCandidates(String(prompt));
  } else if ("judges" in shape) {
    raw = localJudgeDecisions(String(prompt));
  } else {
    throw new Error("inference fallback: unknown schema shape");
  }
  return schema.parse(raw);
}

/** ローカル経路を強制する complete（キー有無・OpenAIの状態に影響されない）。 */
export async function inferenceCompleteLocal(prompt, opts = {}) {
  const schema = opts.schema;
  if (!schema) throw new Error("inference.complete requires a schema");
  return localComplete(prompt, schema);
}

export async function inferenceComplete(prompt, opts = {}) {
  const schema = opts.schema;
  if (!schema) throw new Error("inference.complete requires a schema");
  if (!process.env.OPENAI_API_KEY) {
    return localComplete(prompt, schema);
  }
  const shape = schemaShape(schema);
  try {
    return await openAiComplete(prompt, schema, opts.timeout_secs);
  } catch (e) {
    // 審査用途は「必ず {judges} が返る」ことを保証する: OpenAI が
    // 失敗したら例外を投げず、ローカル判定に落として必ず票を作る。
    // 回答生成（candidates）は従来どおり例外を投げ、呼び出し側の
    // フォールバック（completeLocal → 定型文プール）に委ねる。
    if ("judges" in shape) {
      logInferenceError("judge: openai failed, falling back to local", e);
      return localComplete(prompt, schema);
    }
    throw e;
  }
}
