// 音声層: 本家 server/src/privileged.ts の transcribeAudio / synthesizeSpeech を
// そのまま移植した自前実装（@hatch の特権実行ハーネスの代替）。
// - 文字起こし: whisper.cpp (vendor-stt/whisper-cli + ggml-small-q5_1.bin)
// - 音声合成: Piper Plus (vendor-tts/bin/piper-plus + つくよみちゃんモデル)
// 引数・フィルタ・パラメータは本家と同一。配置先だけ環境変数で差し替え可能に
// した（OOGIRI_STT_DIR / OOGIRI_TTS_DIR、既定はプロジェクト内 vendor-*）。
import { execFile} from "node:child_process";
import { existsSync} from "node:fs";
import { mkdtemp, readFile, rm, writeFile} from "node:fs/promises";
import { tmpdir} from "node:os";
import { dirname, join} from "node:path";
import { promisify} from "node:util";
import { fileURLToPath} from "node:url";

const execFileAsync = promisify(execFile);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const STT_DIR = process.env.OOGIRI_STT_DIR || join(root, "vendor-stt");
const TTS_DIR = process.env.OOGIRI_TTS_DIR || join(root, "vendor-tts");
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH || "ffprobe";

export function sttAvailable() {
return (
existsSync(join(STT_DIR, "whisper-cli")) &&
existsSync(join(STT_DIR, "ggml-small-q5_1.bin"))
);
}

export function ttsAvailable() {
return (
existsSync(join(TTS_DIR, "bin", "piper-plus")) &&
existsSync(join(TTS_DIR, "model", "tsukuyomi-chan-6lang-fp16.onnx"))
);
}

const EXT_BY_MIME = {
"audio/webm": "webm",
"audio/mp4": "m4a",
"audio/x-m4a": "m4a",
"audio/ogg": "ogg",
"audio/mpeg": "mp3",
"audio/wav": "wav",
};

export async function transcribeAudio(args) {
if (!sttAvailable()) {
return { ok: false, text: "", error: "文字起こし環境が見つかりません"};
}
const workDir = await mkdtemp(join(tmpdir(), "oogiri-stt-"));
try {
const ext = EXT_BY_MIME[args.audioMimeType]?? "m4a";
const inputPath = join(workDir, `answer.${ext}`);
const wavPath = join(workDir, "answer.wav");
await writeFile(inputPath, Buffer.from(args.audioBase64, "base64"));
// どの形式でも読めるよう、16kHzモノラルWAVへ変換してから渡す
await execFileAsync(
FFMPEG,
["-y", "-v", "error", "-i", inputPath, "-ar", "16000", "-ac", "1", wavPath],
{ timeout: 30_000},
);
// Whisperは30秒窓にパディングするため、音声長に合わせて
// エンコーダの範囲を絞ると短い回答が数秒で終わる
let audioCtx = 768;
try {
const { stdout} = await execFileAsync(
FFPROBE,
[
"-v", "error",
"-show_entries", "format=duration",
"-of", "csv=p=0",
wavPath,
],
{ timeout: 10_000},
);
const durationSec = Number.parseFloat(stdout.trim());
if (Number.isFinite(durationSec) && durationSec > 0) {
audioCtx = Math.min(
1500,
Math.max(320, Math.ceil(durationSec * 50) + 160),
);
}
} catch {
// 長さが取れなければ既定値で進める
}
const outBase = join(workDir, "result");
await execFileAsync(
join(STT_DIR, "whisper-cli"),
[
"-m", join(STT_DIR, "ggml-small-q5_1.bin"),
"-f", wavPath,
"-l", "ja",
"-t", "4",
"-bs", "5",
"--audio-ctx", String(audioCtx),
"--no-timestamps",
"--output-txt",
"--output-file", outBase,
"--prompt", "大喜利の回答です。",
],
{ timeout: 80_000},
);
const raw = await readFile(`${outBase}.txt`, "utf8").catch(() => "");
const text = raw
.replace(/\[[^\]]*\]/g, " ")
.replace(/\s+/g, " ")
.trim()
.slice(0, 200);
return { ok: true, text, error: null};
} catch (e) {
return {
ok: false,
text: "",
error: `文字起こしに失敗しました: ${e instanceof Error? e.message: String(e)}`.slice(0, 200),
};
} finally {
await rm(workDir, { recursive: true, force: true}).catch(() => {});
}
}

export async function synthesizeSpeech(args) {
if (!ttsAvailable()) {
return { ok: false, audioBase64: "", durationMs: 0, error: "音声合成環境が見つかりません"};
}
// 読み上げに不要な記号を落とし、文として自然に読める形にする（本家と同一）
let text = args.text
.replace(/[「」『』〈〉《》]/g, "")
.replace(/[（）()\[\]{}<>]/g, "、")
.replace(/[…‥]+/g, "、")
.replace(/[・／/]/g, "、")
.replace(/[!！]+/g, "！")
.replace(/[?？]+/g, "？")
.replace(/[〜~]/g, "ー")
.replace(/、{2,}/g, "、")
.replace(/^[、。！？\s]+/, "")
.replace(/\s+/g, " ")
.trim()
.slice(0, 140);
if (text &&!/[。！？]$/.test(text)) text = `${text}。`;
if (!text) {
return { ok: false, audioBase64: "", durationMs: 0, error: "読み上げる文がありません"};
}
const workDir = await mkdtemp(join(tmpdir(), "oogiri-tts-"));
try {
const wavPath = join(workDir, "voice.wav");
const mp3Path = join(workDir, "voice.mp3");
// 本家の聞き取りやすさ優先設定（ボケ太郎 length 1.32 / ツッコミ次郎 1.24、
// noise 0.28、文間無音 0.5秒）
await execFileAsync(
join(TTS_DIR, "bin", "piper-plus"),
[
"-m", join(TTS_DIR, "model", "tsukuyomi-chan-6lang-fp16.onnx"),
"-t", text,
"-f", wavPath,
"--length_scale", args.voice === "low"? "1.24": "1.32",
"--noise_scale", "0.28",
"--noise_w", "0.28",
"--sentence_silence", "0.5",
],
{
timeout: 45_000,
env: {
...process.env,
LD_LIBRARY_PATH: join(TTS_DIR, "lib"),
PIPER_PLUS_DISABLE_MODEL_NOTICE: "1",
},
},
);
const pitchFilter = args.voice === "low"? "rubberband=pitch=0.92,": "";
const audioFilter =
pitchFilter +
"silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02," +
"areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse," +
"highpass=f=100,equalizer=f=2500:t=q:w=1.0:g=3,equalizer=f=4500:t=q:w=1.2:g=4," +
"acompressor=threshold=-20dB:ratio=4:attack=5:release=150," +
"loudnorm=I=-14:TP=-1:LRA=5,adelay=60:all=1";
await execFileAsync(
FFMPEG,
["-y", "-v", "error", "-i", wavPath, "-af", audioFilter, "-ac", "1", "-ar", "24000", "-b:a", "96k", mp3Path],
{ timeout: 20_000},
);
let durationMs = 0;
try {
const { stdout} = await execFileAsync(
FFPROBE,
["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3Path],
{ timeout: 10_000},
);
const durationSec = Number.parseFloat(stdout.trim());
if (Number.isFinite(durationSec) && durationSec > 0) {
durationMs = Math.round(durationSec * 1000);
}
} catch {
// 長さが取れなければ見積もりで進める
}
const bytes = await readFile(mp3Path);
if (bytes.length < 1_000) {
return { ok: false, audioBase64: "", durationMs: 0, error: "音声合成の結果が空でした"};
}
return {
ok: true,
audioBase64: bytes.toString("base64"),
durationMs,
error: null,
};
} catch (e) {
return {
ok: false,
audioBase64: "",
durationMs: 0,
error: `音声合成に失敗しました: ${e instanceof Error? e.message: String(e)}`.slice(0, 200),
};
} finally {
await rm(workDir, { recursive: true, force: true}).catch(() => {});
}
}
