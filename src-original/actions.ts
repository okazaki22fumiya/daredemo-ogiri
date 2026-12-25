import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq, gt, gte, inArray, ne, or, sql } from "drizzle-orm";
import { privilegedContracts } from "@space/privileged";
import * as schema from "./schema";

const ANSWER_MS = 60_000;
// お題の読み上げ（効果音＋事前録音音声）が終わってから回答60秒を数えるための
// 余裕。締切はこのぶん後ろに置き、表示タイマーは60秒から始まる。
const PROMPT_READ_MS = 9_000;
// 締切を過ぎてもこの間は提出を受け付ける（通信遅延・時計ずれ・提出操作の猶予）。
// この間は時間切れでフェーズを進めない。
const SUBMIT_GRACE_MS = 8_000;
// 録音開始／停止を申告した側は、文字起こしと提出前プレビューの間
// 時間切れ進行を止める（締切から最大このぶんまで）。
const HOLD_MAX_AFTER_DEADLINE_MS = 60_000;
const TIMEOUT_ANSWER = "（時間切れ…）";
const TRANSCRIPT_REQUIRED_ERROR =
  "文字起こしできませんでした。もう一度録音／聞き直して提出";
// 投票フェーズは「両方の音声発表が最後まで流れる時間＋判定時間」を確保する。
// 以前は固定12〜20秒で、長い音声回答が途中で切れて結果画面に進んでいた。
const VOTE_BASE_MS = 6_000;
const VOTE_MIN_MS = 14_000;
const VOTE_MAX_MS = 75_000;
const RESULT_MS = 10_000;
const TARGET_SCORE = 5;
const QUEUE_AI_TIMEOUT_MS = 30_000;
const MAX_ROUNDS = 7;
const JUDGE_SEATS = 5;
const MIN_JUDGES = 3;
const CPU_ID = "cpu-boketaro";
const CPU_NAME = "AI芸人ボケ太郎";
const CPU_REGION = "クラウド";
const CPU2_ID = "cpu-tsukkomi";
const CPU2_NAME = "AI芸人ツッコミ次郎";

type PromptDef = {
  id: string;
  kind: "photo" | "moshi" | "konna" | "other" | "aruaru" | "serifu" | "naming" | "excuse";
  text: string;
  image?: string;
  imageDesc?: string;
};

// お題は「誰でも10秒でボケが浮かぶ」ことを最優先に、日常・学校・仕事・
// コンビニ・電車など身近な場面を中心に用意。写真で一言は、人が困っている・
// 変な状況が一目で分かる写真に「なんて言ってる？」と具体的な問いを添える。
// 動物写真はセリフが浮かぶ状況のものだけ残す。
const PROMPTS: PromptDef[] = [
  { id: "photo-umbrella", kind: "photo", text: "写真で一言：強風で傘が裏返ったこの人、なんて言ってる？", image: "umbrella", imageDesc: "雨の街で、強風に傘を裏返されて困った顔で傘を押さえている男性の写真" },
  { id: "photo-shopping-bags", kind: "photo", text: "写真で一言：買い物袋で顔が見えないこの人、家に着いて最初の一言は？", image: "shopping-bags", imageDesc: "ショッピングモールで、顔が隠れるほど大量の買い物袋と箱を抱えている人の写真" },
  { id: "photo-empty-fridge", kind: "photo", text: "写真で一言：空っぽの冷蔵庫を見たこの人、なんて言ってる？", image: "empty-fridge", imageDesc: "何も入っていない冷蔵庫を開けて、頭を抱えてがっかりしている女性の写真" },
  { id: "photo-lights", kind: "photo", text: "写真で一言：電飾に絡まったこの人、助けを呼ぶ一言は？", image: "lights", imageDesc: "クリスマスの電飾コードに全身が絡まって、驚いた顔をしている男性の写真" },
  { id: "photo-cat-office", kind: "photo", text: "写真で一言：会議に出てる猫部長、なんて言ってる？", image: "cat-office", imageDesc: "猫がオフィスの椅子に座り、机の上のパソコンとマグカップの前にいる写真" },
  { id: "photo-dog-sunglasses", kind: "photo", text: "写真で一言：サングラスでキメてる犬、なんて言ってる？", image: "dog-sunglasses", imageDesc: "青いサングラスをかけた犬が砂浜で空を見上げている写真" },
  { id: "moshi-cat-manager", kind: "moshi", text: "もし猫がコンビニの店長だったら、最初に変えるルールは？" },
  { id: "moshi-traffic-light", kind: "moshi", text: "もし信号機に感情があったら、赤信号のとき何を考えている？" },
  { id: "moshi-fridge-rent", kind: "moshi", text: "もし冷蔵庫が家賃を請求してきたら、その理由は？" },
  { id: "moshi-moon-move", kind: "moshi", text: "もし隣の家に引っ越してきたのが宇宙人だったら、挨拶で何を持っていく？" },
  { id: "moshi-sock", kind: "moshi", text: "もし靴下が片方だけ家出したら、置き手紙には何と書いてある？" },
  { id: "moshi-elevator-love", kind: "moshi", text: "もしエレベーターが喋れたら、満員のときに何と言う？" },
  { id: "moshi-rain-fee", kind: "moshi", text: "もし雨が有料だったら、天気予報はどう変わる？" },
  { id: "moshi-shadow", kind: "moshi", text: "もし目覚まし時計が喋れたら、寝坊した朝に何と言う？" },
  { id: "moshi-goldfish", kind: "moshi", text: "もし金魚がスマホを持ったら、待ち受け画面は？" },
  { id: "moshi-phone-review", kind: "moshi", text: "もしスマホが持ち主を評価するアプリがあったら、通知の内容は？" },
  { id: "moshi-snowman-job", kind: "moshi", text: "もし雪だるまが夏に就職したら、どんな仕事？" },
  { id: "moshi-crow-mayor", kind: "moshi", text: "もしカラスが町内会長になったら、最初の回覧板の内容は？" },
  { id: "moshi-vending-omikuji", kind: "moshi", text: "もし自動販売機におみくじ機能が付いたら、大凶のとき何が出る？" },
  { id: "moshi-cloud-delivery", kind: "moshi", text: "もし宅配便の配達員がサンタだったら、置き配はどうなる？" },
  { id: "moshi-mirror", kind: "moshi", text: "もし鏡が正直すぎたら、朝いちばんに何と言う？" },
  { id: "moshi-train-oversleep", kind: "moshi", text: "もし電車が寝坊したら、駅のアナウンスは？" },
  { id: "moshi-plant-sns", kind: "moshi", text: "もし植物がSNSをしたら、バズる投稿は？" },
  { id: "moshi-sea-onsen", kind: "moshi", text: "もしコンビニの店員が全員忍者だったら、レジはどうなる？" },
  { id: "moshi-dog-judge", kind: "moshi", text: "もし犬が裁判官だったら、判決の決め方は？" },
  { id: "moshi-fuji-move", kind: "moshi", text: "もし電車の運転手が寝坊したら、駅のアナウンスは？" },
  { id: "moshi-robot-dream", kind: "moshi", text: "もしロボットが夢を見たら、どんな夢？" },
  { id: "moshi-ghost-house", kind: "moshi", text: "もし幽霊が引っ越し先を探したら、譲れない条件は？" },
  { id: "moshi-sun-vacation", kind: "moshi", text: "もし先生が宿題を忘れてきたら、言い訳は？" },
  { id: "moshi-library-meeting", kind: "moshi", text: "もし図書館の本たちが夜に会議したら、議題は？" },
  { id: "moshi-ant-olympic", kind: "moshi", text: "もしアリがオリンピックに出たら、得意種目は？" },
  { id: "moshi-lamp-uncle", kind: "moshi", text: "もし魔法のランプから普通のおじさんが出てきたら、願いごとの聞き方は？" },
  { id: "moshi-pirate-train", kind: "moshi", text: "もし海賊船が満員電車だったら、船長の掛け声は？" },
  { id: "moshi-umbrella", kind: "moshi", text: "もし傘が天気予報士になったら、雨の日のコメントは？" },
  { id: "konna-convenience", kind: "konna", text: "こんなコンビニは嫌だ。どんなの？" },
  { id: "konna-principal", kind: "konna", text: "こんな校長先生の話は嫌だ。どんなの？" },
  { id: "konna-vending", kind: "konna", text: "こんな自動販売機は嫌だ。どんなの？" },
  { id: "konna-wedding", kind: "konna", text: "こんな結婚式は嫌だ。どんなの？" },
  { id: "konna-weather", kind: "konna", text: "こんな天気予報は嫌だ。どんなの？" },
  { id: "konna-hospital", kind: "konna", text: "こんな病院は嫌だ。どんなの？" },
  { id: "konna-ramen", kind: "konna", text: "こんなラーメン屋は嫌だ。どんなの？" },
  { id: "konna-interview", kind: "konna", text: "こんな面接は嫌だ。どんなの？" },
  { id: "konna-salon", kind: "konna", text: "こんな美容院は嫌だ。どんなの？" },
  { id: "konna-sportsday", kind: "konna", text: "こんな運動会は嫌だ。どんなの？" },
  { id: "konna-library", kind: "konna", text: "こんな図書館は嫌だ。どんなの？" },
  { id: "konna-elevator", kind: "konna", text: "こんなエレベーターは嫌だ。どんなの？" },
  { id: "konna-sushi", kind: "konna", text: "こんな寿司屋は嫌だ。どんなの？" },
  { id: "konna-onsen", kind: "konna", text: "こんな温泉は嫌だ。どんなの？" },
  { id: "konna-cinema", kind: "konna", text: "こんな映画館は嫌だ。どんなの？" },
  { id: "konna-dentist", kind: "konna", text: "こんな歯医者は嫌だ。どんなの？" },
  { id: "konna-amusement", kind: "konna", text: "こんな遊園地は嫌だ。どんなの？" },
  { id: "konna-bakery", kind: "konna", text: "こんなパン屋は嫌だ。どんなの？" },
  { id: "konna-hotel", kind: "konna", text: "こんなホテルは嫌だ。どんなの？" },
  { id: "konna-aquarium", kind: "konna", text: "こんな水族館は嫌だ。どんなの？" },
  { id: "other-alien", kind: "other", text: "宇宙人が地球に来て最初に驚いたことは？" },
  { id: "other-cat-talk", kind: "other", text: "猫が人間の言葉を話せたら、最初に何と言う？" },
  { id: "other-ninja-job", kind: "other", text: "忍者が現代でアルバイトをするなら、何の仕事が向いている？" },
  { id: "other-fridge-meeting", kind: "other", text: "冷蔵庫の中身が会議をしたら、何を話し合う？" },
  { id: "other-dog-sns", kind: "other", text: "犬がSNSを始めたら、最初の投稿は？" },
  { id: "other-time-travel", kind: "other", text: "タイムマシンで江戸時代に行った現代人が一番困ることは？" },
  { id: "other-karaoke", kind: "other", text: "カラオケで絶対に歌ってはいけない曲のタイトルは？" },
  { id: "other-santa-summer", kind: "other", text: "サンタクロースの夏休みの過ごし方は？" },
  { id: "other-treasure", kind: "other", text: "海賊が宝箱を開けたら、中に入っていた意外なものは？" },
  { id: "other-snowman-letter", kind: "other", text: "雪だるまが夏に送ってきた手紙の内容は？" },
  { id: "other-detective", kind: "other", text: "探偵が事件現場で最初に見つけた、どうでもいい証拠は？" },
  { id: "other-dragon", kind: "other", text: "ドラゴンが消防士になった理由は？" },
  { id: "other-future-lunch", kind: "other", text: "未来の小学校の給食メニューは？" },
  { id: "other-king-gift", kind: "other", text: "王様が国民に配った、ありがた迷惑なものは？" },
  { id: "other-ai-human", kind: "other", text: "AIが人間らしくなろうとして、まず真似したことは？" },
  { id: "konna-train", kind: "konna", text: "こんな満員電車は嫌だ。どんなの？" },
  { id: "konna-boss", kind: "konna", text: "こんな上司は嫌だ。どんなの？" },
  { id: "konna-school-lunch", kind: "konna", text: "こんな給食は嫌だ。どんなの？" },
  { id: "konna-alarm", kind: "konna", text: "こんな目覚まし時計は嫌だ。どんなの？" },
  { id: "konna-group-chat", kind: "konna", text: "こんなグループLINEは嫌だ。どんなの？" },
  { id: "konna-umbrella-stand", kind: "konna", text: "こんな傘立ては嫌だ。どんなの？" },
  { id: "konna-parttime", kind: "konna", text: "こんなバイト先は嫌だ。どんなの？" },
  { id: "konna-remote-meeting", kind: "konna", text: "こんなオンライン会議は嫌だ。どんなの？" },
  { id: "other-oversleep", kind: "other", text: "寝坊した朝、玄関を出る前に言った一言は？" },
  { id: "other-convenience-register", kind: "other", text: "コンビニのレジで店員さんが急に言い出した意外な一言は？" },
  { id: "other-mom-call", kind: "other", text: "お母さんからの着信に出たら、最初の一言は？" },
  { id: "other-train-announce", kind: "other", text: "電車の車内アナウンスで、乗客が全員ざわついた一言は？" },
  { id: "other-fridge-note", kind: "other", text: "冷蔵庫に貼ってあった家族のメモ、なんて書いてあった？" },
  { id: "other-wifi-name", kind: "other", text: "近所のWi-Fiの名前で一番笑ったのは？" },
  { id: "other-suitcase", kind: "other", text: "旅行のスーツケースを開けたら、入っていた意外なものは？" },
  { id: "other-classroom", kind: "other", text: "授業中に先生が言った、教室が静まり返った一言は？" },
  { id: "moshi-convenience-bento", kind: "moshi", text: "もしコンビニのおにぎりが喋れたら、棚で何と言っている？" },
  { id: "moshi-umbrella-stand-talk", kind: "moshi", text: "もし忘れられた傘が喋れたら、持ち主に何と言う？" },
  { id: "konna2-1", kind: "konna", text: "こんなコンビニ店員は嫌だ。どんなの？" },
  { id: "konna2-2", kind: "konna", text: "こんなタクシー運転手は嫌だ。どんなの？" },
  { id: "konna2-3", kind: "konna", text: "こんな美容師は嫌だ。どんなの？" },
  { id: "konna2-5", kind: "konna", text: "こんな引っ越し業者は嫌だ。どんなの？" },
  { id: "konna2-6", kind: "konna", text: "こんな宅配便は嫌だ。どんなの？" },
  { id: "konna2-7", kind: "konna", text: "こんなカラオケ店員は嫌だ。どんなの？" },
  { id: "konna2-8", kind: "konna", text: "こんな居酒屋は嫌だ。どんなの？" },
  { id: "konna2-9", kind: "konna", text: "こんな回転寿司は嫌だ。どんなの？" },
  { id: "konna2-10", kind: "konna", text: "こんな銭湯は嫌だ。どんなの？" },
  { id: "konna2-11", kind: "konna", text: "こんなプールは嫌だ。どんなの？" },
  { id: "konna2-12", kind: "konna", text: "こんなキャンプ場は嫌だ。どんなの？" },
  { id: "konna2-13", kind: "konna", text: "こんな動物園は嫌だ。どんなの？" },
  { id: "konna2-14", kind: "konna", text: "こんな水族館のショーは嫌だ。どんなの？" },
  { id: "konna2-15", kind: "konna", text: "こんなお化け屋敷は嫌だ。どんなの？" },
  { id: "konna2-16", kind: "konna", text: "こんな占い師は嫌だ。どんなの？" },
  { id: "konna2-17", kind: "konna", text: "こんな家庭教師は嫌だ。どんなの？" },
  { id: "konna2-18", kind: "konna", text: "こんな塾の先生は嫌だ。どんなの？" },
  { id: "konna2-19", kind: "konna", text: "こんな部活の顧問は嫌だ。どんなの？" },
  { id: "konna2-20", kind: "konna", text: "こんな生徒会長は嫌だ。どんなの？" },
  { id: "konna2-21", kind: "konna", text: "こんな町内会長は嫌だ。どんなの？" },
  { id: "konna2-22", kind: "konna", text: "こんな大家さんは嫌だ。どんなの？" },
  { id: "konna2-23", kind: "konna", text: "こんな不動産屋は嫌だ。どんなの？" },
  { id: "konna2-24", kind: "konna", text: "こんな銀行員は嫌だ。どんなの？" },
  { id: "konna2-25", kind: "konna", text: "こんな郵便局員は嫌だ。どんなの？" },
  { id: "konna2-26", kind: "konna", text: "こんな交番のお巡りさんは嫌だ。どんなの？" },
  { id: "konna2-27", kind: "konna", text: "こんな消防士は嫌だ。どんなの？" },
  { id: "konna2-28", kind: "konna", text: "こんな救急車は嫌だ。どんなの？" },
  { id: "konna2-29", kind: "konna", text: "こんなバスの運転手は嫌だ。どんなの？" },
  { id: "konna2-30", kind: "konna", text: "こんな飛行機のパイロットは嫌だ。どんなの？" },
  { id: "aruaru-1", kind: "aruaru", text: "コンビニバイトあるあるを教えて" },
  { id: "aruaru-2", kind: "aruaru", text: "満員電車あるあるを教えて" },
  { id: "aruaru-3", kind: "aruaru", text: "寝坊した朝あるあるを教えて" },
  { id: "aruaru-4", kind: "aruaru", text: "テスト前日あるあるを教えて" },
  { id: "aruaru-5", kind: "aruaru", text: "給食の時間あるあるを教えて" },
  { id: "aruaru-6", kind: "aruaru", text: "部活の朝練あるあるを教えて" },
  { id: "aruaru-7", kind: "aruaru", text: "オンライン会議あるあるを教えて" },
  { id: "aruaru-8", kind: "aruaru", text: "実家に帰省あるあるを教えて" },
  { id: "aruaru-9", kind: "aruaru", text: "一人暮らしあるあるを教えて" },
  { id: "aruaru-10", kind: "aruaru", text: "引っ越し初日あるあるを教えて" },
  { id: "aruaru-11", kind: "aruaru", text: "スーパーのレジ待ちあるあるを教えて" },
  { id: "aruaru-12", kind: "aruaru", text: "雨の日の傘あるあるを教えて" },
  { id: "aruaru-13", kind: "aruaru", text: "スマホの充電が1%あるあるを教えて" },
  { id: "aruaru-14", kind: "aruaru", text: "グループLINEあるあるを教えて" },
  { id: "aruaru-15", kind: "aruaru", text: "美容院での会話あるあるを教えて" },
  { id: "aruaru-16", kind: "aruaru", text: "歯医者の待合室あるあるを教えて" },
  { id: "aruaru-17", kind: "aruaru", text: "カラオケあるあるを教えて" },
  { id: "aruaru-18", kind: "aruaru", text: "居酒屋の注文あるあるを教えて" },
  { id: "aruaru-19", kind: "aruaru", text: "旅行の準備あるあるを教えて" },
  { id: "aruaru-20", kind: "aruaru", text: "大掃除あるあるを教えて" },
  { id: "aruaru-21", kind: "aruaru", text: "正月あるあるを教えて" },
  { id: "aruaru-22", kind: "aruaru", text: "夏休みの宿題あるあるを教えて" },
  { id: "aruaru-23", kind: "aruaru", text: "冬の布団から出られない朝あるあるを教えて" },
  { id: "aruaru-24", kind: "aruaru", text: "エレベーターで二人きりあるあるを教えて" },
  { id: "aruaru-25", kind: "aruaru", text: "自動販売機の前あるあるを教えて" },
  { id: "serifu-1", kind: "serifu", text: "「……で、結局どうなったの？」この前に何があった？" },
  { id: "serifu-2", kind: "serifu", text: "店員「申し訳ございません、その商品は…」続きをどうぞ" },
  { id: "serifu-3", kind: "serifu", text: "先生「今日は大事な話があります」その内容は？" },
  { id: "serifu-4", kind: "serifu", text: "母「ちょっと、こっち来なさい」何がバレた？" },
  { id: "serifu-5", kind: "serifu", text: "上司「君にしか頼めない仕事がある」その仕事とは？" },
  { id: "serifu-6", kind: "serifu", text: "「これ、誰の仕業？」と聞かれて全員が黙った理由は？" },
  { id: "serifu-7", kind: "serifu", text: "アナウンス「お客様にお知らせいたします」続きは？" },
  { id: "serifu-8", kind: "serifu", text: "「信じられないかもしれませんが…」何が起きた？" },
  { id: "serifu-9", kind: "serifu", text: "友達「今から言うこと、誰にも言わないで」その内容は？" },
  { id: "serifu-10", kind: "serifu", text: "医者「大丈夫です、ただの…」続きをどうぞ" },
  { id: "serifu-11", kind: "serifu", text: "「あれ、鍵どこやったっけ」このあと起きたことは？" },
  { id: "serifu-12", kind: "serifu", text: "彼女「私と仕事、どっちが大事なの？」最悪の答えは？" },
  { id: "serifu-13", kind: "serifu", text: "「本日のおすすめは…」店員が言った意外な一品は？" },
  { id: "serifu-14", kind: "serifu", text: "校長「諸君、私は…」続きをどうぞ" },
  { id: "serifu-15", kind: "serifu", text: "「3、2、1…」カウントダウンのあと何が起きた？" },
  { id: "serifu-16", kind: "serifu", text: "祖母「昔はねえ…」から始まる意外な話は？" },
  { id: "serifu-17", kind: "serifu", text: "「充電が切れる前に言うけど…」最後の一言は？" },
  { id: "serifu-18", kind: "serifu", text: "面接官「最後に何か質問はありますか？」攻めた質問は？" },
  { id: "serifu-19", kind: "serifu", text: "「犯人はこの中にいる！」探偵が指さしたのは誰？なぜ？" },
  { id: "serifu-20", kind: "serifu", text: "天気予報「明日の天気は…」衝撃の予報は？" },
  { id: "naming-1", kind: "naming", text: "寝坊しても間に合う目覚まし時計の商品名は？" },
  { id: "naming-2", kind: "naming", text: "絶対に売れなさそうなコンビニおにぎりの具と名前は？" },
  { id: "naming-3", kind: "naming", text: "行列ができるラーメン屋の店名は？" },
  { id: "naming-4", kind: "naming", text: "雨の日だけ開く傘屋さんの名前は？" },
  { id: "naming-5", kind: "naming", text: "猫が店長のカフェの名前は？" },
  { id: "naming-6", kind: "naming", text: "筋肉ムキムキの人が集まる銭湯の名前は？" },
  { id: "naming-7", kind: "naming", text: "一口で目が覚める眠気覚ましドリンクの名前は？" },
  { id: "naming-8", kind: "naming", text: "忘れ物が必ず見つかるサービスの名前は？" },
  { id: "naming-9", kind: "naming", text: "お母さんの小言を翻訳してくれるアプリの名前は？" },
  { id: "naming-10", kind: "naming", text: "満員電車を快適にする新商品の名前は？" },
  { id: "naming-11", kind: "naming", text: "宿題を代わりにやってくれるロボットの名前は？" },
  { id: "naming-12", kind: "naming", text: "冷蔵庫の残り物でごちそうを作る料理番組のタイトルは？" },
  { id: "naming-13", kind: "naming", text: "寝る前に読むと必ず眠くなる本のタイトルは？" },
  { id: "naming-14", kind: "naming", text: "カラオケで絶対に盛り上がる新曲のタイトルは？" },
  { id: "naming-15", kind: "naming", text: "宇宙人が経営する居酒屋の名前は？" },
  { id: "naming-16", kind: "naming", text: "忍者がやっている宅配サービスの名前は？" },
  { id: "naming-17", kind: "naming", text: "おじいちゃんが作ったスマホゲームのタイトルは？" },
  { id: "naming-18", kind: "naming", text: "行ったら二度と帰れない遊園地のアトラクション名は？" },
  { id: "naming-19", kind: "naming", text: "食べると10歳若返る飴の名前は？" },
  { id: "naming-20", kind: "naming", text: "上司の機嫌が分かる天気予報アプリの名前は？" },
  { id: "excuse-1", kind: "excuse", text: "遅刻したときの、思わず許してしまう言い訳は？" },
  { id: "excuse-2", kind: "excuse", text: "宿題を忘れたときの天才的な言い訳は？" },
  { id: "excuse-3", kind: "excuse", text: "ダイエット中にケーキを食べた言い訳は？" },
  { id: "excuse-4", kind: "excuse", text: "スマホを落として画面が割れた言い訳は？" },
  { id: "excuse-5", kind: "excuse", text: "約束をすっぽかしたときの言い訳は？" },
  { id: "excuse-6", kind: "excuse", text: "会議で寝てしまったときの言い訳は？" },
  { id: "excuse-7", kind: "excuse", text: "冷蔵庫のプリンを勝手に食べた言い訳は？" },
  { id: "excuse-8", kind: "excuse", text: "テストで0点を取ったときの言い訳は？" },
  { id: "excuse-9", kind: "excuse", text: "傘を電車に忘れたときの言い訳は？" },
  { id: "excuse-10", kind: "excuse", text: "財布を忘れてご飯を奢ってもらう言い訳は？" },
  { id: "excuse-11", kind: "excuse", text: "部屋が散らかっている理由の言い訳は？" },
  { id: "excuse-12", kind: "excuse", text: "ゲームをやりすぎて朝になった言い訳は？" },
  { id: "excuse-13", kind: "excuse", text: "洗濯物を干し忘れた言い訳は？" },
  { id: "excuse-14", kind: "excuse", text: "誕生日を忘れていたときの言い訳は？" },
  { id: "excuse-15", kind: "excuse", text: "遅れてきた配達員さんの言い訳は？" },
  { id: "moshi2-1", kind: "moshi", text: "もし学校のチャイムが歌だったら、どんな歌？" },
  { id: "moshi2-2", kind: "moshi", text: "もしコンビニが24時間じゃなくなったら、夜中に何が起きる？" },
  { id: "moshi2-3", kind: "moshi", text: "もし電車が喋れたら、満員のときに何と言う？" },
  { id: "moshi2-4", kind: "moshi", text: "もしお母さんが忍者だったら、家事はどうなる？" },
  { id: "moshi2-5", kind: "moshi", text: "もしスマホの充電が感情で減ったら、どんなとき減る？" },
  { id: "moshi2-6", kind: "moshi", text: "もし給食のメニューを生徒が決められたら、毎日何になる？" },
  { id: "moshi2-7", kind: "moshi", text: "もし雨がジュースだったら、傘はどう変わる？" },
  { id: "moshi2-8", kind: "moshi", text: "もし先生がロボットだったら、宿題はどうなる？" },
  { id: "moshi2-9", kind: "moshi", text: "もし冷蔵庫がダイエットを始めたら、中身はどうなる？" },
  { id: "moshi2-10", kind: "moshi", text: "もしエスカレーターが逆向きに動いたら、みんな何と言う？" },
  { id: "moshi2-11", kind: "moshi", text: "もし目覚ましが二度寝を勧めてきたら、何と言う？" },
  { id: "moshi2-12", kind: "moshi", text: "もし財布が喋れたら、買い物のときに何と言う？" },
  { id: "moshi2-13", kind: "moshi", text: "もしカラオケの採点が正直すぎたら、コメントは？" },
  { id: "moshi2-14", kind: "moshi", text: "もし信号が気分で色を変えたら、交差点はどうなる？" },
  { id: "moshi2-15", kind: "moshi", text: "もし布団が話しかけてきたら、朝に何と言う？" },
  { id: "other2-1", kind: "other", text: "コンビニで一番高い買い物をした人の正体は？" },
  { id: "other2-2", kind: "other", text: "エレベーターで一緒になった人が急に始めたことは？" },
  { id: "other2-3", kind: "other", text: "自動販売機の下に落ちていた意外なものは？" },
  { id: "other2-4", kind: "other", text: "教室の黒板に書いてあった謎の落書きは？" },
  { id: "other2-5", kind: "other", text: "おばあちゃんのバッグから出てきた意外なものは？" },
  { id: "other2-6", kind: "other", text: "満員電車で聞こえた衝撃の一言は？" },
  { id: "other2-7", kind: "other", text: "スーパーの試食コーナーで起きた事件は？" },
  { id: "other2-8", kind: "other", text: "引っ越し先の部屋に残されていたものは？" },
  { id: "other2-9", kind: "other", text: "カラオケで隣の部屋から聞こえた歌声の正体は？" },
  { id: "other2-10", kind: "other", text: "歯医者で口を開けたまま言われた一言は？" },
  { id: "other2-11", kind: "other", text: "卒業アルバムの寄せ書きで一番謎だった一文は？" },
  // ---- ここから増量分 778問（2026-12-23 統合。テキスト: prompts-1000.json、
  // ---- 読み上げMP3は public/assets/<id>.mp3 に同梱。写真お題は従来どおり6問） ----
  { id: "aruaru2-001", kind: "aruaru", text: "初詣の行列あるあるを教えて" },
  { id: "aruaru2-002", kind: "aruaru", text: "花見の場所取りあるあるを教えて" },
  { id: "aruaru2-003", kind: "aruaru", text: "バーベキューあるあるを教えて" },
  { id: "aruaru2-004", kind: "aruaru", text: "海水浴あるあるを教えて" },
  { id: "aruaru2-005", kind: "aruaru", text: "プールあるあるを教えて" },
  { id: "aruaru2-006", kind: "aruaru", text: "キャンプあるあるを教えて" },
  { id: "aruaru2-007", kind: "aruaru", text: "紅葉狩りあるあるを教えて" },
  { id: "aruaru2-008", kind: "aruaru", text: "雪かきあるあるを教えて" },
  { id: "aruaru2-009", kind: "aruaru", text: "梅雨の洗濯物あるあるを教えて" },
  { id: "aruaru2-010", kind: "aruaru", text: "台風の日あるあるを教えて" },
  { id: "aruaru2-011", kind: "aruaru", text: "猛暑日あるあるを教えて" },
  { id: "aruaru2-012", kind: "aruaru", text: "健康診断あるあるを教えて" },
  { id: "aruaru2-013", kind: "aruaru", text: "予防接種あるあるを教えて" },
  { id: "aruaru2-014", kind: "aruaru", text: "風邪をひいたときあるあるを教えて" },
  { id: "aruaru2-015", kind: "aruaru", text: "ジムの初日あるあるを教えて" },
  { id: "aruaru2-016", kind: "aruaru", text: "ランニングあるあるを教えて" },
  { id: "aruaru2-017", kind: "aruaru", text: "ヨガ教室あるあるを教えて" },
  { id: "aruaru2-018", kind: "aruaru", text: "温泉旅行あるあるを教えて" },
  { id: "aruaru2-019", kind: "aruaru", text: "新幹線の座席あるあるを教えて" },
  { id: "aruaru2-020", kind: "aruaru", text: "飛行機の機内あるあるを教えて" },
  { id: "aruaru2-021", kind: "aruaru", text: "高速道路のサービスエリアあるあるを教えて" },
  { id: "aruaru2-022", kind: "aruaru", text: "ドライブ中の渋滞あるあるを教えて" },
  { id: "aruaru2-023", kind: "aruaru", text: "自転車のパンクあるあるを教えて" },
  { id: "aruaru2-024", kind: "aruaru", text: "駅のホームで電車を待つときあるあるを教えて" },
  { id: "aruaru2-025", kind: "aruaru", text: "バスの車内あるあるを教えて" },
  { id: "aruaru2-026", kind: "aruaru", text: "タクシーの中あるあるを教えて" },
  { id: "aruaru2-027", kind: "aruaru", text: "役所の窓口待ちあるあるを教えて" },
  { id: "aruaru2-028", kind: "aruaru", text: "銀行ATMの列あるあるを教えて" },
  { id: "aruaru2-029", kind: "aruaru", text: "郵便局の窓口あるあるを教えて" },
  { id: "aruaru2-030", kind: "aruaru", text: "図書館で勉強あるあるを教えて" },
  { id: "aruaru2-031", kind: "aruaru", text: "映画館のポップコーンあるあるを教えて" },
  { id: "aruaru2-032", kind: "aruaru", text: "遊園地の行列あるあるを教えて" },
  { id: "aruaru2-033", kind: "aruaru", text: "水族館あるあるを教えて" },
  { id: "aruaru2-034", kind: "aruaru", text: "動物園あるあるを教えて" },
  { id: "aruaru2-035", kind: "aruaru", text: "美術館あるあるを教えて" },
  { id: "aruaru2-036", kind: "aruaru", text: "ライブ会場あるあるを教えて" },
  { id: "aruaru2-037", kind: "aruaru", text: "野球観戦あるあるを教えて" },
  { id: "aruaru2-038", kind: "aruaru", text: "サッカー観戦あるあるを教えて" },
  { id: "aruaru2-039", kind: "aruaru", text: "結婚式の受付あるあるを教えて" },
  { id: "aruaru2-040", kind: "aruaru", text: "同窓会あるあるを教えて" },
  { id: "aruaru2-041", kind: "aruaru", text: "忘年会あるあるを教えて" },
  { id: "aruaru2-042", kind: "aruaru", text: "新年会あるあるを教えて" },
  { id: "aruaru2-043", kind: "aruaru", text: "歓送迎会あるあるを教えて" },
  { id: "aruaru2-044", kind: "aruaru", text: "誕生日パーティーあるあるを教えて" },
  { id: "aruaru2-045", kind: "aruaru", text: "ハロウィンあるあるを教えて" },
  { id: "aruaru2-046", kind: "aruaru", text: "クリスマスあるあるを教えて" },
  { id: "aruaru2-047", kind: "aruaru", text: "バレンタインデーあるあるを教えて" },
  { id: "aruaru2-048", kind: "aruaru", text: "母の日・父の日あるあるを教えて" },
  { id: "aruaru2-049", kind: "aruaru", text: "敬老の日あるあるを教えて" },
  { id: "aruaru2-050", kind: "aruaru", text: "断捨離あるあるを教えて" },
  { id: "aruaru2-051", kind: "aruaru", text: "フリーマーケットあるあるを教えて" },
  { id: "aruaru2-052", kind: "aruaru", text: "フリマアプリの出品あるあるを教えて" },
  { id: "aruaru2-053", kind: "aruaru", text: "スマホの写真整理あるあるを教えて" },
  { id: "aruaru2-054", kind: "aruaru", text: "パスワード入力あるあるを教えて" },
  { id: "aruaru2-055", kind: "aruaru", text: "Wi-Fiがつながらないときあるあるを教えて" },
  { id: "aruaru2-056", kind: "aruaru", text: "パソコンのアップデートあるあるを教えて" },
  { id: "aruaru2-057", kind: "aruaru", text: "オンライン授業あるあるを教えて" },
  { id: "aruaru2-058", kind: "aruaru", text: "在宅勤務あるあるを教えて" },
  { id: "aruaru2-059", kind: "aruaru", text: "出張あるあるを教えて" },
  { id: "aruaru2-060", kind: "aruaru", text: "残業中の夜食あるあるを教えて" },
  { id: "aruaru2-061", kind: "aruaru", text: "朝礼あるあるを教えて" },
  { id: "aruaru2-062", kind: "aruaru", text: "修学旅行あるあるを教えて" },
  { id: "aruaru2-063", kind: "aruaru", text: "文化祭あるあるを教えて" },
  { id: "aruaru2-064", kind: "aruaru", text: "卒業式あるあるを教えて" },
  { id: "aruaru2-065", kind: "aruaru", text: "入学式あるあるを教えて" },
  { id: "aruaru2-066", kind: "aruaru", text: "始業式の朝あるあるを教えて" },
  { id: "aruaru2-067", kind: "aruaru", text: "夏祭りの屋台あるあるを教えて" },
  { id: "aruaru2-068", kind: "aruaru", text: "初売り・福袋あるあるを教えて" },
  { id: "aruaru2-069", kind: "aruaru", text: "セール会場あるあるを教えて" },
  { id: "aruaru2-070", kind: "aruaru", text: "試着室あるあるを教えて" },
  { id: "aruaru2-071", kind: "aruaru", text: "100円ショップあるあるを教えて" },
  { id: "aruaru2-072", kind: "aruaru", text: "ホームセンターあるあるを教えて" },
  { id: "aruaru2-073", kind: "aruaru", text: "本屋での立ち読みあるあるを教えて" },
  { id: "aruaru2-074", kind: "aruaru", text: "犬の散歩あるあるを教えて" },
  { id: "aruaru2-075", kind: "aruaru", text: "朝のゴミ出しあるあるを教えて" },
  { id: "serifu2-001", kind: "serifu", text: "駅員「この電車は…」続きをどうぞ" },
  { id: "serifu2-002", kind: "serifu", text: "パイロット「機長からお知らせします」意外な内容は？" },
  { id: "serifu2-003", kind: "serifu", text: "バスの運転手「次の停留所は…」衝撃の案内は？" },
  { id: "serifu2-004", kind: "serifu", text: "店長「実はこの店には秘密があって…」その秘密とは？" },
  { id: "serifu2-005", kind: "serifu", text: "祖父「わしの若い頃はな…」意外な武勇伝は？" },
  { id: "serifu2-006", kind: "serifu", text: "幼稚園児「先生、あのね…」衝撃の報告は？" },
  { id: "serifu2-007", kind: "serifu", text: "飼い猫の「にゃーん」を翻訳したら、何と言っていた？" },
  { id: "serifu2-008", kind: "serifu", text: "ロボット「私には感情が…」続きをどうぞ" },
  { id: "serifu2-009", kind: "serifu", text: "幽霊「うらめしや〜」の次に言った意外な一言は？" },
  { id: "serifu2-010", kind: "serifu", text: "サンタ「今年のプレゼントは…」続きをどうぞ" },
  { id: "serifu2-011", kind: "serifu", text: "占い師「あなたには…が見えます」何が見えた？" },
  { id: "serifu2-012", kind: "serifu", text: "魔法使い「呪文を間違えた！」何が起きた？" },
  { id: "serifu2-013", kind: "serifu", text: "海賊「宝の地図には…」意外な注意書きは？" },
  { id: "serifu2-014", kind: "serifu", text: "探偵「証拠は揃いました」意外な証拠は？" },
  { id: "serifu2-015", kind: "serifu", text: "犯人「まさかバレるとは…」何でバレた？" },
  { id: "serifu2-016", kind: "serifu", text: "裁判官「静粛に！」そのあと起きたことは？" },
  { id: "serifu2-017", kind: "serifu", text: "優勝選手「勝因は…」インタビューでの意外な答えは？" },
  { id: "serifu2-018", kind: "serifu", text: "チームの監督「今日の作戦は…」驚きの作戦は？" },
  { id: "serifu2-019", kind: "serifu", text: "スポーツ実況「これはすごい！」何が起きた？" },
  { id: "serifu2-020", kind: "serifu", text: "アナウンサー「速報です」意外なニュースは？" },
  { id: "serifu2-021", kind: "serifu", text: "先生「テストの結果を返します」そのあとの一言は？" },
  { id: "serifu2-022", kind: "serifu", text: "部長「この数字、どういうことかね？」部下の珍回答は？" },
  { id: "serifu2-023", kind: "serifu", text: "先輩「社会人の基本はな…」意外な教えは？" },
  { id: "serifu2-024", kind: "serifu", text: "新入社員「質問があります」攻めた質問は？" },
  { id: "serifu2-025", kind: "serifu", text: "お客様「責任者を呼んでください」その理由は？" },
  { id: "serifu2-026", kind: "serifu", text: "配達員「お届け物です」意外な中身は？" },
  { id: "serifu2-027", kind: "serifu", text: "警察官「ちょっとお話をうかがいます」何の話？" },
  { id: "serifu2-028", kind: "serifu", text: "消防士「避難してください！」意外な避難の理由は？" },
  { id: "serifu2-029", kind: "serifu", text: "薬剤師「このお薬は…」意外な注意事項は？" },
  { id: "serifu2-030", kind: "serifu", text: "美容師「今日はどうされますか？」客の意外な注文は？" },
  { id: "serifu2-031", kind: "serifu", text: "タクシー運転手「どちらまで？」客の意外な答えは？" },
  { id: "serifu2-032", kind: "serifu", text: "車掌「車内検札をいたします」乗客の珍しい反応は？" },
  { id: "serifu2-033", kind: "serifu", text: "客室乗務員「何かお困りですか？」乗客の困りごとは？" },
  { id: "serifu2-034", kind: "serifu", text: "ホテルのフロント「ご予約のお名前は？」意外な答えは？" },
  { id: "serifu2-035", kind: "serifu", text: "シェフ「味はいかがですか？」客の意外な一言は？" },
  { id: "serifu2-036", kind: "serifu", text: "寿司職人「おまかせで承りました」出した意外なネタは？" },
  { id: "serifu2-037", kind: "serifu", text: "バーテンダー「いつものですか？」常連客の答えは？" },
  { id: "serifu2-038", kind: "serifu", text: "図書館員「お静かにお願いします」そのあと起きたことは？" },
  { id: "serifu2-039", kind: "serifu", text: "郵便配達員「速達です」受け取った人の反応は？" },
  { id: "serifu2-040", kind: "serifu", text: "引っ越し業者「この箱、中身は何ですか？」客の答えは？" },
  { id: "serifu2-041", kind: "serifu", text: "修理屋「故障の原因が分かりました」意外な原因は？" },
  { id: "serifu2-042", kind: "serifu", text: "大工「この家には欠陥がありまして…」その欠陥とは？" },
  { id: "serifu2-043", kind: "serifu", text: "農家「今年の出来は…」意外な報告は？" },
  { id: "serifu2-044", kind: "serifu", text: "漁師「今日の大物は…」釣れた意外なものは？" },
  { id: "serifu2-045", kind: "serifu", text: "登山ガイド「頂上まであと少しです」そのあと起きたことは？" },
  { id: "serifu2-046", kind: "serifu", text: "キャンプ場の管理人「夜間のご注意ですが…」意外な注意事項は？" },
  { id: "serifu2-047", kind: "serifu", text: "温泉の番頭「お湯加減はいかがですか？」客の答えは？" },
  { id: "serifu2-048", kind: "serifu", text: "銭湯の常連「あんた、若いねえ」続きの一言は？" },
  { id: "serifu2-049", kind: "serifu", text: "結婚式の司会「それでは新郎からご挨拶を」意外な挨拶は？" },
  { id: "serifu2-050", kind: "serifu", text: "卒業式の送辞「先輩方へ…」意外な内容は？" },
  { id: "serifu2-051", kind: "serifu", text: "入学式の新入生代表「誓いの言葉」意外な誓いは？" },
  { id: "serifu2-052", kind: "serifu", text: "運動会のアナウンス「次の競技は…」意外な競技は？" },
  { id: "serifu2-053", kind: "serifu", text: "学芸会のナレーション「むかしむかし…」意外な展開は？" },
  { id: "serifu2-054", kind: "serifu", text: "ラジオDJ「リクエスト曲は…」意外な曲名は？" },
  { id: "serifu2-055", kind: "serifu", text: "テレビ通販「なんと今回は！」意外な特典は？" },
  { id: "serifu2-056", kind: "serifu", text: "オークションの司会「さあ、いくらから？」意外な出品物は？" },
  { id: "serifu2-057", kind: "serifu", text: "クイズ番組の司会「ファイナルアンサー？」挑戦者の珍回答は？" },
  { id: "serifu2-058", kind: "serifu", text: "宝くじ売り場「当選番号は…」聞いた人の反応は？" },
  { id: "serifu2-059", kind: "serifu", text: "駅の売店「発車まであと少しです」客が買った意外なものは？" },
  { id: "serifu2-060", kind: "serifu", text: "道の駅の店員「地元の名物は…」意外な名物は？" },
  { id: "serifu2-061", kind: "serifu", text: "電話の相手「もしもし、実は…」衝撃の告白は？" },
  { id: "serifu2-062", kind: "serifu", text: "留守番電話「ピーっという発信音のあとに…」意外なメッセージは？" },
  { id: "serifu2-063", kind: "serifu", text: "スマホの音声アシスタント「はい、何でしょう？」意外な回答は？" },
  { id: "serifu2-064", kind: "serifu", text: "ドラマのナレーション「そのとき、事件は起きた」意外な事件は？" },
  { id: "serifu2-065", kind: "serifu", text: "昔話の語り手「めでたしめでたし」の前に起きた意外なことは？" },
  { id: "serifu2-066", kind: "serifu", text: "ヒーロー「正義は勝つ！」悪役の意外な返事は？" },
  { id: "serifu2-067", kind: "serifu", text: "悪役「ふははは…」意外な弱点の告白は？" },
  { id: "serifu2-068", kind: "serifu", text: "お姫様「助けて！」駆けつけたのは誰？" },
  { id: "serifu2-069", kind: "serifu", text: "王様「余の宝は…」意外な宝物は？" },
  { id: "serifu2-070", kind: "serifu", text: "忍者「拙者の任務は…」意外な任務は？" },
  { id: "serifu2-071", kind: "serifu", text: "侍「拙者、不覚…」何があった？" },
  { id: "serifu2-072", kind: "serifu", text: "宇宙人「地球の皆さん、こんにちは」第一声の続きは？" },
  { id: "serifu2-073", kind: "serifu", text: "未来人「その道具は危険だ」何の道具のこと？" },
  { id: "serifu2-074", kind: "serifu", text: "タイムトラベラー「歴史が変わってしまう！」何をした？" },
  { id: "serifu2-075", kind: "serifu", text: "ドローン「配送が完了しました」意外な届け先は？" },
  { id: "serifu2-076", kind: "serifu", text: "眼鏡屋「視力検査の結果は…」意外な結果は？" },
  { id: "serifu2-077", kind: "serifu", text: "靴屋「サイズはいかがですか？」客の答えは？" },
  { id: "serifu2-078", kind: "serifu", text: "花屋「どなたへのお花ですか？」客の答えは？" },
  { id: "serifu2-079", kind: "serifu", text: "本屋の店員「お探しの本はございますか？」客の探し物は？" },
  { id: "serifu2-080", kind: "serifu", text: "駄菓子屋のおばちゃん「毎度！」子どもの意外な注文は？" },
  { id: "konna2-001", kind: "konna", text: "こんなスーパーは嫌だ。どんなの？" },
  { id: "konna2-002", kind: "konna", text: "こんなドラッグストアは嫌だ。どんなの？" },
  { id: "konna2-003", kind: "konna", text: "こんな本屋は嫌だ。どんなの？" },
  { id: "konna2-004", kind: "konna", text: "こんな文房具屋は嫌だ。どんなの？" },
  { id: "konna2-005", kind: "konna", text: "こんな花屋は嫌だ。どんなの？" },
  { id: "konna2-006", kind: "konna", text: "こんなケーキ屋は嫌だ。どんなの？" },
  { id: "konna2-007", kind: "konna", text: "こんな焼肉屋は嫌だ。どんなの？" },
  { id: "konna2-008", kind: "konna", text: "こんなファミレスは嫌だ。どんなの？" },
  { id: "konna2-009", kind: "konna", text: "こんなカフェは嫌だ。どんなの？" },
  { id: "konna2-010", kind: "konna", text: "こんな牛丼屋は嫌だ。どんなの？" },
  { id: "konna2-011", kind: "konna", text: "こんなピザ屋は嫌だ。どんなの？" },
  { id: "konna2-012", kind: "konna", text: "こんなハンバーガーショップは嫌だ。どんなの？" },
  { id: "konna2-013", kind: "konna", text: "こんな定食屋は嫌だ。どんなの？" },
  { id: "konna2-014", kind: "konna", text: "こんなカレー屋は嫌だ。どんなの？" },
  { id: "konna2-015", kind: "konna", text: "こんなお好み焼き屋は嫌だ。どんなの？" },
  { id: "konna2-016", kind: "konna", text: "こんなたこ焼き屋は嫌だ。どんなの？" },
  { id: "konna2-017", kind: "konna", text: "こんな駄菓子屋は嫌だ。どんなの？" },
  { id: "konna2-018", kind: "konna", text: "こんな八百屋は嫌だ。どんなの？" },
  { id: "konna2-019", kind: "konna", text: "こんな魚屋は嫌だ。どんなの？" },
  { id: "konna2-020", kind: "konna", text: "こんな肉屋は嫌だ。どんなの？" },
  { id: "konna2-021", kind: "konna", text: "こんなクリーニング店は嫌だ。どんなの？" },
  { id: "konna2-022", kind: "konna", text: "こんなコインランドリーは嫌だ。どんなの？" },
  { id: "konna2-023", kind: "konna", text: "こんな靴屋は嫌だ。どんなの？" },
  { id: "konna2-024", kind: "konna", text: "こんな眼鏡屋は嫌だ。どんなの？" },
  { id: "konna2-025", kind: "konna", text: "こんなペットショップは嫌だ。どんなの？" },
  { id: "konna2-026", kind: "konna", text: "こんなホームセンターは嫌だ。どんなの？" },
  { id: "konna2-027", kind: "konna", text: "こんな家電量販店は嫌だ。どんなの？" },
  { id: "konna2-028", kind: "konna", text: "こんな100円ショップは嫌だ。どんなの？" },
  { id: "konna2-029", kind: "konna", text: "こんなリサイクルショップは嫌だ。どんなの？" },
  { id: "konna2-030", kind: "konna", text: "こんなゲームセンターは嫌だ。どんなの？" },
  { id: "konna2-031", kind: "konna", text: "こんなボウリング場は嫌だ。どんなの？" },
  { id: "konna2-032", kind: "konna", text: "こんなカラオケボックスは勘弁してほしい。どんなの？" },
  { id: "konna2-033", kind: "konna", text: "こんなネットカフェは嫌だ。どんなの？" },
  { id: "konna2-034", kind: "konna", text: "こんなサウナは嫌だ。どんなの？" },
  { id: "konna2-035", kind: "konna", text: "こんなスキー場には行きたくない。どんなの？" },
  { id: "konna2-036", kind: "konna", text: "こんな海水浴場は嫌だ。どんなの？" },
  { id: "konna2-037", kind: "konna", text: "こんなイチゴ狩り農園は嫌だ。どんなの？" },
  { id: "konna2-038", kind: "konna", text: "こんな植物園は嫌だ。どんなの？" },
  { id: "konna2-039", kind: "konna", text: "こんな美術館は嫌だ。どんなの？" },
  { id: "konna2-040", kind: "konna", text: "こんな博物館は嫌だ。どんなの？" },
  { id: "konna2-041", kind: "konna", text: "こんなプラネタリウムは嫌だ。どんなの？" },
  { id: "konna2-042", kind: "konna", text: "こんなお城には行きたくない。どんなの？" },
  { id: "konna2-043", kind: "konna", text: "こんな空港は嫌だ。どんなの？" },
  { id: "konna2-044", kind: "konna", text: "こんな駅は嫌だ。どんなの？" },
  { id: "konna2-045", kind: "konna", text: "こんな駐車場は嫌だ。どんなの？" },
  { id: "konna2-046", kind: "konna", text: "こんなガソリンスタンドは嫌だ。どんなの？" },
  { id: "konna2-047", kind: "konna", text: "こんな新幹線は嫌だ。どんなの？" },
  { id: "konna2-048", kind: "konna", text: "こんな観覧車は嫌だ。どんなの？" },
  { id: "konna2-049", kind: "konna", text: "こんなジェットコースターは嫌だ。どんなの？" },
  { id: "konna2-050", kind: "konna", text: "こんなスケートリンクは嫌だ。どんなの？" },
  { id: "konna2-051", kind: "konna", text: "こんなゴルフ場は嫌だ。どんなの？" },
  { id: "konna2-052", kind: "konna", text: "こんなバッティングセンターは嫌だ。どんなの？" },
  { id: "konna2-053", kind: "konna", text: "こんなスポーツジムには行きたくない。どんなの？" },
  { id: "konna2-054", kind: "konna", text: "こんな動物病院は嫌だ。どんなの？" },
  { id: "konna2-055", kind: "konna", text: "こんな猫カフェには行きたくない。どんなの？" },
  { id: "konna2-056", kind: "konna", text: "こんな保育園は嫌だ。どんなの？" },
  { id: "konna2-057", kind: "konna", text: "こんな幼稚園は嫌だ。どんなの？" },
  { id: "konna2-058", kind: "konna", text: "こんな小学校は嫌だ。どんなの？" },
  { id: "konna2-059", kind: "konna", text: "こんな大学は嫌だ。どんなの？" },
  { id: "konna2-060", kind: "konna", text: "こんなピアノ教室は嫌だ。どんなの？" },
  { id: "konna2-061", kind: "konna", text: "こんな英会話教室は嫌だ。どんなの？" },
  { id: "konna2-062", kind: "konna", text: "こんな料理教室は嫌だ。どんなの？" },
  { id: "konna2-063", kind: "konna", text: "こんな書道教室は嫌だ。どんなの？" },
  { id: "konna2-064", kind: "konna", text: "こんなスイミングスクールは嫌だ。どんなの？" },
  { id: "konna2-065", kind: "konna", text: "こんな空手道場は嫌だ。どんなの？" },
  { id: "konna2-066", kind: "konna", text: "こんな部活には入りたくない。どんなの？" },
  { id: "konna2-067", kind: "konna", text: "こんな大学のゼミには参加したくない。どんなの？" },
  { id: "konna2-068", kind: "konna", text: "こんな市役所には行きたくない。どんなの？" },
  { id: "konna2-069", kind: "konna", text: "こんな裁判所は嫌だ。どんなの？" },
  { id: "konna2-070", kind: "konna", text: "こんな教習所には行きたくない。どんなの？" },
  { id: "konna2-071", kind: "konna", text: "こんな眼科は嫌だ。どんなの？" },
  { id: "konna2-072", kind: "konna", text: "こんな耳鼻科は嫌だ。どんなの？" },
  { id: "konna2-073", kind: "konna", text: "こんな調剤薬局は嫌だ。どんなの？" },
  { id: "konna2-074", kind: "konna", text: "こんな整骨院は嫌だ。どんなの？" },
  { id: "konna2-075", kind: "konna", text: "こんなネイルサロンは嫌だ。どんなの？" },
  { id: "konna2-076", kind: "konna", text: "こんなエステサロンは嫌だ。どんなの？" },
  { id: "konna2-077", kind: "konna", text: "こんなマッサージ店は嫌だ。どんなの？" },
  { id: "konna2-078", kind: "konna", text: "こんな健康診断は勘弁してほしい。どんなの？" },
  { id: "konna2-079", kind: "konna", text: "こんな看護師は嫌だ。どんなの？" },
  { id: "konna2-080", kind: "konna", text: "こんな保育士は嫌だ。どんなの？" },
  { id: "konna2-081", kind: "konna", text: "こんな介護士はごめんだ。どんなの？" },
  { id: "konna2-082", kind: "konna", text: "こんな薬剤師は嫌だ。どんなの？" },
  { id: "konna2-083", kind: "konna", text: "こんな大工は嫌だ。どんなの？" },
  { id: "konna2-084", kind: "konna", text: "こんな水道屋さんは嫌だ。どんなの？" },
  { id: "konna2-085", kind: "konna", text: "こんな庭師は嫌だ。どんなの？" },
  { id: "konna2-086", kind: "konna", text: "こんな農家は嫌だ。どんなの？" },
  { id: "konna2-087", kind: "konna", text: "こんな漁師は嫌だ。どんなの？" },
  { id: "konna2-088", kind: "konna", text: "こんな警備員は嫌だ。どんなの？" },
  { id: "konna2-089", kind: "konna", text: "こんな清掃員は嫌だ。どんなの？" },
  { id: "konna2-090", kind: "konna", text: "こんな新聞配達員は嫌だ。どんなの？" },
  { id: "konna2-091", kind: "konna", text: "こんなカメラマンは嫌だ。どんなの？" },
  { id: "konna2-092", kind: "konna", text: "こんなイラストレーターは嫌だ。どんなの？" },
  { id: "konna2-093", kind: "konna", text: "こんなデザイナーは嫌だ。どんなの？" },
  { id: "konna2-094", kind: "konna", text: "こんなプログラマーは嫌だ。どんなの？" },
  { id: "konna2-095", kind: "konna", text: "こんな編集者は嫌だ。どんなの？" },
  { id: "konna2-096", kind: "konna", text: "こんな通訳は嫌だ。どんなの？" },
  { id: "konna2-097", kind: "konna", text: "こんな落語家は嫌だ。どんなの？" },
  { id: "konna2-098", kind: "konna", text: "こんなマジシャンは嫌だ。どんなの？" },
  { id: "konna2-099", kind: "konna", text: "こんな歌手は嫌だ。どんなの？" },
  { id: "konna2-100", kind: "konna", text: "こんなアイドルは嫌だ。どんなの？" },
  { id: "konna2-101", kind: "konna", text: "こんな声優は嫌だ。どんなの？" },
  { id: "konna2-102", kind: "konna", text: "こんなサッカー選手は嫌だ。どんなの？" },
  { id: "konna2-103", kind: "konna", text: "こんな力士は勘弁してほしい。どんなの？" },
  { id: "konna2-104", kind: "konna", text: "こんな審判はごめんだ。どんなの？" },
  { id: "konna2-105", kind: "konna", text: "こんな探偵は嫌だ。どんなの？" },
  { id: "konna2-106", kind: "konna", text: "こんな弁護士は嫌だ。どんなの？" },
  { id: "konna2-107", kind: "konna", text: "こんな税理士は嫌だ。どんなの？" },
  { id: "konna2-108", kind: "konna", text: "こんな客室乗務員は嫌だ。どんなの？" },
  { id: "konna2-109", kind: "konna", text: "こんな車掌は嫌だ。どんなの？" },
  { id: "konna2-110", kind: "konna", text: "こんな駅員は嫌だ。どんなの？" },
  { id: "konna2-111", kind: "konna", text: "こんな宇宙飛行士は嫌だ。どんなの？" },
  { id: "konna2-112", kind: "konna", text: "こんな発明家は嫌だ。どんなの？" },
  { id: "konna2-113", kind: "konna", text: "こんな動画配信者は勘弁してほしい。どんなの？" },
  { id: "konna2-114", kind: "konna", text: "こんなパティシエは嫌だ。どんなの？" },
  { id: "konna2-115", kind: "konna", text: "こんな卒業式には参加したくない。どんなの？" },
  { id: "konna2-116", kind: "konna", text: "こんな入学式は嫌だ。どんなの？" },
  { id: "konna2-117", kind: "konna", text: "こんな文化祭は嫌だ。どんなの？" },
  { id: "konna2-118", kind: "konna", text: "こんな修学旅行は嫌だ。どんなの？" },
  { id: "konna2-119", kind: "konna", text: "こんな遠足は嫌だ。どんなの？" },
  { id: "konna2-120", kind: "konna", text: "こんな合唱コンクールは嫌だ。どんなの？" },
  { id: "konna2-121", kind: "konna", text: "こんなピアノの発表会は嫌だ。どんなの？" },
  { id: "konna2-122", kind: "konna", text: "こんな参観日は嫌だ。どんなの？" },
  { id: "konna2-123", kind: "konna", text: "こんな三者面談は嫌だ。どんなの？" },
  { id: "konna2-124", kind: "konna", text: "こんな避難訓練は嫌だ。どんなの？" },
  { id: "konna2-125", kind: "konna", text: "こんな入社式は嫌だ。どんなの？" },
  { id: "konna2-126", kind: "konna", text: "こんな新入社員研修は嫌だ。どんなの？" },
  { id: "konna2-127", kind: "konna", text: "こんな忘年会には参加したくない。どんなの？" },
  { id: "konna2-128", kind: "konna", text: "こんな送別会は嫌だ。どんなの？" },
  { id: "konna2-129", kind: "konna", text: "こんなお花見には参加したくない。どんなの？" },
  { id: "konna2-130", kind: "konna", text: "こんな花火大会は嫌だ。どんなの？" },
  { id: "konna2-131", kind: "konna", text: "こんな夏祭りは嫌だ。どんなの？" },
  { id: "konna2-132", kind: "konna", text: "こんなハロウィンはごめんだ。どんなの？" },
  { id: "konna2-133", kind: "konna", text: "こんなクリスマスパーティーは嫌だ。どんなの？" },
  { id: "konna2-134", kind: "konna", text: "こんな誕生日会は嫌だ。どんなの？" },
  { id: "konna2-135", kind: "konna", text: "こんな同窓会には参加したくない。どんなの？" },
  { id: "konna2-136", kind: "konna", text: "こんなマラソン大会は勘弁してほしい。どんなの？" },
  { id: "konna2-137", kind: "konna", text: "こんな餅つき大会は嫌だ。どんなの？" },
  { id: "konna2-138", kind: "konna", text: "こんなフリーマーケットは嫌だ。どんなの？" },
  { id: "konna2-139", kind: "konna", text: "こんなバザーは嫌だ。どんなの？" },
  { id: "konna2-140", kind: "konna", text: "こんな福袋は嫌だ。どんなの？" },
  { id: "konna2-141", kind: "konna", text: "こんな初デートはごめんだ。どんなの？" },
  { id: "konna2-142", kind: "konna", text: "こんな告白は嫌だ。どんなの？" },
  { id: "konna2-143", kind: "konna", text: "こんなプロポーズは勘弁してほしい。どんなの？" },
  { id: "konna2-144", kind: "konna", text: "こんなバレンタインデーは嫌だ。どんなの？" },
  { id: "konna2-145", kind: "konna", text: "こんなエイプリルフールは嫌だ。どんなの？" },
  { id: "konna2-146", kind: "konna", text: "こんな成人式は嫌だ。どんなの？" },
  { id: "konna2-147", kind: "konna", text: "こんな七五三は嫌だ。どんなの？" },
  { id: "konna2-148", kind: "konna", text: "こんな節分は嫌だ。どんなの？" },
  { id: "konna2-149", kind: "konna", text: "こんなお盆は嫌だ。どんなの？" },
  { id: "konna2-150", kind: "konna", text: "こんな大晦日はごめんだ。どんなの？" },
  { id: "konna2-151", kind: "konna", text: "こんな大掃除は嫌だ。どんなの？" },
  { id: "konna2-152", kind: "konna", text: "こんなお見舞いは嫌だ。どんなの？" },
  { id: "konna2-153", kind: "konna", text: "こんな球技大会には参加したくない。どんなの？" },
  { id: "konna2-154", kind: "konna", text: "こんなクイズ大会は嫌だ。どんなの？" },
  { id: "konna2-155", kind: "konna", text: "こんな冷蔵庫は使いたくない。どんなの？" },
  { id: "konna2-156", kind: "konna", text: "こんな洗濯機は嫌だ。どんなの？" },
  { id: "konna2-157", kind: "konna", text: "こんな電子レンジは嫌だ。どんなの？" },
  { id: "konna2-158", kind: "konna", text: "こんな炊飯器は嫌だ。どんなの？" },
  { id: "konna2-159", kind: "konna", text: "こんなエアコンは使いたくない。どんなの？" },
  { id: "konna2-160", kind: "konna", text: "こんなこたつは嫌だ。どんなの？" },
  { id: "konna2-161", kind: "konna", text: "こんなテレビは嫌だ。どんなの？" },
  { id: "konna2-162", kind: "konna", text: "こんなパソコンは嫌だ。どんなの？" },
  { id: "konna2-163", kind: "konna", text: "こんなスマホは使いたくない。どんなの？" },
  { id: "konna2-164", kind: "konna", text: "こんなWi-Fiルーターは嫌だ。どんなの？" },
  { id: "konna2-165", kind: "konna", text: "こんなプリンターは嫌だ。どんなの？" },
  { id: "konna2-166", kind: "konna", text: "こんなドライヤーは嫌だ。どんなの？" },
  { id: "konna2-167", kind: "konna", text: "こんな体重計は嫌だ。どんなの？" },
  { id: "konna2-168", kind: "konna", text: "こんな枕は嫌だ。どんなの？" },
  { id: "konna2-169", kind: "konna", text: "こんなソファは嫌だ。どんなの？" },
  { id: "konna2-170", kind: "konna", text: "こんな傘はごめんだ。どんなの？" },
  { id: "konna2-171", kind: "konna", text: "こんなリュックは嫌だ。どんなの？" },
  { id: "konna2-172", kind: "konna", text: "こんな財布は嫌だ。どんなの？" },
  { id: "konna2-173", kind: "konna", text: "こんな自転車は嫌だ。どんなの？" },
  { id: "konna2-174", kind: "konna", text: "こんな車には乗りたくない。どんなの？" },
  { id: "konna2-175", kind: "konna", text: "こんなベビーカーは嫌だ。どんなの？" },
  { id: "konna2-176", kind: "konna", text: "こんなポストは嫌だ。どんなの？" },
  { id: "konna2-177", kind: "konna", text: "こんなインターホンは嫌だ。どんなの？" },
  { id: "konna2-178", kind: "konna", text: "こんなトイレはごめんだ。どんなの？" },
  { id: "konna2-179", kind: "konna", text: "こんな自動ドアは嫌だ。どんなの？" },
  { id: "konna2-180", kind: "konna", text: "こんなエスカレーターは嫌だ。どんなの？" },
  { id: "konna2-181", kind: "konna", text: "こんなATMは使いたくない。どんなの？" },
  { id: "konna2-182", kind: "konna", text: "こんな券売機は嫌だ。どんなの？" },
  { id: "konna2-183", kind: "konna", text: "こんなセルフレジは勘弁してほしい。どんなの？" },
  { id: "konna2-184", kind: "konna", text: "こんなガチャガチャはごめんだ。どんなの？" },
  { id: "konna2-185", kind: "konna", text: "こんなクレーンゲームは嫌だ。どんなの？" },
  { id: "konna2-186", kind: "konna", text: "こんなプリクラは嫌だ。どんなの？" },
  { id: "konna2-187", kind: "konna", text: "こんなコピー機は嫌だ。どんなの？" },
  { id: "konna2-188", kind: "konna", text: "こんなはんこは嫌だ。どんなの？" },
  { id: "konna2-189", kind: "konna", text: "こんなカーナビは嫌だ。どんなの？" },
  { id: "konna2-190", kind: "konna", text: "こんな防犯カメラは嫌だ。どんなの？" },
  { id: "konna2-191", kind: "konna", text: "こんなスマートスピーカーは嫌だ。どんなの？" },
  { id: "konna2-192", kind: "konna", text: "こんな地図アプリは嫌だ。どんなの？" },
  { id: "konna2-193", kind: "konna", text: "こんな通販サイトは嫌だ。どんなの？" },
  { id: "konna2-194", kind: "konna", text: "こんなフリマアプリは嫌だ。どんなの？" },
  { id: "konna2-195", kind: "konna", text: "こんなフードデリバリーは嫌だ。どんなの？" },
  { id: "konna2-196", kind: "konna", text: "こんなスマホゲームは嫌だ。どんなの？" },
  { id: "konna2-197", kind: "konna", text: "こんな宿題は勘弁してほしい。どんなの？" },
  { id: "konna2-198", kind: "konna", text: "こんな通知表は嫌だ。どんなの？" },
  { id: "konna2-199", kind: "konna", text: "こんなランドセルは嫌だ。どんなの？" },
  { id: "konna2-200", kind: "konna", text: "こんな残業はごめんだ。どんなの？" },
  { id: "moshi2-001", kind: "moshi", text: "もしペンギンが南極から引っ越したくなったら、理由は？" },
  { id: "moshi2-002", kind: "moshi", text: "もしゾウがダイエットを決意したら、最初の目標は？" },
  { id: "moshi2-003", kind: "moshi", text: "もしカメが大急ぎで走っていたら、何があった？" },
  { id: "moshi2-004", kind: "moshi", text: "もしハトが伝書係を辞めたくなったら、理由は？" },
  { id: "moshi2-005", kind: "moshi", text: "もしフクロウが昼の会社に転職したら、困ることは？" },
  { id: "moshi2-006", kind: "moshi", text: "もしタコが握手を求められたら、どうする？" },
  { id: "moshi2-007", kind: "moshi", text: "もしサメが歯医者に行ったら、先生に何と言われる？" },
  { id: "moshi2-008", kind: "moshi", text: "もしミツバチが長期休暇を取ったら、巣のみんなの反応は？" },
  { id: "moshi2-009", kind: "moshi", text: "もしクモが巣作りをサボったら、言い訳は？" },
  { id: "moshi2-010", kind: "moshi", text: "もしカエルが合唱団を辞めたら、理由は？" },
  { id: "moshi2-011", kind: "moshi", text: "もしヘビが自分の体を結んでほどけなくなったら、誰に助けを求める？" },
  { id: "moshi2-012", kind: "moshi", text: "もしイルカが水族館を辞めて独立したら、何の店を開く？" },
  { id: "moshi2-013", kind: "moshi", text: "もしキリンがマフラーを買うとしたら、長さはどれくらい？" },
  { id: "moshi2-014", kind: "moshi", text: "もしウサギが競争をやめたら、カメに何と言う？" },
  { id: "moshi2-015", kind: "moshi", text: "もしパンダが笹以外のものに目覚めたら、最初に食べるのは？" },
  { id: "moshi2-016", kind: "moshi", text: "もしコアラが木から降りて冒険に出たら、行き先は？" },
  { id: "moshi2-017", kind: "moshi", text: "もしカンガルーのポケットが空っぽになったら、何が起きた？" },
  { id: "moshi2-018", kind: "moshi", text: "もしゴリラが静かにしてほしいとき、どうやって伝える？" },
  { id: "moshi2-019", kind: "moshi", text: "もしニワトリが朝寝坊したら、農場のみんなはどうする？" },
  { id: "moshi2-020", kind: "moshi", text: "もしアヒルが泳ぎのレッスンを開いたら、生徒は誰？" },
  { id: "moshi2-021", kind: "moshi", text: "もし羊が毛を刈られた直後に鏡を見たら、一言は？" },
  { id: "moshi2-022", kind: "moshi", text: "もし豚が貯金箱のモデルを辞めたら、理由は？" },
  { id: "moshi2-023", kind: "moshi", text: "もし馬がタクシー業を始めたら、料金はどう決める？" },
  { id: "moshi2-024", kind: "moshi", text: "もし牛がモノマネ芸人になったら、得意ネタは？" },
  { id: "moshi2-025", kind: "moshi", text: "もしタヌキが化けるのに失敗したら、どこでバレる？" },
  { id: "moshi2-026", kind: "moshi", text: "もしキツネがうどん屋を開いたら、看板メニューは？" },
  { id: "moshi2-027", kind: "moshi", text: "もし蝶が引っ越しをしたら、荷物はどうやって運ぶ？" },
  { id: "moshi2-028", kind: "moshi", text: "もしセミが夏休みを延長したくなったら、誰に相談する？" },
  { id: "moshi2-029", kind: "moshi", text: "もしホタルが懐中電灯を持ち歩いたら、周りの反応は？" },
  { id: "moshi2-030", kind: "moshi", text: "もしクラゲが市民プールに現れたら、監視員に何と言われる？" },
  { id: "moshi2-031", kind: "moshi", text: "もしカニが横歩きをやめたら、理由は？" },
  { id: "moshi2-032", kind: "moshi", text: "もし蚊が献血カーに並んだら、受付で何と言われる？" },
  { id: "moshi2-033", kind: "moshi", text: "もしダンゴムシが丸まるのをやめたら、何があった？" },
  { id: "moshi2-034", kind: "moshi", text: "もしモグラが地上に家を建てたら、こだわりの設備は？" },
  { id: "moshi2-035", kind: "moshi", text: "もしコウモリが普通の向きで寝てみたら、感想は？" },
  { id: "moshi2-036", kind: "moshi", text: "もしメダカが大きな池に引っ越したら、最初の感想は？" },
  { id: "moshi2-037", kind: "moshi", text: "もしフグが怒るのをやめたら、周りはどう思う？" },
  { id: "moshi2-038", kind: "moshi", text: "もしインコが大事な秘密を聞いてしまったら、どうなる？" },
  { id: "moshi2-039", kind: "moshi", text: "もし白鳥が湖を引っ越したら、新しい住所を誰に教える？" },
  { id: "moshi2-040", kind: "moshi", text: "もしツバメが巣の材料を通販で買ったら、何が届く？" },
  { id: "moshi2-041", kind: "moshi", text: "もしライオンが美容院に行ったら、注文は？" },
  { id: "moshi2-042", kind: "moshi", text: "もしトラが猫カフェでバイトしたら、お客さんの反応は？" },
  { id: "moshi2-043", kind: "moshi", text: "もしクマが冬眠をやめたら、冬に何をする？" },
  { id: "moshi2-044", kind: "moshi", text: "もしサルが温泉の受付をしたら、お客さんへの一言は？" },
  { id: "moshi2-045", kind: "moshi", text: "もしハムスターが回し車を卒業したら、次にハマることは？" },
  { id: "moshi2-046", kind: "moshi", text: "もしトンボが眼鏡をかけたら、最初に見たいものは？" },
  { id: "moshi2-047", kind: "moshi", text: "もしウナギが登山を始めたら、困ることは？" },
  { id: "moshi2-048", kind: "moshi", text: "もしマグロが休憩したくなったら、どうやって休む？" },
  { id: "moshi2-049", kind: "moshi", text: "もしエビが背筋を伸ばす体操をしたら、どうなる？" },
  { id: "moshi2-050", kind: "moshi", text: "もしヒトデが再生能力を自慢したら、周りの反応は？" },
  { id: "moshi2-051", kind: "moshi", text: "もし洗濯機が文句を言えたら、洗濯物に何と言う？" },
  { id: "moshi2-052", kind: "moshi", text: "もし掃除機が食いしん坊だったら、吸い込みたいものは？" },
  { id: "moshi2-053", kind: "moshi", text: "もし炊飯器が炊き上がりを自慢したら、何と言う？" },
  { id: "moshi2-054", kind: "moshi", text: "もし電子レンジが温めすぎたら、言い訳は？" },
  { id: "moshi2-055", kind: "moshi", text: "もしドライヤーが風邪をひいたら、症状は？" },
  { id: "moshi2-056", kind: "moshi", text: "もし扇風機が首を振るのをやめたら、理由は？" },
  { id: "moshi2-057", kind: "moshi", text: "もしエアコンが寒がりだったら、設定温度は何度？" },
  { id: "moshi2-058", kind: "moshi", text: "もしテレビが番組に出る側になりたがったら、何に出る？" },
  { id: "moshi2-059", kind: "moshi", text: "もしゲーム機が持ち主の宿題を心配したら、画面に何と出る？" },
  { id: "moshi2-060", kind: "moshi", text: "もし歯ブラシが歯に告白したら、何と言う？" },
  { id: "moshi2-061", kind: "moshi", text: "もしシャンプーが泡立ちを競い合ったら、ライバルは誰？" },
  { id: "moshi2-062", kind: "moshi", text: "もしタオルが洗濯されるのを拒否したら、理由は？" },
  { id: "moshi2-063", kind: "moshi", text: "もしゴミ箱がダイエットを始めたら、入れてもらえなくなるものは？" },
  { id: "moshi2-064", kind: "moshi", text: "もしほうきが空を飛ぶ練習をしたら、最初の失敗は？" },
  { id: "moshi2-065", kind: "moshi", text: "もし枕が毎晩の夢を全部覚えていたら、朝に何と言う？" },
  { id: "moshi2-066", kind: "moshi", text: "もしカーテンが外の景色を見たくなったら、どうする？" },
  { id: "moshi2-067", kind: "moshi", text: "もし椅子が座り心地を自慢したら、何と言う？" },
  { id: "moshi2-068", kind: "moshi", text: "もしドアが開かずの扉になりたがったら、理由は？" },
  { id: "moshi2-069", kind: "moshi", text: "もしポストが手紙に返事を書いたら、内容は？" },
  { id: "moshi2-070", kind: "moshi", text: "もし電球が休みたくなったら、部屋はどうなる？" },
  { id: "moshi2-071", kind: "moshi", text: "もし電池が残量をアピールしたら、何と言う？" },
  { id: "moshi2-072", kind: "moshi", text: "もしハサミがどうしても切りたくないものは、何？" },
  { id: "moshi2-073", kind: "moshi", text: "もし包丁が料理に目覚めたら、作りたい一品は？" },
  { id: "moshi2-074", kind: "moshi", text: "もしフライパンが焦げつきを気にしすぎたら、対策は？" },
  { id: "moshi2-075", kind: "moshi", text: "もしやかんが歌い出したら、どんな歌？" },
  { id: "moshi2-076", kind: "moshi", text: "もし眼鏡が度数を変えたがったら、理由は？" },
  { id: "moshi2-077", kind: "moshi", text: "もし帽子が風に文句を言えたら、何と言う？" },
  { id: "moshi2-078", kind: "moshi", text: "もしスリッパの左右が仲違いしたら、原因は？" },
  { id: "moshi2-079", kind: "moshi", text: "もし鍵が今日は開けたくないと言ったら、理由は？" },
  { id: "moshi2-080", kind: "moshi", text: "もしハンガーが服に飽きたら、何を掛けたがる？" },
  { id: "moshi2-081", kind: "moshi", text: "もしカレンダーが明日の予定を先に教えてくれたら、便利なことは？" },
  { id: "moshi2-082", kind: "moshi", text: "もし体重計が正直すぎたら、乗った人に何と言う？" },
  { id: "moshi2-083", kind: "moshi", text: "もし体温計が測り間違えたら、言い訳は？" },
  { id: "moshi2-084", kind: "moshi", text: "もしプリンターが紙詰まりをおこしたら、本当の理由は？" },
  { id: "moshi2-085", kind: "moshi", text: "もし懐中電灯が暗いところが苦手だったら、どうする？" },
  { id: "moshi2-086", kind: "moshi", text: "もしこたつが夏も居座ったら、家族の反応は？" },
  { id: "moshi2-087", kind: "moshi", text: "もしストーブが夏に活躍したくなったら、何をする？" },
  { id: "moshi2-088", kind: "moshi", text: "もし加湿器が歌を歌ったら、どんな声？" },
  { id: "moshi2-089", kind: "moshi", text: "もし食洗機が手洗いに嫉妬したら、何と言う？" },
  { id: "moshi2-090", kind: "moshi", text: "もしミシンが服をデザインし始めたら、第一号の作品は？" },
  { id: "moshi2-091", kind: "moshi", text: "もし自転車が喋れたら、坂道で何と言う？" },
  { id: "moshi2-092", kind: "moshi", text: "もしバスが遠回りしたくなったら、理由は？" },
  { id: "moshi2-093", kind: "moshi", text: "もし救急車が道を間違えたら、言い訳は？" },
  { id: "moshi2-094", kind: "moshi", text: "もし消防車が水遊びを始めたら、周りの反応は？" },
  { id: "moshi2-095", kind: "moshi", text: "もしパトカーが追いかけるのをやめたら、何があった？" },
  { id: "moshi2-096", kind: "moshi", text: "もし飛行機が高いところが怖くなったら、対策は？" },
  { id: "moshi2-097", kind: "moshi", text: "もしヘリコプターが着陸を失敗したら、言い訳は？" },
  { id: "moshi2-098", kind: "moshi", text: "もし気球が遠くへ行きたくなったら、行き先は？" },
  { id: "moshi2-099", kind: "moshi", text: "もしロケットが打ち上げを延期したくなったら、理由は？" },
  { id: "moshi2-100", kind: "moshi", text: "もし人工衛星が地球を見て驚いたことは、何？" },
  { id: "moshi2-101", kind: "moshi", text: "もし観覧車が目を回したら、お客さんへの一言は？" },
  { id: "moshi2-102", kind: "moshi", text: "もしジェットコースターがゆっくり走りたくなったら、理由は？" },
  { id: "moshi2-103", kind: "moshi", text: "もしメリーゴーラウンドの木馬が走り出したら、行き先は？" },
  { id: "moshi2-104", kind: "moshi", text: "もしドローンが配達をサボったら、どこで休んでいる？" },
  { id: "moshi2-105", kind: "moshi", text: "もし馬車が高速道路を走ったら、周りの車の反応は？" },
  { id: "moshi2-106", kind: "moshi", text: "もし潜水艦が海の底で見つけた意外なものは、何？" },
  { id: "moshi2-107", kind: "moshi", text: "もしヨットが風に文句を言えたら、何と言う？" },
  { id: "moshi2-108", kind: "moshi", text: "もしトラックが長距離運転で眠くなったら、対策は？" },
  { id: "moshi2-109", kind: "moshi", text: "もしバイクがヘルメットに一言言えたら、何と言う？" },
  { id: "moshi2-110", kind: "moshi", text: "もしロープウェイが途中で止まりたくなったら、理由は？" },
  { id: "moshi2-111", kind: "moshi", text: "もし大工がお菓子の家を建てたら、こだわりは？" },
  { id: "moshi2-112", kind: "moshi", text: "もし漁師が金魚すくいに本気で挑んだら、結果は？" },
  { id: "moshi2-113", kind: "moshi", text: "もし農家が野菜と会話できたら、最初に聞くことは？" },
  { id: "moshi2-114", kind: "moshi", text: "もし画家が空の色を描き直せたら、何色にする？" },
  { id: "moshi2-115", kind: "moshi", text: "もし指揮者が交差点で交通整理をしたら、車の動きはどうなる？" },
  { id: "moshi2-116", kind: "moshi", text: "もしマジシャンが種明かしをしたくなったら、最初に明かすのは？" },
  { id: "moshi2-117", kind: "moshi", text: "もしピエロが真顔になったら、お客さんはどうする？" },
  { id: "moshi2-118", kind: "moshi", text: "もし力士がダイエット食品の広告に出たら、キャッチコピーは？" },
  { id: "moshi2-119", kind: "moshi", text: "もしサッカーの審判が笛を忘れたら、代わりに使うものは？" },
  { id: "moshi2-120", kind: "moshi", text: "もし応援団長が静かに応援することになったら、方法は？" },
  { id: "moshi2-121", kind: "moshi", text: "もし駅員がホームで歌い出したら、何の歌？" },
  { id: "moshi2-122", kind: "moshi", text: "もし宇宙飛行士が宇宙で洗濯をしたくなったら、どうする？" },
  { id: "moshi2-123", kind: "moshi", text: "もし発明家が失敗作ばかり作っていたら、最新作は？" },
  { id: "moshi2-124", kind: "moshi", text: "もし獣医が動物の言葉を理解できるようになったら、最初に聞いた文句は？" },
  { id: "moshi2-125", kind: "moshi", text: "もし保育士が園児と本気でかくれんぼしたら、どこに隠れる？" },
  { id: "moshi2-126", kind: "moshi", text: "もしアナウンサーが買い物中も実況してしまったら、何と言う？" },
  { id: "moshi2-127", kind: "moshi", text: "もしカメラマンが決定的瞬間を逃したら、言い訳は？" },
  { id: "moshi2-128", kind: "moshi", text: "もし落語家が噺の続きを忘れたら、どうやってごまかす？" },
  { id: "moshi2-129", kind: "moshi", text: "もし書道家が巨大な筆で一文字書いたら、何の字？" },
  { id: "moshi2-130", kind: "moshi", text: "もし庭師が盆栽と将棋をしたら、どっちが強い？" },
  { id: "moshi2-131", kind: "moshi", text: "もし執事が休日をもらったら、一日何をする？" },
  { id: "moshi2-132", kind: "moshi", text: "もし着ぐるみの中の人が正体を明かしたくなったら、どうする？" },
  { id: "moshi2-133", kind: "moshi", text: "もし日直が学校のルールを1つだけ変えられたら、何を変える？" },
  { id: "moshi2-134", kind: "moshi", text: "もし放送係がお昼の放送でクイズを出したら、問題は？" },
  { id: "moshi2-135", kind: "moshi", text: "もしゆるキャラが本気で走ったら、周りの反応は？" },
  { id: "moshi2-136", kind: "moshi", text: "もし新入社員が初日に社長の椅子に座ってしまったら、何が起きる？" },
  { id: "moshi2-137", kind: "moshi", text: "もし豪華客船の船長が方向音痴だったら、乗客への説明は？" },
  { id: "moshi2-138", kind: "moshi", text: "もし客室乗務員が機内アナウンスでボケたら、乗客の反応は？" },
  { id: "moshi2-139", kind: "moshi", text: "もし翻訳家が動物の鳴き声を翻訳できるようになったら、犬の第一声は？" },
  { id: "moshi2-140", kind: "moshi", text: "もし探偵が事件より先に昼ごはんを解決したら、注文は？" },
  { id: "moshi2-141", kind: "moshi", text: "もし太陽が寝坊したら、朝はどうなる？" },
  { id: "moshi2-142", kind: "moshi", text: "もし月が満ち欠けをサボったら、理由は？" },
  { id: "moshi2-143", kind: "moshi", text: "もし流れ星に願いごとが殺到したら、星の対応は？" },
  { id: "moshi2-144", kind: "moshi", text: "もし雲が形を変えるのに飽きたら、次になりたいものは？" },
  { id: "moshi2-145", kind: "moshi", text: "もし虹が色を1色増やしたら、何色が増える？" },
  { id: "moshi2-146", kind: "moshi", text: "もし雪が真夏に降りたくなったら、天気予報はどうなる？" },
  { id: "moshi2-147", kind: "moshi", text: "もし海が山に憧れたら、最初にすることは？" },
  { id: "moshi2-148", kind: "moshi", text: "もし川が逆向きに流れたくなったら、理由は？" },
  { id: "moshi2-149", kind: "moshi", text: "もし滝が休憩したくなったら、下流はどうなる？" },
  { id: "moshi2-150", kind: "moshi", text: "もし桜が満開の期間を延長したら、花見客の反応は？" },
  { id: "moshi2-151", kind: "moshi", text: "もし向日葵が太陽を見失ったら、どうする？" },
  { id: "moshi2-152", kind: "moshi", text: "もしタンポポの綿毛が旅に出たら、行き先は？" },
  { id: "moshi2-153", kind: "moshi", text: "もし雷が静かに落ちたら、周りの反応は？" },
  { id: "moshi2-154", kind: "moshi", text: "もし風が吹く方向を間違えたら、洗濯物はどうなる？" },
  { id: "moshi2-155", kind: "moshi", text: "もし霧が濃すぎて自分も迷子になったら、どうする？" },
  { id: "moshi2-156", kind: "moshi", text: "もしオーロラが色を変えたら、観光客の一言は？" },
  { id: "moshi2-157", kind: "moshi", text: "もし氷山が南へ旅したら、途中で驚くことは？" },
  { id: "moshi2-158", kind: "moshi", text: "もし砂漠に雨が降ったら、サボテンの反応は？" },
  { id: "moshi2-159", kind: "moshi", text: "もし火山が大きなあくびをしたら、山の動物たちはどうする？" },
  { id: "moshi2-160", kind: "moshi", text: "もし温泉が混みすぎて文句を言えたら、何と言う？" },
  { id: "moshi2-161", kind: "moshi", text: "もし影が持ち主から独立したら、最初に行きたい場所は？" },
  { id: "moshi2-162", kind: "moshi", text: "もし重力が半分になったら、体育の授業はどうなる？" },
  { id: "moshi2-163", kind: "moshi", text: "もし磁石がどうしてもくっつきたくない相手は、誰？" },
  { id: "moshi2-164", kind: "moshi", text: "もししゃぼん玉が割れないまま飛び続けたら、どこまで行く？" },
  { id: "moshi2-165", kind: "moshi", text: "もし風鈴が冬に鳴ったら、何を訴えている？" },
  { id: "moshi2-166", kind: "moshi", text: "もし打ち上げ花火が途中で止まってしまったら、観客の反応は？" },
  { id: "moshi2-167", kind: "moshi", text: "もし凧が空で迷子になったら、どうやって帰る？" },
  { id: "moshi2-168", kind: "moshi", text: "もし水たまりが鏡の代わりに使われたら、感想は？" },
  { id: "moshi2-169", kind: "moshi", text: "もし案山子が休みを取ったら、畑はどうなる？" },
  { id: "moshi2-170", kind: "moshi", text: "もしきのこに傘を貸してと言われたら、答えは？" },
  { id: "moshi2-171", kind: "moshi", text: "もし竹が伸びすぎて困ったら、誰に相談する？" },
  { id: "moshi2-172", kind: "moshi", text: "もし落ち葉が掃除される前に一言言えたら、何と言う？" },
  { id: "moshi2-173", kind: "moshi", text: "もし紅葉が色を間違えて青くなったら、観光客の反応は？" },
  { id: "moshi2-174", kind: "moshi", text: "もし月曜日が喋れたら、みんなに何と言う？" },
  { id: "moshi2-175", kind: "moshi", text: "もし祝日が増えすぎたら、カレンダーの悲鳴は？" },
  { id: "naming2-001", kind: "naming", text: "眠らない街の24時間コンビニの名前は？" },
  { id: "naming2-002", kind: "naming", text: "犬の散歩を代行してくれるサービスの名前は？" },
  { id: "naming2-003", kind: "naming", text: "絶対に二度寝できないベッドの商品名は？" },
  { id: "naming2-004", kind: "naming", text: "辛すぎて泣けるカレー屋の店名は？" },
  { id: "naming2-005", kind: "naming", text: "お年寄りが通うスマホ教室の名前は？" },
  { id: "naming2-006", kind: "naming", text: "幽霊も泊まれるホテルの名前は？" },
  { id: "naming2-007", kind: "naming", text: "喋る冷蔵庫につける愛称は？" },
  { id: "naming2-008", kind: "naming", text: "子どもが野菜をパクパク食べる魔法のふりかけの名前は？" },
  { id: "naming2-009", kind: "naming", text: "髪が10秒で乾くドライヤーの商品名は？" },
  { id: "naming2-010", kind: "naming", text: "告白する人を応援する花屋さんの名前は？" },
  { id: "naming2-011", kind: "naming", text: "ダジャレだけを流すラジオ番組のタイトルは？" },
  { id: "naming2-012", kind: "naming", text: "猫専用の温泉旅館の名前は？" },
  { id: "naming2-013", kind: "naming", text: "忘年会の幹事を代行するサービスの名前は？" },
  { id: "naming2-014", kind: "naming", text: "使うと勉強が楽しくなるペンの名前は？" },
  { id: "naming2-015", kind: "naming", text: "お父さんのいびきを止める枕の商品名は？" },
  { id: "naming2-016", kind: "naming", text: "雨の日も濡れない自転車の名前は？" },
  { id: "naming2-017", kind: "naming", text: "力持ちの引っ越しロボットの名前は？" },
  { id: "naming2-018", kind: "naming", text: "新鮮すぎて魚が逃げ出す寿司屋の名前は？" },
  { id: "naming2-019", kind: "naming", text: "お化けが働くお化け屋敷の名前は？" },
  { id: "naming2-020", kind: "naming", text: "観たら必ず泣ける映画専門の映画館の名前は？" },
  { id: "naming2-021", kind: "naming", text: "お菓子の詰め放題専門店の名前は？" },
  { id: "naming2-022", kind: "naming", text: "おじいちゃんおばあちゃんが集まるゲームセンターの名前は？" },
  { id: "naming2-023", kind: "naming", text: "料理が苦手でも失敗しない鍋の商品名は？" },
  { id: "naming2-024", kind: "naming", text: "植物の気持ちが分かるアプリの名前は？" },
  { id: "naming2-025", kind: "naming", text: "電車で座れる確率を教えてくれるアプリの名前は？" },
  { id: "naming2-026", kind: "naming", text: "サンタクロースが夏に働くお店の名前は？" },
  { id: "naming2-027", kind: "naming", text: "ペンギンが案内する南極ツアーの名前は？" },
  { id: "naming2-028", kind: "naming", text: "100歳のおばあちゃんが焼くパン屋さんの名前は？" },
  { id: "naming2-029", kind: "naming", text: "ドラゴンが焼く焼肉屋の店名は？" },
  { id: "naming2-030", kind: "naming", text: "侍が髪を切ってくれる理容室の名前は？" },
  { id: "naming2-031", kind: "naming", text: "魔法の食堂で一番人気のメニューの名前は？" },
  { id: "naming2-032", kind: "naming", text: "一日中朝ごはんが食べられる食堂の名前は？" },
  { id: "naming2-033", kind: "naming", text: "お風呂で歌いたくなるシャンプーの名前は？" },
  { id: "naming2-034", kind: "naming", text: "食べても太らないチョコレートの名前は？" },
  { id: "naming2-035", kind: "naming", text: "魚の言葉が分かる水中メガネの名前は？" },
  { id: "naming2-036", kind: "naming", text: "お年寄りでも迷わないテレビリモコンの名前は？" },
  { id: "naming2-037", kind: "naming", text: "深夜に見ると痩せたくなるテレビ番組のタイトルは？" },
  { id: "naming2-038", kind: "naming", text: "失恋した人を励ますラジオ番組のタイトルは？" },
  { id: "naming2-039", kind: "naming", text: "雪国で大活躍の暖かいブーツの商品名は？" },
  { id: "naming2-040", kind: "naming", text: "一人暮らしにぴったりの小さな洗濯機の名前は？" },
  { id: "naming2-041", kind: "naming", text: "幽霊が見えるようになるメガネの商品名は？" },
  { id: "naming2-042", kind: "naming", text: "子どもが進んで歯磨きしたくなる歯ブラシの名前は？" },
  { id: "naming2-043", kind: "naming", text: "雨の日だけ走る特別タクシーの名前は？" },
  { id: "naming2-044", kind: "naming", text: "実家の味を届けてくれる宅配サービスの名前は？" },
  { id: "naming2-045", kind: "naming", text: "世界一静かな図書館カフェの名前は？" },
  { id: "naming2-046", kind: "naming", text: "筋トレを毎日続けてくれる腕時計型コーチの名前は？" },
  { id: "naming2-047", kind: "naming", text: "お菓子作り専門の動画チャンネルの名前は？" },
  { id: "naming2-048", kind: "naming", text: "ペットの似顔絵を描いてくれるサービスの名前は？" },
  { id: "naming2-049", kind: "naming", text: "お年寄りを見守る優しいロボットの名前は？" },
  { id: "naming2-050", kind: "naming", text: "飛行機が苦手な人専門の旅行会社の名前は？" },
  { id: "naming2-051", kind: "naming", text: "笑顔になれる歯医者さんの名前は？" },
  { id: "naming2-052", kind: "naming", text: "毎日メニューが変わる定食屋さんの名前は？" },
  { id: "naming2-053", kind: "naming", text: "お風呂掃除が楽しくなるブラシの名前は？" },
  { id: "naming2-054", kind: "naming", text: "寝相が悪い人のためのパジャマの名前は？" },
  { id: "naming2-055", kind: "naming", text: "子どもが一人で眠れるぬいぐるみの名前は？" },
  { id: "naming2-056", kind: "naming", text: "おじいちゃんの自慢話を聞いてくれるサービスの名前は？" },
  { id: "naming2-057", kind: "naming", text: "雨上がりの景色を撮る写真館の名前は？" },
  { id: "naming2-058", kind: "naming", text: "猫背を直してくれる椅子の商品名は？" },
  { id: "naming2-059", kind: "naming", text: "お弁当だけを売るキッチンカーの名前は？" },
  { id: "naming2-060", kind: "naming", text: "冬でも暖かい犬の服のブランド名は？" },
  { id: "naming2-061", kind: "naming", text: "お年寄りが通うダンス教室の名前は？" },
  { id: "naming2-062", kind: "naming", text: "海の見える美容院の名前は？" },
  { id: "naming2-063", kind: "naming", text: "食べると幸せな気持ちになるプリンの名前は？" },
  { id: "naming2-064", kind: "naming", text: "みんなで踊れる新しいラジオ体操の名前は？" },
  { id: "naming2-065", kind: "naming", text: "お父さんの日曜大工セットの名前は？" },
  { id: "naming2-066", kind: "naming", text: "テストで満点が取れそうな消しゴムの名前は？" },
  { id: "naming2-067", kind: "naming", text: "お化けも怖がる防犯ブザーの名前は？" },
  { id: "naming2-068", kind: "naming", text: "一瞬で部屋が片付く収納ボックスの名前は？" },
  { id: "naming2-069", kind: "naming", text: "お月見の日にだけ開く団子屋さんの名前は？" },
  { id: "naming2-070", kind: "naming", text: "赤ちゃんがすぐ眠る子守歌スピーカーの名前は？" },
  { id: "excuse2-001", kind: "excuse", text: "上司への愚痴メールを、うっかり本人に送ってしまった言い訳は？" },
  { id: "excuse2-002", kind: "excuse", text: "オンライン会議でミュートを忘れて独り言を全部聞かれた言い訳は？" },
  { id: "excuse2-003", kind: "excuse", text: "服を裏表に着たまま一日過ごしてしまった言い訳は？" },
  { id: "excuse2-004", kind: "excuse", text: "左右で違う靴を履いて出かけてしまった言い訳は？" },
  { id: "excuse2-005", kind: "excuse", text: "電車で寝過ごして終点まで行ってしまった言い訳は？" },
  { id: "excuse2-006", kind: "excuse", text: "買い物メモを持っていたのに、肝心なものを買い忘れた言い訳は？" },
  { id: "excuse2-007", kind: "excuse", text: "歯医者の予約をすっかり忘れていた言い訳は？" },
  { id: "excuse2-008", kind: "excuse", text: "干した洗濯物が風で全部飛んでいってしまった言い訳は？" },
  { id: "excuse2-009", kind: "excuse", text: "スマホの充電が切れて、一日連絡がつかなかった言い訳は？" },
  { id: "excuse2-010", kind: "excuse", text: "料理を真っ黒に焦がしてしまった言い訳は？" },
  { id: "excuse2-011", kind: "excuse", text: "味噌汁に塩と砂糖を入れ間違えた言い訳は？" },
  { id: "excuse2-012", kind: "excuse", text: "ゴミの日を間違えて出しそびれた言い訳は？" },
  { id: "excuse2-013", kind: "excuse", text: "図書館の本を返すのが1か月遅れてしまった言い訳は？" },
  { id: "excuse2-014", kind: "excuse", text: "自転車の鍵をどこにしまったか分からなくなった言い訳は？" },
  { id: "excuse2-015", kind: "excuse", text: "授業中にお腹が大きく鳴ってしまった言い訳は？" },
  { id: "excuse2-016", kind: "excuse", text: "体育の授業を仮病でサボったのがバレた言い訳は？" },
  { id: "excuse2-017", kind: "excuse", text: "給食の牛乳をこぼしてしまった言い訳は？" },
  { id: "excuse2-018", kind: "excuse", text: "携帯電話を家に忘れて一日過ごしてしまった言い訳は？" },
  { id: "excuse2-019", kind: "excuse", text: "買ったばかりの白いシャツにカレーをこぼした言い訳は？" },
  { id: "excuse2-020", kind: "excuse", text: "結婚記念日を忘れていたときの言い訳は？" },
  { id: "excuse2-021", kind: "excuse", text: "車の中に鍵を閉じ込めてしまった言い訳は？" },
  { id: "excuse2-022", kind: "excuse", text: "高速道路で降りる出口を間違えた言い訳は？" },
  { id: "excuse2-023", kind: "excuse", text: "レストランの予約を別の店にしてしまった言い訳は？" },
  { id: "excuse2-024", kind: "excuse", text: "友達の結婚式の日付を間違えてしまった言い訳は？" },
  { id: "excuse2-025", kind: "excuse", text: "ホワイトデーのお返しを用意し忘れた言い訳は？" },
  { id: "excuse2-026", kind: "excuse", text: "メガネを落として踏んでしまった言い訳は？" },
  { id: "excuse2-027", kind: "excuse", text: "パソコンにコーヒーをこぼしてしまった言い訳は？" },
  { id: "excuse2-028", kind: "excuse", text: "大事なファイルを間違えて消してしまった言い訳は？" },
  { id: "excuse2-029", kind: "excuse", text: "資料を印刷しようとしたらインクが切れていた言い訳は？" },
  { id: "excuse2-030", kind: "excuse", text: "シャツがシワシワのまま出社してしまった言い訳は？" },
  { id: "excuse2-031", kind: "excuse", text: "靴下が左右バラバラだった言い訳は？" },
  { id: "excuse2-032", kind: "excuse", text: "ズボンのチャックが開いたまま会議に出てしまった言い訳は？" },
  { id: "excuse2-033", kind: "excuse", text: "すごい寝ぐせのまま出かけてしまった言い訳は？" },
  { id: "excuse2-034", kind: "excuse", text: "オンライン会議にパジャマで参加してしまった言い訳は？" },
  { id: "excuse2-035", kind: "excuse", text: "会議に違う資料を持ってきてしまった言い訳は？" },
  { id: "excuse2-036", kind: "excuse", text: "上司の名前を間違えて呼んでしまった言い訳は？" },
  { id: "excuse2-037", kind: "excuse", text: "大事な電話に折り返すのを忘れた言い訳は？" },
  { id: "excuse2-038", kind: "excuse", text: "エレベーターで降りる階を間違えて知らないフロアに行った言い訳は？" },
  { id: "excuse2-039", kind: "excuse", text: "タクシーで行き先を逆方向に伝えてしまった言い訳は？" },
  { id: "excuse2-040", kind: "excuse", text: "同じ調味料を二つ買ってしまった言い訳は？" },
  { id: "excuse2-041", kind: "excuse", text: "賞味期限切れの牛乳を家族に出してしまった言い訳は？" },
  { id: "excuse2-042", kind: "excuse", text: "観葉植物に水をあげ忘れて枯らしてしまった言い訳は？" },
  { id: "excuse2-043", kind: "excuse", text: "金魚に餌をあげすぎてしまった言い訳は？" },
  { id: "excuse2-044", kind: "excuse", text: "犬の散歩をサボったのがバレた言い訳は？" },
  { id: "excuse2-045", kind: "excuse", text: "お風呂のお湯をためすぎて溢れさせてしまった言い訳は？" },
  { id: "excuse2-046", kind: "excuse", text: "家の鍵をかけ忘れて出かけてしまった言い訳は？" },
  { id: "excuse2-047", kind: "excuse", text: "エアコンをつけっぱなしで旅行に出てしまった言い訳は？" },
  { id: "excuse2-048", kind: "excuse", text: "雨の日に窓を開けたまま出かけて部屋を濡らした言い訳は？" },
  { id: "excuse2-049", kind: "excuse", text: "歯磨き粉と間違えて洗顔料で歯を磨いてしまった言い訳は？" },
  { id: "excuse2-050", kind: "excuse", text: "大事な書類をうっかりシュレッダーにかけてしまった言い訳は？" },
  { id: "other2-001", kind: "other", text: "洗濯機の中から出てきた、家族全員が心当たりのないものは？" },
  { id: "other2-002", kind: "other", text: "実家の押し入れの奥から出てきた意外なものは？" },
  { id: "other2-003", kind: "other", text: "お父さんの日記帳、最初のページに書いてあった一文は？" },
  { id: "other2-004", kind: "other", text: "引っ越しのダンボール、最後まで開けなかった箱の中身は？" },
  { id: "other2-005", kind: "other", text: "ハムスターが頬袋から出した意外なものは？" },
  { id: "other2-006", kind: "other", text: "朝、玄関のドアに挟まっていた謎のチラシの内容は？" },
  { id: "other2-007", kind: "other", text: "テストの答案用紙、名前欄に書いてあった意外な名前は？" },
  { id: "other2-008", kind: "other", text: "給食当番が白衣のポケットに入れていたものは？" },
  { id: "other2-009", kind: "other", text: "図書室で借りた本の間に挟まっていたものは？" },
  { id: "other2-010", kind: "other", text: "体育の授業、準備運動で先生が始めた意外な動きは？" },
  { id: "other2-011", kind: "other", text: "文化祭でクラスに決まった前代未聞の出し物は？" },
  { id: "other2-012", kind: "other", text: "修学旅行の夜、みんなが一つの部屋に集まった理由は？" },
  { id: "other2-013", kind: "other", text: "卒業文集の「将来の夢」に書かれた意外な夢は？" },
  { id: "other2-014", kind: "other", text: "下駄箱に入っていた謎のメモの内容は？" },
  { id: "other2-015", kind: "other", text: "夏休みの自由研究で大賞を取った研究テーマは？" },
  { id: "other2-016", kind: "other", text: "家族旅行の写真の中で、1枚だけ全員が写っていない理由は？" },
  { id: "other2-017", kind: "other", text: "新入社員が初出勤に持ってきた意外なアイテムは？" },
  { id: "other2-018", kind: "other", text: "商談中に相手のカバンから出てきたものは？" },
  { id: "other2-019", kind: "other", text: "残業中のオフィス、誰もいないはずなのに聞こえた音の正体は？" },
  { id: "other2-020", kind: "other", text: "社員旅行のバスガイドさんが言った衝撃の一言は？" },
  { id: "other2-021", kind: "other", text: "転職の面接で明かされた、前の会社を辞めた本当の理由は？" },
  { id: "other2-022", kind: "other", text: "上司のデスクに置いてあった意外な置物は？" },
  { id: "other2-023", kind: "other", text: "始発の電車で運転士さんがつぶやいた一言は？" },
  { id: "other2-024", kind: "other", text: "届いた宛名のない荷物、中身は？" },
  { id: "other2-025", kind: "other", text: "駅の忘れ物センターに届いた一番大きなものは？" },
  { id: "other2-026", kind: "other", text: "自転車のかごに入っていた、買った覚えのないものは？" },
  { id: "other2-027", kind: "other", text: "フェリーの甲板で船長が見た意外な光景は？" },
  { id: "other2-028", kind: "other", text: "キャンプ場の夜、テントの外で聞こえた音の正体は？" },
  { id: "other2-029", kind: "other", text: "ドライブ中のサービスエリアで起きた小さな事件は？" },
  { id: "other2-030", kind: "other", text: "気球に乗った人が地上に向かって叫んだ一言は？" },
  { id: "other2-031", kind: "other", text: "駅前の銅像が夜中にだけ変えるポーズは？" },
  { id: "other2-032", kind: "other", text: "商店街のアーケードに新しく付いた意外な設備は？" },
  { id: "other2-033", kind: "other", text: "パンダが動物園で一番人気になった意外な特技は？" },
  { id: "other2-034", kind: "other", text: "ペンギンが南極で始めた新しい趣味は？" },
  { id: "other2-035", kind: "other", text: "ハトが公園で人を集めていた理由は？" },
  { id: "other2-036", kind: "other", text: "猫が段ボール箱を絶対に譲らない理由は？" },
  { id: "other2-037", kind: "other", text: "犬が散歩中に急に走り出した先にあったものは？" },
  { id: "other2-038", kind: "other", text: "カラスの巣から見つかった意外な宝物は？" },
  { id: "other2-039", kind: "other", text: "亀がマラソン大会に出場した理由は？" },
  { id: "other2-040", kind: "other", text: "フクロウが夜勤を辞めた理由は？" },
  { id: "other2-041", kind: "other", text: "サルが温泉で覚えた意外なマナーは？" },
  { id: "other2-042", kind: "other", text: "キリンの首が長くて得した意外なことは？" },
  { id: "other2-043", kind: "other", text: "ゾウが怖がっている意外なものは？" },
  { id: "other2-044", kind: "other", text: "ペットのインコが覚えた最初の言葉は？" },
  { id: "other2-045", kind: "other", text: "ミツバチの女王様が下した意外な命令は？" },
  { id: "other2-046", kind: "other", text: "タコが8本の足で同時にやっている意外なことは？" },
  { id: "other2-047", kind: "other", text: "クマが冬眠前に最後に食べたものは？" },
  { id: "other2-048", kind: "other", text: "カメレオンが化け損ねた意外な色は？" },
  { id: "other2-049", kind: "other", text: "ラーメン屋の大将が隠している秘密の調味料は？" },
  { id: "other2-050", kind: "other", text: "回転寿司のレーンに流れてきた意外なものは？" },
  { id: "other2-051", kind: "other", text: "お弁当箱を開けたら入っていた意外なおかずは？" },
  { id: "other2-052", kind: "other", text: "高級レストランで一番安いメニューは？" },
  { id: "other2-053", kind: "other", text: "焼肉の最後の一切れ、平和に決着がついた方法は？" },
  { id: "other2-054", kind: "other", text: "かき氷の新味で意外と売れたフレーバーは？" },
  { id: "other2-055", kind: "other", text: "たこ焼きの中に入っていた意外な具は？" },
  { id: "other2-056", kind: "other", text: "商店街の福引きで特賞を当てた人の反応は？" },
  { id: "other2-057", kind: "other", text: "パン屋さんが毎朝一番に焼く意外なパンは？" },
  { id: "other2-058", kind: "other", text: "喫茶店のマスターが常連にだけ出す裏メニューは？" },
  { id: "other2-059", kind: "other", text: "屋台のおでん屋で起きた小さな奇跡は？" },
  { id: "other2-060", kind: "other", text: "スーパーの特売で一番早く売り切れた意外な商品は？" },
  { id: "other2-061", kind: "other", text: "料理番組で起きた放送事故級のハプニングは？" },
  { id: "other2-062", kind: "other", text: "駄菓子屋のおばちゃんが子どもに教えた裏ワザは？" },
  { id: "other2-063", kind: "other", text: "魚屋さんが一番売りたがらない魚は？" },
  { id: "other2-064", kind: "other", text: "八百屋の大将が野菜に付けた意外なあだ名は？" },
  { id: "other2-065", kind: "other", text: "野球の試合、9回裏に起きた前代未聞の出来事は？" },
  { id: "other2-066", kind: "other", text: "サッカーのPK戦でキーパーが取った意外な作戦は？" },
  { id: "other2-067", kind: "other", text: "カラオケ大会の優勝者が選んだ意外な曲は？" },
  { id: "other2-068", kind: "other", text: "映画の撮影現場で監督が一番驚いたアドリブは？" },
  { id: "other2-069", kind: "other", text: "落語家が舞台裏でやっている意外な準備は？" },
  { id: "other2-070", kind: "other", text: "マジシャンの帽子から出てきた予定外のものは？" },
  { id: "other2-071", kind: "other", text: "サーカスの団長が一番苦労していることは？" },
  { id: "other2-072", kind: "other", text: "プロレスラーの意外な弱点は？" },
  { id: "other2-073", kind: "other", text: "将棋の対局中、長考の末に出た意外な一手は？" },
  { id: "other2-074", kind: "other", text: "オーケストラの演奏中に起きたハプニングは？" },
  { id: "other2-075", kind: "other", text: "相撲の土俵際で起きた珍しい出来事は？" },
  { id: "other2-076", kind: "other", text: "マラソン大会で最後尾のランナーが沿道を沸かせた理由は？" },
  { id: "other2-077", kind: "other", text: "テニスの試合で審判が思わず笑った出来事は？" },
  { id: "other2-078", kind: "other", text: "スケートリンクで一番目立っていた意外な人物は？" },
  { id: "other2-079", kind: "other", text: "ボウリング場で起きた奇跡のストライクの裏側は？" },
  { id: "other2-080", kind: "other", text: "運動会の借り物競争で出された一番困るお題は？" },
  { id: "other2-081", kind: "other", text: "魔法使いの弟子が最初に覚えた呪文は？" },
  { id: "other2-082", kind: "other", text: "勇者が魔王の城の前でやっていた意外な準備は？" },
  { id: "other2-083", kind: "other", text: "河童が川で人間にお願いしたことは？" },
  { id: "other2-084", kind: "other", text: "天狗が山で開いたお店で売っているものは？" },
  { id: "other2-085", kind: "other", text: "桃太郎が犬・猿・キジ以外に連れて行った仲間は？" },
  { id: "other2-086", kind: "other", text: "かぐや姫が月に帰る前、地球に残していったものは？" },
  { id: "other2-087", kind: "other", text: "浦島太郎が玉手箱を開ける前にやったことは？" },
  { id: "other2-088", kind: "other", text: "鬼が豆を投げられて一番ショックだった理由は？" },
  { id: "other2-089", kind: "other", text: "妖精が人間にだけ見せた秘密の場所は？" },
  { id: "other2-090", kind: "other", text: "人魚が海の底で集めているコレクションは？" },
  { id: "other2-091", kind: "other", text: "雪女が夏の間だけやっているアルバイトは？" },
  { id: "other2-092", kind: "other", text: "サンタのトナカイがストライキをした理由は？" },
  { id: "other2-093", kind: "other", text: "魔法のじゅうたんが渋滞に巻き込まれた理由は？" },
  { id: "other2-094", kind: "other", text: "ドラゴンの宝物庫で一番価値が低かったものは？" },
  { id: "other2-095", kind: "other", text: "狼が子ヤギの家を訪ねた本当の理由は？" },
  { id: "other2-096", kind: "other", text: "空飛ぶほうきが故障した原因は？" },
  { id: "other2-097", kind: "other", text: "未来の傘に付いた便利すぎる機能は？" },
  { id: "other2-098", kind: "other", text: "100年後の教科書に載っている今の時代の説明は？" },
  { id: "other2-099", kind: "other", text: "ロボット掃除機が一番苦手な場所は？" },
  { id: "other2-100", kind: "other", text: "自動運転の車が目的地の前に寄り道した場所は？" },
  { id: "other2-101", kind: "other", text: "未来のオリンピックで新しく追加された競技は？" },
  { id: "other2-102", kind: "other", text: "スマホの次に発明された、みんなが驚いた道具は？" },
  { id: "other2-103", kind: "other", text: "タイムカプセルを掘り起こしたら一番上に入っていたものは？" },
  { id: "other2-104", kind: "other", text: "月面旅行のお土産で一番人気だったものは？" },
  { id: "other2-105", kind: "other", text: "海底都市で一番人気の交通手段は？" },
  { id: "other2-106", kind: "other", text: "AIロボットが初めて作った料理は？" },
  { id: "other2-107", kind: "other", text: "飛行機の機内アナウンスで乗客が拍手した理由は？" },
  { id: "other2-108", kind: "other", text: "タクシーの運転手さんが遠回りをした意外な理由は？" },
  { id: "other2-109", kind: "other", text: "新幹線の車内販売で一番売れた意外な商品は？" },
  { id: "other2-110", kind: "other", text: "ホテルのルームサービスで届いた意外なものは？" },
  { id: "other2-111", kind: "other", text: "温泉旅館の女将が教えてくれた秘密の場所は？" },
  { id: "other2-112", kind: "other", text: "無人島に一つだけ持っていける意外なアイテムは？" },
  { id: "other2-113", kind: "other", text: "厳しい体育教師が家でやっている意外な趣味は？" },
  { id: "other2-114", kind: "other", text: "世界一忙しい社長が毎日欠かさない意外なことは？" },
  { id: "other2-115", kind: "other", text: "ベテラン大工さんが一番大切にしている意外な道具は？" },
  { id: "other2-116", kind: "other", text: "有名シェフが家で作る一番簡単な料理は？" },
  { id: "other2-117", kind: "other", text: "100歳のおばあちゃんが毎日続けている意外な習慣は？" },
  { id: "other2-118", kind: "other", text: "力士が断髪式で見せた意外な一面は？" },
  { id: "other2-119", kind: "other", text: "忍者の里の子どもたちが学校で習う意外な科目は？" },
  { id: "other2-120", kind: "other", text: "海賊船の料理長が作る一番人気のメニューは？" },
  { id: "other2-121", kind: "other", text: "王様が唯一自分でやる意外な家事は？" },
  { id: "other2-122", kind: "other", text: "図書館の司書さんが思わず声を出してしまった理由は？" },
  { id: "other2-123", kind: "other", text: "美容院でお客さんが言った衝撃の一言は？" },
  { id: "other2-124", kind: "other", text: "病院の待合室で子どもが叫んだ一言は？" },
  { id: "other2-125", kind: "other", text: "写真撮影でカメラマンがかけた意外な掛け声は？" },
  { id: "other2-126", kind: "other", text: "初詣のおみくじに書いてあった意外なアドバイスは？" },
  { id: "other2-127", kind: "other", text: "誕生日ケーキのろうそくを吹く前に言った願いごとは？" },
  { id: "other2-128", kind: "other", text: "初売りの福袋に入っていた一番謎なものは？" },
  { id: "photo2-001", kind: "photo", text: "写真で一言：スーツケースを持ったハムスター、これからどこ行くの？", image: "photo2-001", imageDesc: "小さなスーツケースを持って立つハムスターの写真" },
  { id: "photo2-002", kind: "photo", text: "写真で一言：美容室でドライヤー中の犬、なんて言ってる？", image: "photo2-002", imageDesc: "ペットサロンでドライヤーの風に毛をなびかせる白い犬の写真" },
  { id: "photo2-003", kind: "photo", text: "写真で一言：将棋で考え込む猫、なんて言ってる？", image: "photo2-003", imageDesc: "将棋盤の前で駒に前足をかけて考え込む猫の写真" },
  { id: "photo2-004", kind: "photo", text: "写真で一言：歯医者で口を開けるウサギ、なんて言ってる？", image: "photo2-004", imageDesc: "歯医者の診察台で口を大きく開けるウサギの写真" },
  { id: "photo2-005", kind: "photo", text: "写真で一言：巨大ソフトクリームを前にしたパンダ、なんて言ってる？", image: "photo2-005", imageDesc: "巨大なソフトクリームの前に座って見つめるパンダの写真" },
  { id: "photo2-006", kind: "photo", text: "写真で一言：温泉で極楽そうなカピバラ、なんて言ってる？", image: "photo2-006", imageDesc: "露天風呂で頭にタオルを乗せて浸かるカピバラの写真" },
  { id: "photo2-007", kind: "photo", text: "写真で一言：運転席でキメてる犬、これからどこ行くの？", image: "photo2-007", imageDesc: "車の運転席でハンドルに前足を置く柴犬の写真" },
  { id: "photo2-008", kind: "photo", text: "写真で一言：眼鏡をかけて新聞を読む猫、なんて言ってる？", image: "photo2-008", imageDesc: "丸眼鏡をかけて新聞の上に座る灰色の猫の写真" },
  { id: "photo2-009", kind: "photo", text: "写真で一言：エレベーターにネクタイを挟まれたこの人、なんて言ってる？", image: "photo2-009", imageDesc: "エレベーターのドアにネクタイを挟まれて驚くサラリーマンの写真" },
  { id: "photo2-010", kind: "photo", text: "写真で一言：自販機の前で小銭を全部落としたこの人、なんて言ってる？", image: "photo2-010", imageDesc: "自販機の前で大量の小銭を落としてしゃがみ込む女性の写真" },
  { id: "photo2-011", kind: "photo", text: "写真で一言：満員電車で巨大クマを抱えるこの人、なんて言ってる？", image: "photo2-011", imageDesc: "満員電車で巨大なテディベアを抱える若い男性の写真" },
  { id: "photo2-012", kind: "photo", text: "写真で一言：アヒルのおもちゃだらけのお風呂、この人なんて言ってる？", image: "photo2-012", imageDesc: "アヒルのおもちゃでいっぱいの湯船に真顔で浸かる男性の写真" },
  { id: "photo2-013", kind: "photo", text: "写真で一言：巨大な水たまりの前で固まるこの人、なんて言ってる？", image: "photo2-013", imageDesc: "歩道を覆う大きな水たまりの前で立ち尽くすサラリーマンの写真" },
  { id: "photo2-014", kind: "photo", text: "写真で一言：観覧車の頂上で固まるこの人、なんて言ってる？", image: "photo2-014", imageDesc: "観覧車の頂上で手すりにしがみついて目を閉じる女性の写真" },
  { id: "photo2-015", kind: "photo", text: "写真で一言：寝癖が爆発してるこの人、鏡を見て一言は？", image: "photo2-015", imageDesc: "洗面所の鏡の前で爆発した寝癖に驚く男性の写真" },
  { id: "photo2-016", kind: "photo", text: "写真で一言：引っ越しのダンボールに囲まれたこの人、なんて言ってる？", image: "photo2-016", imageDesc: "ダンボールの山に囲まれ、頭に小箱を乗せて座り込む女性の写真" },
  { id: "photo2-017", kind: "photo", text: "写真で一言：ベンチに整列するハトたち、何を待ってる？", image: "photo2-017", imageDesc: "公園のベンチの背もたれに一列に並ぶハトの写真" },
  { id: "photo2-018", kind: "photo", text: "写真で一言：横断歩道を渡るカルガモ親子、待ってる車に一言は？", image: "photo2-018", imageDesc: "横断歩道を一列で渡るカルガモの親子と、止まって待つ車の写真" },
  { id: "photo2-019", kind: "photo", text: "写真で一言：銅像の頭に止まったハト、なんて言ってる？", image: "photo2-019", imageDesc: "銅像の頭の上に胸を張って止まるハトの写真" },
  { id: "photo2-020", kind: "photo", text: "写真で一言：春の日差しで溶けかけてる雪だるま、なんて言ってる？", image: "photo2-020", imageDesc: "春の公園で溶けて傾いている、赤いマフラーの雪だるまの写真" },
  { id: "photo2-021", kind: "photo", text: "写真で一言：金魚鉢からこっちを見る金魚、なんて言ってる？", image: "photo2-021", imageDesc: "金魚鉢のガラスに顔を寄せてこちらを凝視する金魚の写真" },
  { id: "photo2-022", kind: "photo", text: "写真で一言：ポストの上でドヤ顔のカラス、なんて言ってる？", image: "photo2-022", imageDesc: "赤い郵便ポストの上で瓶の蓋をくわえたカラスの写真" },
  { id: "photo2-023", kind: "photo", text: "写真で一言：鳥と仲良しのかかし、なんて言ってる？", image: "photo2-023", imageDesc: "田んぼで腕や帽子に小鳥が止まっているかかしの写真" },
  { id: "photo2-024", kind: "photo", text: "写真で一言：大あくびのカバ、なんて言ってる？", image: "photo2-024", imageDesc: "動物園のプールで大きな口を開けてあくびするカバの写真" },
  { id: "photo2-025", kind: "photo", text: "写真で一言：みんなと違う方を向いてるフラミンゴ、なんて言ってる？", image: "photo2-025", imageDesc: "群れの中で1羽だけ違う方を向いているフラミンゴの写真" },
  { id: "photo2-026", kind: "photo", text: "写真で一言：頬袋パンパンのリス、なんて言ってる？", image: "photo2-026", imageDesc: "頬袋を膨らませ、ドングリに囲まれてこちらを見るリスの写真" },
  { id: "photo2-027", kind: "photo", text: "写真で一言：スイカを警戒する子猫、なんて言ってる？", image: "photo2-027", imageDesc: "キッチンの床で大きなスイカにそっと前足を伸ばす子猫の写真" },
  { id: "photo2-028", kind: "photo", text: "写真で一言：前髪で目が隠れたアルパカ、なんて言ってる？", image: "photo2-028", imageDesc: "牧場で前髪の毛が目を覆っているアルパカの写真" },
  { id: "photo2-029", kind: "photo", text: "写真で一言：葉っぱの傘をさすカエル、なんて言ってる？", image: "photo2-029", imageDesc: "雨の中で葉っぱを傘のように持つカエルの写真" },
  { id: "photo2-030", kind: "photo", text: "写真で一言：見張り中のミーアキャット、なんて言ってる？", image: "photo2-030", imageDesc: "岩の上で直立して見張りをし、後ろで仲間が寝転がるミーアキャットの写真" },
  { id: "photo3-001", kind: "photo", text: "写真で一言：キーボードの上で寝落ちした猫、寝言で一言は？", image: "photo3-001", imageDesc: "ノートパソコンのキーボードの上に顔を乗せて寝落ちした猫の写真" },
  { id: "photo3-002", kind: "photo", text: "写真で一言：釣りをするクマ、今日の言い訳は？", image: "photo3-002", imageDesc: "湖畔で釣り竿を持って座るクマ、横のバケツは空っぽの写真" },
  { id: "photo3-003", kind: "photo", text: "写真で一言：スーパーでカートを押すサル、なんて言ってる？", image: "photo3-003", imageDesc: "スーパーの通路でショッピングカートを押すサルの写真" },
  { id: "photo3-004", kind: "photo", text: "写真で一言：エプロンをつけて皿洗いをするアライグマ、なんて言ってる？", image: "photo3-004", imageDesc: "台所の流しでエプロンをつけて皿を洗うアライグマの写真" },
  { id: "photo3-005", kind: "photo", text: "写真で一言：ランドセルを背負った子犬、学校で一言は？", image: "photo3-005", imageDesc: "赤いランドセルを背負って校門の前に立つ子犬の写真" },
  { id: "photo3-006", kind: "photo", text: "写真で一言：ギターを抱えたカンガルー、なんて言ってる？", image: "photo3-006", imageDesc: "アコースティックギターを抱えて立つカンガルーの写真" },
  { id: "photo3-007", kind: "photo", text: "写真で一言：ラーメンをすするタヌキ、なんて言ってる？", image: "photo3-007", imageDesc: "屋台のカウンターでラーメンをすするタヌキの写真" },
  { id: "photo3-008", kind: "photo", text: "写真で一言：体重計から目をそらすブタ、なんて言ってる？", image: "photo3-008", imageDesc: "体重計に乗って顔を横に向けて目をそらすブタの写真" },
  { id: "photo3-009", kind: "photo", text: "写真で一言：毛を刈られたばかりのヒツジ、なんて言ってる？", image: "photo3-009", imageDesc: "毛を刈られてすっきりした体で牧場に立つヒツジの写真" },
  { id: "photo3-010", kind: "photo", text: "写真で一言：バーベルを持ち上げるアリ、なんて言ってる？", image: "photo3-010", imageDesc: "小さなバーベルを持ち上げようとするアリのマクロ写真風の一枚" },
  { id: "photo3-011", kind: "photo", text: "写真で一言：枝にぶら下がるナマケモノ、なんて言ってる？", image: "photo3-011", imageDesc: "木の枝にぶら下がってゆったりした表情のナマケモノの写真" },
  { id: "photo3-012", kind: "photo", text: "写真で一言：たこ焼きを見つめるタコ、なんて言ってる？", image: "photo3-012", imageDesc: "皿のたこ焼きをじっと見つめるタコの写真" },
  { id: "photo3-013", kind: "photo", text: "写真で一言：絶叫マシンの最前列で叫ぶこの人、なんて言ってる？", image: "photo3-013", imageDesc: "ジェットコースターの最前列で両手を上げて絶叫する男性の写真" },
  { id: "photo3-014", kind: "photo", text: "写真で一言：顔中わたあめだらけのこの子、なんて言ってる？", image: "photo3-014", imageDesc: "大きなわたあめを食べて顔中ベタベタになった子どもの写真" },
  { id: "photo3-015", kind: "photo", text: "写真で一言：回転寿司で皿を積み上げたこの人、なんて言ってる？", image: "photo3-015", imageDesc: "回転寿司のカウンターで空き皿を高く積み上げた男性の写真" },
  { id: "photo3-016", kind: "photo", text: "写真で一言：頭の上に鳥の巣を作られたこの人、なんて言ってる？", image: "photo3-016", imageDesc: "ベンチに座る男性の頭の上に鳥の巣ができて小鳥がいる写真" },
  { id: "photo3-017", kind: "photo", text: "写真で一言：顔に落書きされたまま寝てるこの人、起きて一言は？", image: "photo3-017", imageDesc: "ソファで寝ている人の顔にマジックで落書きがされている写真" },
  { id: "photo3-018", kind: "photo", text: "写真で一言：大量の風船で浮かびそうなこの子、なんて言ってる？", image: "photo3-018", imageDesc: "たくさんの風船を持って足が少し浮き上がった子どもの写真" },
  { id: "photo3-019", kind: "photo", text: "写真で一言：財布を逆さに振るこの人、なんて言ってる？", image: "photo3-019", imageDesc: "ATMの前で空の財布を逆さにして振る男性の写真" },
  { id: "photo3-020", kind: "photo", text: "写真で一言：カラオケで熱唱するおばあちゃん、なんて言ってる？", image: "photo3-020", imageDesc: "カラオケボックスでマイクを握って熱唱するおばあちゃんの写真" },
  { id: "photo3-021", kind: "photo", text: "写真で一言：靴を釣り上げたこの人、なんて言ってる？", image: "photo3-021", imageDesc: "釣り堀で魚ではなく靴を釣り上げてしまった男性の写真" },
  { id: "photo3-022", kind: "photo", text: "写真で一言：砂に埋められたこの人、なんて言ってる？", image: "photo3-022", imageDesc: "ビーチで首から下を砂に埋められた人の写真" },
  { id: "photo3-023", kind: "photo", text: "写真で一言：巨大なピザを抱えたこの人、なんて言ってる？", image: "photo3-023", imageDesc: "自分より大きなピザの箱を両手で抱える配達員の写真" },
  { id: "photo3-024", kind: "photo", text: "写真で一言：ヨガ教室で一人だけポーズが違うこの人、なんて言ってる？", image: "photo3-024", imageDesc: "ヨガ教室で一人だけ違うポーズをしている女性の写真" },
  { id: "photo3-025", kind: "photo", text: "写真で一言：笑ってるみたいなアザラシ、なんて言ってる？", image: "photo3-025", imageDesc: "笑顔のように見える表情のアザラシの写真" },
  { id: "photo3-026", kind: "photo", text: "写真で一言：びっくりして目を丸くするプレーリードッグ、なんて言ってる？", image: "photo3-026", imageDesc: "直立して目を丸く驚くプレーリードッグの写真" },
  { id: "photo3-027", kind: "photo", text: "写真で一言：ふてくされた顔のブルドッグ、なんて言ってる？", image: "photo3-027", imageDesc: "不満そうにふてくされた表情のブルドッグの写真" },
  { id: "photo3-028", kind: "photo", text: "写真で一言：眠そうなレッサーパンダ、なんて言ってる？", image: "photo3-028", imageDesc: "枝の上で眠そうに目を細めるレッサーパンダの写真" },
  { id: "photo3-029", kind: "photo", text: "写真で一言：シャボン玉を追いかける子猫、なんて言ってる？", image: "photo3-029", imageDesc: "シャボン玉に前足を伸ばして追いかける子猫の写真" },
  { id: "photo3-030", kind: "photo", text: "写真で一言：くしゃみ寸前のウサギ、なんて言ってる？", image: "photo3-030", imageDesc: "鼻をひくつかせてくしゃみしそうなウサギの写真" },
  { id: "photo3-031", kind: "photo", text: "写真で一言：怒って膨らんだフグ、なんて言ってる？", image: "photo3-031", imageDesc: "水槽で丸く膨らんで怒った様子のフグの写真" },
  { id: "photo3-032", kind: "photo", text: "写真で一言：ドヤ顔のニワトリ、なんて言ってる？", image: "photo3-032", imageDesc: "胸を張ってドヤ顔を決めるニワトリの写真" },
  { id: "photo3-033", kind: "photo", text: "写真で一言：鏡の中の自分とケンカする小鳥、なんて言ってる？", image: "photo3-033", imageDesc: "鏡に向かって威嚇するセキセイインコの写真" },
  { id: "photo3-034", kind: "photo", text: "写真で一言：初めての雪を窓から見る猫、なんて言ってる？", image: "photo3-034", imageDesc: "窓の外に降る雪をじっと見つめる室内の猫の写真" },
  { id: "photo3-035", kind: "photo", text: "写真で一言：電線に並んだムクドリたち、端っこの一羽が一言", image: "photo3-035", imageDesc: "電線にびっしり並ぶムクドリの群れと少し離れた端の一羽の写真" },
  { id: "photo3-036", kind: "photo", text: "写真で一言：店の前で整列するマネキンたち、なんて言ってる？", image: "photo3-036", imageDesc: "洋服店の前に一列に整列したマネキンたちの写真" },
  { id: "photo3-037", kind: "photo", text: "写真で一言：ひまわりの上で昼寝するテントウムシ、なんて言ってる？", image: "photo3-037", imageDesc: "ひまわりの花の上で休むテントウムシの写真" },
  { id: "photo3-038", kind: "photo", text: "写真で一言：一緒に干されたぬいぐるみ、なんて言ってる？", image: "photo3-038", imageDesc: "洗濯物と一緒に物干し竿に洗濯バサミで干されたぬいぐるみの写真" },
  { id: "photo3-039", kind: "photo", text: "写真で一言：エスカレーターの前で固まるカメ、なんて言ってる？", image: "photo3-039", imageDesc: "エスカレーターの乗り口の前で立ち止まるカメの写真" },
  { id: "photo3-040", kind: "photo", text: "写真で一言：落ち葉の山から顔を出したハリネズミ、なんて言ってる？", image: "photo3-040", imageDesc: "落ち葉の山から顔だけを出すハリネズミの写真" },
  { id: "photo3-041", kind: "photo", text: "写真で一言：こたつで顔だけ出して寝るおじいちゃん、なんて言ってる？", image: "photo3-041", imageDesc: "こたつに潜って顔だけ出して気持ちよさそうに寝るおじいちゃんの写真" },
  { id: "photo3-042", kind: "photo", text: "写真で一言：強風で暴れる洗濯物、なんて言ってる？", image: "photo3-042", imageDesc: "ベランダで強風に激しくなびく洗濯物の写真" },
  { id: "photo3-043", kind: "photo", text: "写真で一言：バス停に並ぶ雪だるま親子、なんて言ってる？", image: "photo3-043", imageDesc: "雪のバス停に並んでバスを待つ雪だるまの親子の写真" },
  { id: "photo3-044", kind: "photo", text: "写真で一言：カラーコーンのてっぺんのスズメ、なんて言ってる？", image: "photo3-044", imageDesc: "工事現場のカラーコーンのてっぺんに止まるスズメの写真" },
  { id: "photo3-045", kind: "photo", text: "写真で一言：自転車に乗れた子どもの後ろで泣くお父さん、なんて言ってる？", image: "photo3-045", imageDesc: "初めて一人で自転車に乗れた子どもの後ろで感動して泣く父親の写真" },
  { id: "photo3-046", kind: "photo", text: "写真で一言：お手伝いで床中泡だらけにしたこの子、なんて言ってる？", image: "photo3-046", imageDesc: "掃除のお手伝いで床一面を泡だらけにした子どもの写真" },
  { id: "photo3-047", kind: "photo", text: "写真で一言：会議で一人だけ居眠りするこの課長、なんて言ってる？", image: "photo3-047", imageDesc: "会議室で一人だけ舟をこいで居眠りする中年男性の写真" },
  { id: "photo3-048", kind: "photo", text: "写真で一言：大掃除そっちのけでアルバムに見入る家族、なんて言ってる？", image: "photo3-048", imageDesc: "大掃除の途中で昔のアルバムを開いて見入ってしまう家族の写真" },
  { id: "photo3-049", kind: "photo", text: "写真で一言：運動会で本気になりすぎたお父さん、なんて言ってる？", image: "photo3-049", imageDesc: "運動会の保護者リレーで本気の表情で走る父親の写真" },
  { id: "photo3-050", kind: "photo", text: "写真で一言：料理教室で一人だけ煙を出すこの生徒、なんて言ってる？", image: "photo3-050", imageDesc: "料理教室で一人だけフライパンから煙を上げている生徒の写真" },
];


// 生成に失敗したときの予備回答。キャラごとに口調を変え、
// どのお題でも一応成立する汎用ボケを複数用意して繰り返し感を減らす。
const CPU_FALLBACKS: Record<"boketaro" | "tsukkomi", string[]> = {
  boketaro: [
    "全部、俺のせいにしてください",
    "入口で店員が全員こっちを見ている",
    "説明書が全部、謎かけで書いてある",
    "帰ろうとすると、なぜか拍手が起きる",
    "中に入った瞬間、知らない人と親戚になる",
    "昨日も同じことがあって、今日は二回目です",
    "理由は聞かないでください、俺も知らないので",
    "たぶん、そういう仕様なんです",
    "とりあえず全員、一回座りましょう",
    "俺の財布が先に謝ってます",
    "今の、練習です。本番はもっとすごいです",
    "誰か、時間を戻すボタン持ってませんか",
  ],
  tsukkomi: [
    "いや、まず説明書を読んでから来てください",
    "値段が全部「時価」で、聞くと泣かれる",
    "それ、入る前に言ってほしかったやつです",
    "常連だけが知ってるルール、多すぎませんか",
    "帰り道だけ、やけに丁寧に見送られる",
    "問題はそこじゃなくて、誰も止めなかったことです",
    "三回目でやっと、普通じゃないと気づきました",
    "せめて看板に、小さくでいいので書いてください",
    "まず、なんで誰も写真を撮らなかったんですか",
    "その説明、最初の3秒で全員置いていかれてます",
    "悪くないんですけど、順番が全部逆なんですよ",
    "いや、それ昨日も同じこと言ってましたよ",
  ],
};

type MatchRow = typeof schema.matches.$inferSelect;
type PlayerRow = typeof schema.players.$inferSelect;

const playerIdField = z.string().min(4).max(80);
const nameField = z.string().trim().max(12).default("");
const regionField = z.string().trim().max(12).optional();

const statsSchema = z.object({
  name: z.string(),
  region: z.string(),
  totalPoints: z.number(),
  wins: z.number(),
  losses: z.number(),
  draws: z.number(),
  streak: z.number(),
  bestStreak: z.number(),
  matchesPlayed: z.number(),
  votesReceived: z.number(),
});

function toStats(
  p: Pick<
    PlayerRow,
    | "name"
    | "region"
    | "totalPoints"
    | "wins"
    | "losses"
    | "draws"
    | "streak"
    | "bestStreak"
    | "matchesPlayed"
    | "votesReceived"
  >,
) {
  return {
    name: p.name,
    region: p.region,
    totalPoints: p.totalPoints,
    wins: p.wins,
    losses: p.losses,
    draws: p.draws,
    streak: p.streak,
    bestStreak: p.bestStreak,
    matchesPlayed: p.matchesPlayed,
    votesReceived: p.votesReceived,
  };
}

function cleanName(name: string): string {
  const n = name.trim().slice(0, 12);
  if (n.length === 0 || containsNgWord(n)) return "名無し芸人";
  return n;
}

// ---- 荒らし・安全対策: NGワードフィルタ（芸名・コメント） ----
// 個人情報の要求・連絡先交換・露骨な侮辱や性的表現などを弾く。
// 完全ではないため、通報・ブロック・司会の削除/ミュートと組み合わせる。
const NG_WORDS = [
  "死ね", "しね", "殺す", "ころす", "自殺", "氏ね",
  "セックス", "sex", "ちんこ", "まんこ", "おっぱい", "エロ", "えろ",
  "LINE交換", "らいん交換", "連絡先教えて", "電話番号教えて", "住所教えて",
  "学校名教えて", "本名教えて", "オフ会しよう", "クズ", "くず",
];

function normalizeForNg(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s　・.,、。!！?？~〜ー\-_]/g, "")
    .replace(/[ァ-ヶ]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0x60),
    );
}

function containsNgWord(text: string): boolean {
  // URL・短縮リンクは生テキストで判定する（"www"等のリアクションを弾かない）
  if (/https?:\/\/|www\.[a-z0-9-]+\.[a-z]{2,}|bit\.ly\//i.test(text)) return true;
  const normalized = normalizeForNg(text);
  return NG_WORDS.some((w) => normalized.includes(normalizeForNg(w)));
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * 本人だけが持つ鍵（playerSecret）の確認。
 * サーバーにはハッシュだけを保存し、他のクライアントへは決して送らない。
 * 初回提示時に紐付け、以降は一致しない操作（通報・ブロック・司会権限）を拒む。
 */
async function verifyPlayerSecret(
  ctx: Ctx,
  playerId: string,
  secret: string | undefined,
): Promise<boolean> {
  if (!secret || secret.length < 16) return false;
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.players)
    .where(eq(schema.players.id, playerId));
  const player = rows[0];
  if (!player) return false;
  const hash = await sha256Hex(secret);
  if (!player.secretHash) {
    await db
      .update(schema.players)
      .set({ secretHash: hash })
      .where(eq(schema.players.id, playerId));
    return true;
  }
  return player.secretHash === hash;
}

let cachedServerSecret: string | null = null;
async function serverSecret(ctx: Ctx): Promise<string> {
  if (cachedServerSecret) return cachedServerSecret;
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.serverSecrets)
    .where(eq(schema.serverSecrets.key, "handle-salt"));
  const found = rows[0];
  if (found) {
    cachedServerSecret = found.value;
    return found.value;
  }
  const value = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
  await db.insert(schema.serverSecrets).values({ key: "handle-salt", value });
  cachedServerSecret = value;
  return value;
}

/**
 * 他のプレイヤーを指すための不透明ハンドル。
 * 生のplayerIdはクライアントへ返さず、通報・ブロック・ミュートの対象指定は
 * このハンドル（対戦ごとに変わる）で行い、サーバー側で本人へ解決する。
 */
async function handleFor(
  ctx: Ctx,
  matchId: number,
  playerId: string,
): Promise<string> {
  const salt = await serverSecret(ctx);
  return (await sha256Hex(`${salt}:${matchId}:${playerId}`)).slice(0, 24);
}

async function resolveHandle(
  ctx: Ctx,
  match: MatchRow,
  handle: string,
): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const candidates = new Set<string>();
  for (const id of [match.playerA, match.playerB, match.hostId]) {
    if (id) candidates.add(id);
  }
  const commentAuthors = await db
    .select()
    .from(schema.comments)
    .where(eq(schema.comments.matchId, match.id));
  for (const c of commentAuthors) candidates.add(c.authorId);
  const judgeRows = await db
    .select()
    .from(schema.judges)
    .where(eq(schema.judges.matchId, match.id));
  for (const j of judgeRows) candidates.add(j.judgeId);
  for (const id of candidates) {
    if ((await handleFor(ctx, match.id, id)) === handle) return id;
  }
  return null;
}

/** どちらか一方向でもブロック関係にある相手のID集合 */
async function blockedIdsFor(ctx: Ctx, playerId: string): Promise<Set<string>> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({ blockerId: schema.blocks.blockerId, blockedId: schema.blocks.blockedId })
    .from(schema.blocks)
    .where(or(eq(schema.blocks.blockerId, playerId), eq(schema.blocks.blockedId, playerId)));
  const ids = new Set<string>();
  for (const r of rows) {
    if (r.blockerId === playerId) ids.add(r.blockedId);
    if (r.blockedId === playerId) ids.add(r.blockerId);
  }
  return ids;
}

async function upsertPlayer(
  ctx: Ctx,
  id: string,
  name: string,
  profile?: { region?: string },
): Promise<PlayerRow> {
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  const clean = cleanName(name);
  const cleanRegion =
    profile?.region === undefined ? undefined : profile.region.trim().slice(0, 12);
  const existing = await db.select().from(schema.players).where(eq(schema.players.id, id));
  const found = existing[0];
  if (found) {
    const updatedName = name.trim().length > 0 ? clean : found.name;
    const updatedRegion = cleanRegion === undefined ? found.region : cleanRegion;
    await db
      .update(schema.players)
      .set({
        name: updatedName,
        region: updatedRegion,
        lastSeenAt: now,
      })
      .where(eq(schema.players.id, id));
    return {
      ...found,
      name: updatedName,
      region: updatedRegion,
      lastSeenAt: now,
    };
  }
  const row: PlayerRow = {
    id,
    name: clean,
    region: cleanRegion ?? "",
    isComedian: 0,
    comedianVerified: 0,
    totalPoints: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    streak: 0,
    bestStreak: 0,
    matchesPlayed: 0,
    votesReceived: 0,
    secretHash: "",
    createdAt: now,
    lastSeenAt: now,
  };
  await db.insert(schema.players).values(row);
  return row;
}

function pickPrompt(usedJson: string): {
  prompt: string;
  promptImage: string | null;
  usedJson: string;
} {
  let used: string[] = [];
  try {
    const parsed: unknown = JSON.parse(usedJson);
    if (Array.isArray(parsed)) used = parsed.filter((x): x is string => typeof x === "string");
  } catch {
    used = [];
  }
  const fresh = PROMPTS.filter((p) => !used.includes(p.id));
  const pool = fresh.length > 0 ? fresh : PROMPTS;
  // カテゴリ配分: 写真50% / もし9% / こんな〜は嫌だ11% / あるある9% /
  // セリフ穴埋め6% / ネーミング6% / 言い訳6% / その他3%。
  // v3.3: ふみやの決定で写真の出現率を本家仕様の15%から50%へ変更。
  // 写真以外は従来の相対比を保ったまま合計50%へ圧縮した。
  const weights: [PromptDef["kind"], number][] = [
    ["photo", 0.5], ["moshi", 0.09], ["konna", 0.11], ["aruaru", 0.09],
    ["serifu", 0.06], ["naming", 0.06], ["excuse", 0.06], ["other", 0.03],
  ];
  let roll = Math.random();
  let wantedKind: PromptDef["kind"] = "konna";
  for (const [kind, w] of weights) {
    if (roll < w) { wantedKind = kind; break; }
    roll -= w;
  }
  const wantedKinds: PromptDef["kind"][] = [wantedKind];
  const preferred = pool.filter((p) => wantedKinds.includes(p.kind));
  const candidates = preferred.length > 0 ? preferred : pool;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? PROMPTS[0];
  if (!chosen) return { prompt: "写真で一言", promptImage: null, usedJson };
  return {
    prompt: chosen.text,
    promptImage: chosen.image ?? null,
    usedJson: JSON.stringify([...used, chosen.id]),
  };
}

function promptContext(match: MatchRow): string {
  if (!match.promptImage) return `お題「${match.prompt}」`;
  const def = PROMPTS.find((p) => p.image === match.promptImage);
  const desc = def?.imageDesc ?? "面白い写真";
  return `お題「${match.prompt}」。写真の内容: ${desc}。この問いに答える一言（セリフやツッコミ）が回答です`;
}

type CpuPersona = "boketaro" | "tsukkomi";

function cpuFallback(persona: CpuPersona = "boketaro", exclude: string[] = []): string {
  const pool = CPU_FALLBACKS[persona];
  // v3.2: 試合内の既出回答は除外して選ぶ（同一文の連続・重複を出さない）。
  // プールが枯渇した場合のみ、やむを得ずプール全体から選ぶ
  // （通常経路では generateCpuAnswer が先に推論層のローカル候補生成を
  // 使うため、ここに枯渇状態で到達することはない）。
  const fresh = pool.filter((line) => !exclude.includes(line));
  const choices = fresh.length > 0 ? fresh : pool;
  return (
    choices[Math.floor(Math.random() * choices.length)] ??
    pool[0] ??
    "全部、俺のせいにしてください"
  );
}

/**
 * 回答の「型」カタログ。毎回同じ言い回し・同じオチの付け方にならないよう、
 * お題の種類とキャラに合う型を3つ選び、それぞれの型で候補を作らせて
 * いちばん面白いものを採用する。
 */
type AnswerStyle = {
  id: string;
  label: string;
  /** 型の作り方（生成プロンプトにそのまま入る） */
  how: string;
  /** この型が活きるお題の種類 */
  kinds: PromptDef["kind"][];
  /** キャラとの相性（0〜2）。ボケ太郎とツッコミ次郎で選び方が変わる */
  affinity: Record<CpuPersona, number>;
};

const ANSWER_STYLES: AnswerStyle[] = [
  { id: "aruaru", label: "あるある共感", how: "誰もが一度は経験した具体的な瞬間を切り取る。「あるある」とは言わず、場面の細部で共感させる（例: 傘をさした瞬間に限って、目的地に着く頃には晴れている）", kinds: ["aruaru", "konna", "other"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "excuse", label: "言い訳", how: "責任を、壮大すぎる理由か、どうでもよすぎる理由にすり替える。本人は真剣なのが笑いどころ（例: 遅れたのは僕じゃなくて、時計が先に諦めたんです）", kinds: ["excuse", "photo", "serifu"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "naming", label: "ネーミング", how: "名前そのもので笑わせ、短いキャッチコピーを一言添える。名前は耳で聞いてすぐ分かる言葉で（例: 「絶対起きる君」。起きないと保証書が自動で破れます）", kinds: ["naming", "moshi", "other"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "serifu", label: "セリフ", how: "登場人物（やモノ）の本音が漏れた一言にする。説明せず、セリフだけで状況が分かるように（例: その缶、開けるの遅くないですか）", kinds: ["photo", "serifu", "moshi"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "tsukkomi", label: "ツッコミ", how: "常識人の目線で、変なところを短く鋭く指摘する。比較や具体的な数字を使うと切れ味が出る（例: それ、傘じゃなくてパラボラアンテナになってますよ）", kinds: ["photo", "konna", "aruaru", "serifu"], affinity: { boketaro: 0, tsukkomi: 2 } },
  { id: "gijinka", label: "擬人化の本音", how: "モノや動物の側の都合・愚痴・本音として答える。人間側が振り回されている感じを出す（例: 夜中に開けられるの、こっちも心の準備が要るんです）", kinds: ["moshi", "photo", "other"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "analogy", label: "例え", how: "別の日常場面に例えて、ズレを分かりやすくする。例え先は身近なもの（学校・職場・家庭）から（例: 月曜の朝の自分みたいに、エンジンだけかかって進まない）", kinds: ["konna", "aruaru", "naming", "other"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "number", label: "具体数字", how: "妙に具体的な数字・時間・金額・回数を入れて、変なリアリティを出す。数字は1つだけ（例: 3回ノックして、返事がなければもう1回寝ます）", kinds: ["konna", "aruaru", "excuse", "moshi"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "reversal", label: "逆転", how: "立場や主従、原因と結果を逆にする。誰が偉いのか・誰が困っているのかをひっくり返す（例: 犬が散歩に連れて行ってくれないと、僕は外に出ません）", kinds: ["moshi", "serifu", "excuse", "other"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "announce", label: "アナウンス・店員風", how: "丁寧なアナウンスや店員の言い回しのまま、内容だけが変。丁寧さと内容の落差で笑わせる（例: お待たせいたしました。本日、やる気は品切れでございます）", kinds: ["konna", "moshi", "serifu"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "child", label: "子供の理屈", how: "素朴で単純な理屈だが、一理ある言い分にする。難しい言葉は使わない（例: だって宿題は、明日やるって約束したもん。明日は明日だけど）", kinds: ["excuse", "naming", "other", "photo"], affinity: { boketaro: 2, tsukkomi: 0 } },
  { id: "small", label: "小さい不幸", how: "派手な事件ではなく、地味に嫌な具体的な一場面にする。小さいほど共感と笑いが強い（例: 靴下の片方だけ、洗濯機の中で行方不明になりました）", kinds: ["konna", "aruaru", "photo"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "overreact", label: "過剰反応", how: "小さいことを、国家行事や大事件のように大げさに扱う。真剣さの度合いが笑いどころ（例: プリンが1個消えたので、家庭内サミットが開かれました）", kinds: ["excuse", "serifu", "naming", "aruaru"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "rule", label: "新ルール", how: "その世界に変なルールを1つだけ追加し、そのルールの具体的な運用まで言い切る（例: 遅刻した人は、その日の給食のおかわり権を失います）", kinds: ["moshi", "konna", "other"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "confession", label: "告白", how: "今まで隠していた本音や秘密を打ち明ける形にする。打ち明ける相手への気まずさも添える（例: 実は私、傘をさすタイミングを毎回間違えています）", kinds: ["photo", "serifu", "aruaru", "excuse"], affinity: { boketaro: 1, tsukkomi: 1 } },
  { id: "suttoboke", label: "第三者のすっとぼけ", how: "関係ない第三者が、状況をまったく分かっていない一言を言う。本人は善意で言っている（例: あら、今日は傘の裏側が流行りなんですね）", kinds: ["photo", "serifu", "other"], affinity: { boketaro: 2, tsukkomi: 0 } },
  { id: "jikkyo", label: "実況中継", how: "スポーツ実況のように状況を伝える。「さあ〜」とは言わず、事実の描写だけで熱を出す（例: 出た、傘が完全に裏返った！ 本人もまだ気づいていない！）", kinds: ["photo", "aruaru", "other"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "shazai", label: "謝罪会見", how: "大げさに謝る形で、謝る内容の小ささ・責任の取り方のズレで笑わせる（例: プリンの件は私が全責任を負い、残りは弟が食べます）", kinds: ["excuse", "serifu", "konna"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "manual", label: "取り扱い説明書", how: "そのモノ・人の「取扱注意」として淡々と答える。注意書きの具体性で笑わせる（例: 取扱注意：月曜の朝は声をかけず、コーヒーを近くに置くこと）", kinds: ["konna", "moshi", "naming"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "weather", label: "天気予報風", how: "予報の言い回し（「〜でしょう」「ところにより」）で、その場の状況を伝える（例: 傘の周辺では、ところにより裏返るでしょう）", kinds: ["moshi", "aruaru", "other"], affinity: { boketaro: 1, tsukkomi: 1 } },
  { id: "letter", label: "置き手紙・メモ", how: "その場に残された短いメモや置き手紙の文面として答える。書き手の事情が滲むように（例: プリンは冷蔵庫の奥に隠した。見つけた人は運がいい）", kinds: ["photo", "excuse", "serifu"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "history", label: "歴史に残る一言", how: "偉人の名言のような格調で、内容だけがくだらない。格調と内容の落差で笑わせる（例: 我輩は決して遅刻しない。時計の方が、勝手に進んでいるのだ）", kinds: ["serifu", "moshi", "other"], affinity: { boketaro: 2, tsukkomi: 0 } },
];

/** お題の種類ごとの答え方の指針 */
const PROMPT_KIND_GUIDANCE: Record<PromptDef["kind"], string> = {
  photo: "写真の人物（や動物）のセリフ、またはその場へのツッコミとして答える。写真の説明はしない",
  moshi: "その世界のルールが1つ変わった結果の、具体的な一場面で答える。抽象的な感想にしない",
  konna: "嫌な仕様を1つだけ具体的に言い切る。複数を並べず、一番嫌な一点に絞る",
  aruaru: "場面の細部まで具体的に。誰の・いつの・どの瞬間かが見えるようにする",
  serifu: "続きや背景が一言で分かるように。意外だが、言われれば納得できる方向へ",
  naming: "名前が主役。長く説明せず、名前と短い一言で完結させる",
  excuse: "言い訳として成立しそうで成立しない、絶妙なラインを狙う。謝罪の言葉で終わらせない",
  other: "具体的な一場面か一言で答える。抽象的な説明にしない",
};

function promptKindOf(match: MatchRow): PromptDef["kind"] {
  const def = PROMPTS.find(
    (p) => p.text === match.prompt || (match.promptImage && p.image === match.promptImage),
  );
  return def?.kind ?? "other";
}

/**
 * 今回使う型を3つ選ぶ。お題との相性とキャラの相性で重み付けし、
 * 試合・ラウンド・キャラで種を変えて、同じ組み合わせが続かないようにする。
 */
function pickAnswerStyles(
  match: MatchRow,
  persona: CpuPersona,
  kind: PromptDef["kind"],
): AnswerStyle[] {
  let seed = match.id * 7919 + match.round * 104729 + (persona === "tsukkomi" ? 1299709 : 15485863);
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const scored = ANSWER_STYLES.map((style) => ({
    style,
    score:
      (style.kinds.includes(kind) ? 3 : 0) +
      style.affinity[persona] * 1.5 +
      // 乱数幅は相性（kind +3 / キャラ最大 +3）より小さく抑え、
      // 相性の高い型が勝ちやすくする（v3改訂: 2.5 → 1.5）
      rand() * 1.5,
  })).sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map((s) => s.style);
}

/** この試合で既に出た回答（言い回し・オチの繰り返しを避けるため） */
async function previousAnswers(ctx: Ctx, match: MatchRow): Promise<string[]> {
  try {
    const db = ctx.db<typeof schema>();
    const rows = await db
      .select()
      .from(schema.rounds)
      .where(eq(schema.rounds.matchId, match.id))
      .orderBy(desc(schema.rounds.round));
    const answers: string[] = [];
    for (const row of rows.slice(0, 4)) {
      if (row.answerA && row.answerA !== TIMEOUT_ANSWER) answers.push(row.answerA);
      if (row.answerB && row.answerB !== TIMEOUT_ANSWER) answers.push(row.answerB);
    }
    return answers.slice(0, 6);
  } catch {
    return [];
  }
}

/**
 * 自分（このAIキャラ）の直近の回答。前回と型・語尾・オチの置き方を
 * 変えさせるため、相手の回答と分けてプロンプトへ提示する（v3改訂）。
 * AI同士戦: ボケ太郎=A側 / ツッコミ次郎=B側。CPU戦: AI芸人は常にB側。
 */
async function previousOwnAnswer(
  ctx: Ctx,
  match: MatchRow,
  persona: CpuPersona,
): Promise<string | null> {
  const ownIsA = match.mode === "aivsai" && persona === "boketaro";
  try {
    const db = ctx.db<typeof schema>();
    const rows = await db
      .select()
      .from(schema.rounds)
      .where(eq(schema.rounds.matchId, match.id))
      .orderBy(desc(schema.rounds.round));
    for (const row of rows.slice(0, 4)) {
      const ans = ownIsA ? row.answerA : row.answerB;
      if (ans && ans !== TIMEOUT_ANSWER) return ans;
    }
    return null;
  } catch {
    return null;
  }
}

const CPU_CHARACTERS: Record<CpuPersona, string> = {
  boketaro:
    "あなたは大喜利芸人「ボケ太郎」です。天然で、少しズレた視点のボケが得意です。本人は真面目に言っているのに、どこか間違っているのが持ち味です。語尾は「です」「ます」や体言止めなど、回ごとに変えてください",
  tsukkomi:
    "あなたは大喜利芸人「ツッコミ次郎」です。常識人の目線で、変なところを短く鋭く切り返すのが得意です。怒鳴るのではなく、冷静に事実を指摘して笑わせます。語尾は「〜ですよ」「〜じゃないですか」など、回ごとに変えてください",
};

/** AI芸人の回答を生成する。失敗・時間切れでも必ず回答文を返す。 */
async function generateCpuAnswer(
  ctx: Ctx,
  match: MatchRow,
  persona: CpuPersona = "boketaro",
): Promise<string> {
  const kind = promptKindOf(match);
  const styles = pickAnswerStyles(match, persona, kind);
  const previous = await previousAnswers(ctx, match);
  const ownPrevious = await previousOwnAnswer(ctx, match, persona);
  const styleList = styles
    .map((s, i) => `${i + 1}. 型「${s.label}」: ${s.how}`)
    .join("\n");
  const avoid =
    previous.length > 0
      ? `\nこの試合で既に出た回答（言い回し・オチの付け方・語尾が似ないようにしてください）:\n${previous.map((a) => `- ${a}`).join("\n")}`
      : "";
  // 自分の前回回答は分けて提示し、型・語尾・オチの置き方を変えさせる（v3改訂 B-3）
  const ownAvoid = ownPrevious
    ? `\n前回のあなたの回答: 「${ownPrevious}」\n今回は前回と違う型・違う語尾・違うオチの置き方にしてください。`
    : "";
  const prompt = [
    `${CPU_CHARACTERS[persona]}。`,
    `${promptContext(match)}。`,
    `答え方の指針: ${PROMPT_KIND_GUIDANCE[kind]}。`,
    `次の3つの型で、それぞれ1つずつ候補を作ってください。型ごとに発想を変え、似た候補を並べないこと。\n${styleList}`,
    "各候補の条件:",
    "- 声で発表されるので、耳で聞いて一度で分かる言葉にする。読みにくい漢字、記号、英字の略語は避ける",
    "- 15〜45文字を目安に、オチは最後の言葉に置く。前置きや説明（「答えは」など）は付けない",
    "- お題の言葉をそのまま繰り返さない。具体的な場面・物・数字を1つ入れると強くなる",
    // キャラ別の必須要素（v3改訂 B-2）。人格文そのものは本家の文を維持する
    persona === "boketaro"
      ? "- 候補には必ず、具体的なモノ・場所・数字のどれか1つを入れてください"
      : "- 候補には必ず、おかしい点の名指し（何が・どう変か）を入れてください",
    "- 下ネタ、差別的な表現、実在の人物・番組・商品名は使わない",
    // 自己評価は3軸で厳しく付けさせ、横並びを防ぐ（v3改訂 B-1）
    "各候補の自己評価は、次の3軸で厳しく付けてください：意外性（ありきたりな発想でないか）、具体性（場面が目に浮かぶか）、リズム（声に出して読みやすいか）。3軸の合計が高い候補が良い回答です。全候補に同じ点を付けないこと。",
    avoid,
    ownAvoid,
  ]
    .filter(Boolean)
    .join("\n");
  const cpuSchema = z.object({
    candidates: z
      .array(
        z.object({
          style: z.string().max(30),
          answer: z.string().min(1).max(120),
          score: z.number().min(0).max(10),
        }),
      )
      .min(1)
      .max(4),
  });
  const pickBest = (
    candidates: { answer: string; score: number }[],
  ): string | null => {
    const usable = candidates
      .map((c) => ({ ...c, answer: c.answer.trim().slice(0, 80) }))
      .filter((c) => c.answer.length >= 4 && !previous.includes(c.answer));
    if (usable.length === 0) return null;
    // 自己評価が一番高い候補を採用。同点なら短い方（声で伝わりやすい）
    usable.sort((a, b) => b.score - a.score || a.answer.length - b.answer.length);
    return usable[0]?.answer ?? null;
  };
  try {
    // v3.2: タイムアウトを 15秒 → 30秒に引き上げ（VPS→gpt-4o の実測余裕）
    const generated = await ctx.inference.complete(prompt, {
      schema: cpuSchema,
      timeout_secs: 30,
    });
    const best = pickBest(generated.candidates);
    if (best) return best;
  } catch (e) {
    // 種別だけログに残す（キー・本文は出さない）
    const kind =
      e && typeof e === "object" && "kind" in e ? String(e.kind) : "unknown";
    console.error(`[actions] generateCpuAnswer: inference failed kind=${kind}`);
  }
  // v3.2: 定型文プールの前に、推論層のローカル候補生成（お題連動テンプレ）を
  // 使う。お題ごとに文面が変わり、既出とも被らないため、OpenAI 障害時でも
  // 同じ定型文が連続する事故が起きない。
  try {
    if (typeof ctx.inference.completeLocal === "function") {
      const local = await ctx.inference.completeLocal(prompt, {
        schema: cpuSchema,
      });
      const bestLocal = pickBest(local.candidates);
      if (bestLocal) return bestLocal;
    }
  } catch {
    // ローカル生成まで失敗したら定型文プールへ（既出は除外して選ぶ）
  }
  return cpuFallback(persona, previous);
}

const PROMPT_KIND_LABELS: Record<PromptDef["kind"], string> = {
  photo: "写真で一言",
  moshi: "もし〜だったら",
  konna: "こんな〜は嫌だ",
  aruaru: "あるある",
  serifu: "セリフ・続き",
  naming: "ネーミング",
  excuse: "言い訳",
  other: "その他",
};

const audioMimeField = z.enum([
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/mpeg",
  "audio/wav",
  "audio/x-m4a",
]);

/**
 * サーバー側文字起こし。ブラウザの音声認識が公開されていない環境
 * （iOSアプリ内ブラウザ等）でも、録音データを送れば文字が返る。
 * 実行環境が無い・失敗した場合は空文字を返し、呼び出し側の
 * フォールバック（ブラウザ認識・手修正）に任せる。
 */
let transcribeRunning = 0;
const lastTranscribeAt = new Map<string, number>();
async function transcribeOnServer(
  ctx: Ctx,
  playerId: string,
  audioBase64: string,
  audioMimeType: z.infer<typeof audioMimeField>,
): Promise<{ ok: boolean; text: string; error: string | null }> {
  const now = Date.now();
  const last = lastTranscribeAt.get(playerId) ?? 0;
  if (now - last < 2_000) {
    return { ok: false, text: "", error: "少し間隔をあけてください" };
  }
  if (transcribeRunning >= 2) {
    return { ok: false, text: "", error: "文字起こしが混み合っています" };
  }
  if (lastTranscribeAt.size > 1000) {
    for (const [id, at] of lastTranscribeAt) {
      if (now - at > 60_000) lastTranscribeAt.delete(id);
    }
  }
  lastTranscribeAt.set(playerId, now);
  transcribeRunning += 1;
  try {
    const result = await ctx.executePrivileged(
      privilegedContracts.transcribeAudio,
      { audioBase64, audioMimeType },
    );
    return {
      ok: result.ok,
      text: result.text.replace(/\s+/g, " ").trim().slice(0, 200),
      error: result.error,
    };
  } catch {
    return { ok: false, text: "", error: "文字起こし環境が使えません" };
  } finally {
    transcribeRunning -= 1;
  }
}

/**
 * AI芸人の回答音声を合成してblobに保存する。失敗したらnullを返し、
 * 発表側の読み上げフォールバックに任せる（回答自体は必ず出す）。
 */
async function synthesizeCpuVoice(
  ctx: Ctx,
  match: MatchRow,
  answer: string,
  persona: CpuPersona = "boketaro",
): Promise<{ key: string; durationMs: number } | null> {
  try {
    const result = await ctx.executePrivileged(
      privilegedContracts.synthesizeSpeech,
      { text: answer, voice: persona === "tsukkomi" ? "low" : "normal" },
    );
    if (!result.ok || !result.audioBase64) return null;
    const binary = atob(result.audioBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    const key = `answers/${match.id}/round-${match.round}-cpu-${Date.now()}.mp3`;
    await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
    return {
      key,
      durationMs:
        result.durationMs > 0
          ? Math.min(30_000, result.durationMs)
          : ttsEstimateMs(answer),
    };
  } catch {
    return null;
  }
}

/** 音声が無い側（AI芸人の読み上げ等）の所要時間の見積もり */
function ttsEstimateMs(text: string | null): number {
  if (!text) return 1_500;
  return Math.min(15_000, Math.max(2_500, text.length * 260));
}

function sideDurationMs(
  audioKey: string | null,
  audioDurMs: number,
  answer: string | null,
): number {
  if (audioKey) {
    // 旧データなど長さ不明の音声は上限（20秒録音）ぶん確保して途中で切らない
    return audioDurMs > 0 ? Math.min(32_000, audioDurMs) : 30_000;
  }
  return ttsEstimateMs(answer);
}

/** 両方の発表を最後まで聞いてから判定できるだけの投票時間 */
function voteDuration(match: MatchRow): number {
  const revealMs =
    sideDurationMs(match.audioKeyA, match.audioDurAMs, match.answerA) +
    sideDurationMs(match.audioKeyB, match.audioDurBMs, match.answerB) +
    // 発表は両者とも「お題再読→間→回答の声→フリップ公開」の番組構成。
    // お題再読の録音音声（1人分およそ5.5秒）ぶんを両者分確保する
    5_500 * 2 +
    // 言い切り→フリップ→余韻→次のプレイヤー、の短縮した演出ぶん（両者分）
    2_500;
  return Math.min(VOTE_MAX_MS, Math.max(VOTE_MIN_MS, revealMs + VOTE_BASE_MS));
}

async function loadMatch(ctx: Ctx, matchId: number): Promise<MatchRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.matches).where(eq(schema.matches.id, matchId));
  return rows[0] ?? null;
}

/** 時間切れによるフェーズ進行を、読み取りのたびに遅延適用する。 */
async function advanceMatch(ctx: Ctx, match: MatchRow): Promise<MatchRow> {
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  let current = match;

  if (current.phase === "waiting" && now - current.updatedAt > 30 * 60_000) {
    await db
      .update(schema.matches)
      .set({ phase: "cancelled", updatedAt: now })
      .where(eq(schema.matches.id, current.id));
    return { ...current, phase: "cancelled", updatedAt: now };
  }

  // AI芸人戦：プレイヤーが提出した時点でAI側も同タイミングで回答終了にする。
  // プレイヤーの回答が入っているのにAI側だけ未提出のまま残っていたら
  // （旧データ・提出直後の読み取りなど）、締切を待たずその場でAI回答を
  // 確定させて発表（投票）へ進める。プレイヤーをAI待ちにしないための要。
  if (
    current.phase === "answering" &&
    current.mode === "cpu" &&
    current.answerA !== null &&
    current.answerB === null
  ) {
    const answerB = current.cpuAnswer ?? cpuFallback();
    const filled: MatchRow = {
      ...current,
      answerB,
      audioKeyB: current.cpuAnswer ? current.cpuAudioKey : current.audioKeyB,
      audioDurBMs: current.cpuAnswer ? current.cpuAudioDurMs : current.audioDurBMs,
    };
    const deadlineMs = now + voteDuration(filled);
    await db
      .update(schema.matches)
      .set({
        answerB: filled.answerB,
        audioKeyB: filled.audioKeyB,
        audioDurBMs: filled.audioDurBMs,
        phase: "voting",
        deadlineMs,
        updatedAt: now,
      })
      .where(and(eq(schema.matches.id, current.id), eq(schema.matches.phase, "answering")));
    current = { ...filled, phase: "voting", deadlineMs, updatedAt: now };
  }

  // 時間切れ進行は「締切＋提出猶予」を過ぎ、かつ録音・文字起こし・提出待ちの
  // 申告（hold）が両側とも切れてから。間に合って録音した回答を、文字起こしや
  // プレビューの間に時間切れ扱いにしないための要。
  const answeringEndsAt = Math.max(
    current.deadlineMs + SUBMIT_GRACE_MS,
    current.answerA === null ? current.holdAUntil : 0,
    current.answerB === null ? current.holdBUntil : 0,
  );
  if (current.phase === "answering" && now >= answeringEndsAt) {
    // AI芸人は事前生成済みの回答を必ず出す（未生成でも代替文で時間切れにしない）
    const answerA =
      current.answerA ??
      (current.mode === "aivsai"
        ? (current.cpuAnswerA ?? cpuFallback())
        : TIMEOUT_ANSWER);
    const answerB =
      current.answerB ??
      (current.mode === "cpu" || current.mode === "aivsai"
        ? (current.cpuAnswer ?? cpuFallback())
        : TIMEOUT_ANSWER);
    // AI芸人の事前生成回答には合成音声が付いている。発表で声が出るよう引き継ぐ
    const cpuVoice = {
      audioKeyA:
        current.mode === "aivsai" && current.answerA === null && current.cpuAnswerA
          ? current.cpuAudioKeyA
          : current.audioKeyA,
      audioDurAMs:
        current.mode === "aivsai" && current.answerA === null && current.cpuAnswerA
          ? current.cpuAudioDurAMs
          : current.audioDurAMs,
      audioKeyB:
        (current.mode === "cpu" || current.mode === "aivsai") &&
        current.answerB === null &&
        current.cpuAnswer
          ? current.cpuAudioKey
          : current.audioKeyB,
      audioDurBMs:
        (current.mode === "cpu" || current.mode === "aivsai") &&
        current.answerB === null &&
        current.cpuAnswer
          ? current.cpuAudioDurMs
          : current.audioDurBMs,
    };
    const withAnswers = { ...current, answerA, answerB, ...cpuVoice };
    const deadlineMs = now + voteDuration(withAnswers);
    await db
      .update(schema.matches)
      .set({ answerA, answerB, ...cpuVoice, phase: "voting", deadlineMs, updatedAt: now })
      .where(and(eq(schema.matches.id, current.id), eq(schema.matches.phase, "answering")));
    current = { ...withAnswers, phase: "voting", deadlineMs, updatedAt: now };
  }

  // 判定処理が途中で止まってしまった場合は投票フェーズへ戻して再試行できる
  // ようにする（審査中画面で固まって離脱するしかなくなるのを防ぐ）
  if (current.phase === "judging" && now - current.updatedAt > 60_000) {
    const deadlineMs = now + 12_000;
    await db
      .update(schema.matches)
      .set({ phase: "voting", deadlineMs, updatedAt: now })
      .where(and(eq(schema.matches.id, current.id), eq(schema.matches.phase, "judging")));
    current = { ...current, phase: "voting", deadlineMs, updatedAt: now };
  }

  // AI同士戦：両AIの回答が揃っていても、お題読み上げの間は回答フェーズに
  // 留まる（読み上げ途中でパッと発表画面へ切り替わらないように）
  if (
    current.phase === "answering" &&
    current.mode === "aivsai" &&
    current.cpuAnswer &&
    current.cpuAnswerA &&
    now >= current.deadlineMs - 10_000
  ) {
    const ready: MatchRow = {
      ...current,
      answerA: current.cpuAnswerA,
      answerB: current.cpuAnswer,
      audioKeyA: current.cpuAudioKeyA,
      audioKeyB: current.cpuAudioKey,
      audioDurAMs: current.cpuAudioDurAMs,
      audioDurBMs: current.cpuAudioDurMs,
    };
    const deadlineMs = now + voteDuration(ready);
    await db
      .update(schema.matches)
      .set({
        answerA: ready.answerA,
        answerB: ready.answerB,
        audioKeyA: ready.audioKeyA,
        audioKeyB: ready.audioKeyB,
        audioDurAMs: ready.audioDurAMs,
        audioDurBMs: ready.audioDurBMs,
        phase: "voting",
        deadlineMs,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.matches.id, current.id),
          eq(schema.matches.round, current.round),
          eq(schema.matches.phase, "answering"),
        ),
      );
    current = { ...ready, phase: "voting", deadlineMs, updatedAt: now };
  }

  // 投票締切を過ぎていたら、誰かが画面を開いたタイミングで自動的に
  // ラウンドを確定する（lazy-finalize）。全員が画面を閉じても試合が
  // voting のまま滞留しないようにするための要で、確定処理そのものは
  // finalizeRound アクションと共通の finalizeVotingRound が担う。
  // 滞留試合を一括削除したり強制 finished にはせず、通常の判定
  // （審査員＋AI審査員補充＋観客ポイント）をそのまま実行する。
  if (current.phase === "voting" && now >= current.deadlineMs) {
    current = await finalizeVotingRound(ctx, current);
  }

  if (current.phase === "round_result" && now >= current.deadlineMs) {
    current = await startNextRound(ctx, current);
  }

  return current;
}

async function startNextRound(ctx: Ctx, match: MatchRow): Promise<MatchRow> {
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  const { prompt, promptImage, usedJson } = pickPrompt(match.usedPrompts);
  const next: MatchRow = {
    ...match,
    phase: "answering",
    round: match.round + 1,
    prompt,
    promptImage,
    answerA: null,
    answerB: null,
    audioKeyA: null,
    audioKeyB: null,
    audioDurAMs: 0,
    audioDurBMs: 0,
    deadlineMs: now + PROMPT_READ_MS + (match.mode === "aivsai" ? 15_000 : ANSWER_MS),
    holdAUntil: 0,
    holdBUntil: 0,
    cpuAnswer: null,
    cpuAudioKey: null,
    cpuAudioDurMs: 0,
    cpuAnswerA: null,
    cpuAudioKeyA: null,
    cpuAudioDurAMs: 0,
    cpuGeneratingAt: 0,
    usedPrompts: usedJson,
    updatedAt: now,
  };
  await db
    .update(schema.matches)
    .set({
      phase: next.phase,
      round: next.round,
      prompt: next.prompt,
      promptImage: next.promptImage,
      answerA: null,
      answerB: null,
      audioKeyA: null,
      audioKeyB: null,
      audioDurAMs: 0,
      audioDurBMs: 0,
      deadlineMs: next.deadlineMs,
      holdAUntil: 0,
      holdBUntil: 0,
      cpuAnswer: null,
      cpuAudioKey: null,
      cpuAudioDurMs: 0,
      cpuAnswerA: null,
      cpuAudioKeyA: null,
      cpuAudioDurAMs: 0,
      cpuGeneratingAt: 0,
      usedPrompts: next.usedPrompts,
      updatedAt: now,
    })
    .where(and(eq(schema.matches.id, match.id), eq(schema.matches.phase, "round_result")));
  return next;
}

async function beginAnswering(ctx: Ctx, match: MatchRow): Promise<MatchRow> {
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  const { prompt, promptImage, usedJson } = pickPrompt("[]");
  const next: MatchRow = {
    ...match,
    phase: "answering",
    round: 1,
    prompt,
    promptImage,
    answerA: null,
    answerB: null,
    audioKeyA: null,
    audioKeyB: null,
    audioDurAMs: 0,
    audioDurBMs: 0,
    deadlineMs: now + PROMPT_READ_MS + (match.mode === "aivsai" ? 15_000 : ANSWER_MS),
    holdAUntil: 0,
    holdBUntil: 0,
    cpuAnswer: null,
    cpuAudioKey: null,
    cpuAudioDurMs: 0,
    cpuAnswerA: null,
    cpuAudioKeyA: null,
    cpuAudioDurAMs: 0,
    cpuGeneratingAt: 0,
    usedPrompts: usedJson,
    updatedAt: now,
  };
  await db
    .update(schema.matches)
    .set({
      phase: "answering",
      round: 1,
      prompt,
      promptImage,
      answerA: null,
      answerB: null,
      audioKeyA: null,
      audioKeyB: null,
      audioDurAMs: 0,
      audioDurBMs: 0,
      deadlineMs: next.deadlineMs,
      holdAUntil: 0,
      holdBUntil: 0,
      cpuAnswer: null,
      cpuAudioKey: null,
      cpuAudioDurMs: 0,
      cpuAnswerA: null,
      cpuAudioKeyA: null,
      cpuAudioDurAMs: 0,
      cpuGeneratingAt: 0,
      usedPrompts: usedJson,
      updatedAt: now,
    })
    .where(eq(schema.matches.id, match.id));
  return next;
}

async function voteCounts(
  ctx: Ctx,
  matchId: number,
  round: number,
): Promise<{ a: number; b: number; judgeA: number; judgeB: number }> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({ kind: schema.votes.kind, choice: schema.votes.choice })
    .from(schema.votes)
    .where(and(eq(schema.votes.matchId, matchId), eq(schema.votes.round, round)));
  const audience = rows.filter((v) => v.kind === "audience");
  const judge = rows.filter((v) => v.kind === "judge");
  return {
    a: audience.filter((v) => v.choice === "a").length,
    b: audience.filter((v) => v.choice === "b").length,
    judgeA: judge.filter((v) => v.choice === "a").length,
    judgeB: judge.filter((v) => v.choice === "b").length,
  };
}

async function applyStats(ctx: Ctx, match: MatchRow): Promise<void> {
  if (match.statsApplied === 1) return;
  const db = ctx.db<typeof schema>();
  const roundRows = await db
    .select()
    .from(schema.rounds)
    .where(eq(schema.rounds.matchId, match.id));
  const votesForA = roundRows.reduce((sum, r) => sum + r.votesA + r.judgeVotesA, 0);
  const votesForB = roundRows.reduce((sum, r) => sum + r.votesB + r.judgeVotesB, 0);

  const sides: Array<{
    playerId: string | null;
    name: string | null;
    score: number;
    votes: number;
  }> = [
    { playerId: match.playerA, name: match.nameA, score: match.scoreA, votes: votesForA },
    { playerId: match.playerB, name: match.nameB, score: match.scoreB, votes: votesForB },
  ];

  for (const side of sides) {
    if (!side.playerId || side.playerId === CPU_ID || side.playerId === CPU2_ID) continue;
    const player = await upsertPlayer(ctx, side.playerId, side.name ?? "");
    const isWin = match.winnerId === side.playerId;
    const isDraw = match.winnerId === null;
    const streak = isWin ? player.streak + 1 : isDraw ? player.streak : 0;
    await db
      .update(schema.players)
      .set({
        totalPoints: player.totalPoints + side.score,
        wins: player.wins + (isWin ? 1 : 0),
        losses: player.losses + (!isWin && !isDraw ? 1 : 0),
        draws: player.draws + (isDraw ? 1 : 0),
        streak,
        bestStreak: Math.max(player.bestStreak, streak),
        matchesPlayed: player.matchesPlayed + 1,
        votesReceived: player.votesReceived + side.votes,
        lastSeenAt: Date.now(),
      })
      .where(eq(schema.players.id, side.playerId));
  }

  await db
    .update(schema.matches)
    .set({ statsApplied: 1, updatedAt: Date.now() })
    .where(eq(schema.matches.id, match.id));
}

async function finishMatch(
  ctx: Ctx,
  match: MatchRow,
  winnerId: string | null,
): Promise<MatchRow> {
  const db = ctx.db<typeof schema>();
  const finished: MatchRow = {
    ...match,
    phase: "finished",
    winnerId,
    deadlineMs: 0,
    updatedAt: Date.now(),
  };
  await db
    .update(schema.matches)
    .set({ phase: "finished", winnerId, deadlineMs: 0, updatedAt: finished.updatedAt })
    .where(eq(schema.matches.id, match.id));
  await applyStats(ctx, finished);
  return finished;
}

/**
 * 投票フェーズを締め切ってラウンド結果を確定する共通処理。
 * finalizeRound アクション（手動締切）と advanceMatch の lazy-finalize
 * （締切超過を検知した読み取り時の自動確定）の両方から使う。
 * voting 以外・同時実行で先を越された場合は、現在の行をそのまま返す。
 * 文字起こしが無い人間の回答は「文字起こしなし」のまま判定に回さず、
 * 時間切れとして扱う（提出側では文字起こし必須化済みのため通常起きない）。
 */
/**
 * ローカル判定（推論層 lib/inference.mjs の localJudgeDecisions と同等）。
 * 文章特徴スコア（具体性・意外性・リズムの3軸）＋乱数で必ずどちらかを選ぶ。
 * 審査の不足分を埋める最終受け皿であり、これがあるため AI審査員の補充が
 * どの経路で失敗しても「0票でラウンドが確定する」ことは構造的に起きない。
 */
const LOCAL_JUDGE_AXES: {
  score: (t: string) => number;
  comments: string[];
}[] = [
  {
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

function localJudgeDecision(
  first: string,
  second: string,
  index: number,
): { winner: "first" | "second"; comment: string } {
  const axis = LOCAL_JUDGE_AXES[index % LOCAL_JUDGE_AXES.length];
  const sa = axis.score(first) + Math.random() * 1.5;
  const sb = axis.score(second) + Math.random() * 1.5;
  const winner =
    sa === sb ? (Math.random() < 0.5 ? "first" : "second") : sa > sb ? "first" : "second";
  return {
    winner,
    comment: axis.comments[Math.floor(Math.random() * axis.comments.length)],
  };
}

async function finalizeVotingRound(ctx: Ctx, match: MatchRow): Promise<MatchRow> {
  if (match.phase !== "voting") return match;
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  // 同時実行を1つに絞る
  const claimed = await db
    .update(schema.matches)
    .set({ phase: "judging", updatedAt: now })
    .where(and(eq(schema.matches.id, match.id), eq(schema.matches.phase, "voting")))
    .returning();
  if (claimed.length === 0) {
    return (await loadMatch(ctx, match.id)) ?? match;
  }

  const counts = await voteCounts(ctx, match.id, match.round);
  // v3.2: 代替回答の定型文も、試合内の既出回答を避けて選ぶ
  const prevAnswers = await previousAnswers(ctx, match);
  const answerA =
    match.mode === "aivsai" &&
    (!match.answerA?.trim() || match.answerA === TIMEOUT_ANSWER)
      ? (match.cpuAnswerA ?? cpuFallback("boketaro", prevAnswers))
      : match.answerA?.trim() || TIMEOUT_ANSWER;
  const answerB =
    (match.mode === "cpu" || match.mode === "aivsai") &&
    (!match.answerB?.trim() || match.answerB === TIMEOUT_ANSWER)
      ? (match.cpuAnswer ?? cpuFallback("boketaro", prevAnswers))
      : match.answerB?.trim() || TIMEOUT_ANSWER;

  // 審査員判定: 1人の判定がそのまま1ポイント。
  // 審査員は基本5人。判定した審査員が3人に満たない場合は
  // AI審査員が加わり、合計3人の判定で自動進行する。
  let judgeA = counts.judgeA;
  let judgeB = counts.judgeB;
  const humanJudgeVotes = judgeA + judgeB;
  let aiJudgeNote = "";

  if (humanJudgeVotes < MIN_JUDGES) {
    const needed = MIN_JUDGES - humanJudgeVotes;
    const flip = Math.random() < 0.5;
    const first = flip ? answerB : answerA;
    const second = flip ? answerA : answerB;
    const judgeSchema = z.object({
      judges: z
        .array(
          z.object({
            winner: z.enum(["first", "second"]),
            comment: z.string().max(60),
          }),
        )
        .min(1)
        .max(3),
    });
    const judgePrompt = `あなたは大喜利大会の審査員${needed}人分を演じます。${promptContext(match)}。2つの回答を比べ、各審査員が面白い方を選んでください。審査員ごとに好みの軸を持たせてください：1人目は具体的な場面がある方、2人目は意外な発想の方、3人目は声に出してリズムが良い方を好みます（人数が少ない場合は先の軸から使ってください）。
回答1: ${first}
回答2: ${second}
${needed}人分の判定と、それぞれ30文字以内の短い講評を返してください。`;
    let decisions: { winner: "first" | "second"; comment: string }[] = [];
    try {
      // v3.2: タイムアウトを 10秒 → 20秒に引き上げ。
      // 推論層は審査用途では失敗時にローカル判定へ自動で落ちるため、
      // ここに例外が届くのは想定外のケースだけだが、その場合も下の
      // 補充で必ず票を埋める。
      const judged = await ctx.inference.complete(judgePrompt, {
        schema: judgeSchema,
        timeout_secs: 20,
      });
      decisions = judged.judges.slice(0, needed);
    } catch (e) {
      const kind =
        e && typeof e === "object" && "kind" in e ? String(e.kind) : "unknown";
      console.error(`[actions] ai judge failed kind=${kind}; filling locally`);
      decisions = [];
    }
    if (decisions.length < needed) {
      // v3.2 保証: 不足分はローカル判定で必ず埋める（0票ラウンドの根絶）。
      // まず推論層のローカル判定を使い、それも使えない場合はこの層の
      // 同等実装で埋める。二重の受け皿により、審査は必ず {judges} が揃う。
      const missing = needed - decisions.length;
      try {
        if (typeof ctx.inference.completeLocal === "function") {
          const local = await ctx.inference.completeLocal(judgePrompt, {
            schema: judgeSchema,
          });
          decisions = decisions.concat(local.judges.slice(0, missing));
        }
      } catch {
        // 下のインライン補充で埋める
      }
      while (decisions.length < needed) {
        decisions.push(localJudgeDecision(first, second, decisions.length));
      }
    }
    for (const d of decisions) {
      const winnerIsA = flip ? d.winner === "second" : d.winner === "first";
      if (winnerIsA) judgeA += 1;
      else judgeB += 1;
    }
    const firstComment = decisions[0]?.comment.trim();
    aiJudgeNote = firstComment
      ? `AI審査員${decisions.length}人が参加「${firstComment}」`
      : `AI審査員${decisions.length}人が参加`;
  }

  // v3.2 防御: それでも審査員票が0なら、ランダムで1票入れて必ず前に進める
  // （上の補充が全て機能すれば到達しない、デッドロック回避の最終保険）
  if (judgeA + judgeB === 0) {
    if (Math.random() < 0.5) judgeA = 1;
    else judgeB = 1;
    if (!aiJudgeNote) aiJudgeNote = "AI審査員が参加";
    console.error("[actions] judge votes were zero; forced one local vote");
  }

  // 観客投票で勝った方に観客ポイント+1
  const audienceBonusA = counts.a > counts.b ? 1 : 0;
  const audienceBonusB = counts.b > counts.a ? 1 : 0;
  let pointsA = judgeA + audienceBonusA;
  let pointsB = judgeB + audienceBonusB;

  const judgeTotal = judgeA + judgeB;
  const parts: string[] = [];
  if (judgeTotal > 0) parts.push(`審査員判定 ${judgeA} 対 ${judgeB}`);
  if (counts.a + counts.b > 0) {
    parts.push(
      counts.a === counts.b
        ? `観客投票 ${counts.a} 対 ${counts.b} は同点`
        : `観客投票 ${counts.a} 対 ${counts.b} で観客ポイント+1`,
    );
  }
  if (aiJudgeNote) parts.push(aiJudgeNote);
  const judgeComment =
    parts.length > 0 ? parts.join("。") : "判定がつかず、このラウンドはポイントなし";

  const scoreA = match.scoreA + pointsA;
  const scoreB = match.scoreB + pointsB;

  // 判定処理が途中で止まって再実行されても、ラウンド記録を二重に作らない
  const existingRounds = await db
    .select()
    .from(schema.rounds)
    .where(
      and(eq(schema.rounds.matchId, match.id), eq(schema.rounds.round, match.round)),
    )
    .limit(1);
  const existingRound = existingRounds[0];
  if (existingRound) {
    // 前回の判定結果をそのまま使う（ポイントの二重加算を防ぐ）
    judgeA = existingRound.judgeVotesA;
    judgeB = existingRound.judgeVotesB;
    pointsA = existingRound.pointsA;
    pointsB = existingRound.pointsB;
  } else {
    await db.insert(schema.rounds).values({
      matchId: match.id,
      round: match.round,
      prompt: match.prompt,
      promptImage: match.promptImage,
      answerA,
      answerB,
      audioKeyA: match.audioKeyA,
      audioKeyB: match.audioKeyB,
      votesA: counts.a,
      votesB: counts.b,
      judgeVotesA: judgeA,
      judgeVotesB: judgeB,
      pointsA,
      pointsB,
      judgeComment,
      createdAt: Date.now(),
    });
  }

  const updated: MatchRow = {
    ...match,
    answerA,
    answerB,
    scoreA,
    scoreB,
    lastVotesA: counts.a,
    lastVotesB: counts.b,
    lastJudgeA: judgeA,
    lastJudgeB: judgeB,
    lastPointsA: pointsA,
    lastPointsB: pointsB,
    lastJudgeComment: judgeComment,
    updatedAt: Date.now(),
  };

  const reachedTarget = scoreA >= TARGET_SCORE || scoreB >= TARGET_SCORE;
  const lastRound = match.round >= MAX_ROUNDS;
  const tied = scoreA === scoreB;
  // v3.2: 終了条件を統一する。同点のまま MAX_ROUNDS（7）に達したら
  // 引き分けで終了する（旧仕様の「同点時は9ラウンドまで延長する
  // ハードキャップ」を7へ統合）。審査が必ず票を入れる保証（上の補充）と
  // 合わせ、0票ラウンドが続いて試合が終わらない事態は構造的に起きない。
  if ((reachedTarget && !tied) || lastRound) {
    await db
      .update(schema.matches)
      .set({
        answerA,
        answerB,
        scoreA,
        scoreB,
        lastVotesA: counts.a,
        lastVotesB: counts.b,
        lastJudgeA: judgeA,
        lastJudgeB: judgeB,
        lastPointsA: pointsA,
        lastPointsB: pointsB,
        lastJudgeComment: judgeComment,
        updatedAt: Date.now(),
      })
      .where(eq(schema.matches.id, match.id));
    const winnerId =
      scoreA === scoreB ? null : scoreA > scoreB ? match.playerA : match.playerB;
    return finishMatch(ctx, updated, winnerId);
  }
  const resultDeadlineMs = Date.now() + RESULT_MS;
  await db
    .update(schema.matches)
    .set({
      phase: "round_result",
      answerA,
      answerB,
      scoreA,
      scoreB,
      lastVotesA: counts.a,
      lastVotesB: counts.b,
      lastJudgeA: judgeA,
      lastJudgeB: judgeB,
      lastPointsA: pointsA,
      lastPointsB: pointsB,
      lastJudgeComment: judgeComment,
      deadlineMs: resultDeadlineMs,
      updatedAt: Date.now(),
    })
    .where(eq(schema.matches.id, match.id));
  return {
    ...updated,
    phase: "round_result",
    deadlineMs: resultDeadlineMs,
    updatedAt: Date.now(),
  };
}

async function activeMatchFor(ctx: Ctx, playerId: string): Promise<MatchRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.matches)
    .where(
      and(
        inArray(schema.matches.phase, ["waiting", "answering", "voting", "judging", "round_result"]),
        gt(schema.matches.updatedAt, Date.now() - 30 * 60_000),
        or(
          eq(schema.matches.playerA, playerId),
          eq(schema.matches.playerB, playerId),
          eq(schema.matches.hostId, playerId),
        ),
      ),
    )
    .orderBy(desc(schema.matches.id))
    .limit(10);
  return (
    rows.find(
      (m) => m.playerA === playerId || m.playerB === playerId || m.hostId === playerId,
    ) ?? null
  );
}

const QUEUE_FRESH_MS = 90_000;

function freshQueueWhere(now: number) {
  const cutoff = now - QUEUE_FRESH_MS;
  return or(
    gt(schema.queueEntries.lastSeenAt, cutoff),
    gt(schema.queueEntries.joinedAt, cutoff),
  );
}

/** 待機列全体ではなく、直近に生きている候補だけを古い順に少し読む。 */
async function freshQueueCandidates(ctx: Ctx, excludePlayerId: string, now: number) {
  const db = ctx.db<typeof schema>();
  return db
    .select()
    .from(schema.queueEntries)
    .where(and(freshQueueWhere(now), ne(schema.queueEntries.playerId, excludePlayerId)))
    .orderBy(asc(schema.queueEntries.joinedAt))
    .limit(50);
}

async function freshQueueCount(ctx: Ctx, now: number): Promise<number> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({ count: sql<number>`count(*)` })
    .from(schema.queueEntries)
    .where(freshQueueWhere(now));
  return Number(rows[0]?.count ?? 0);
}

function makeCode(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)] ?? "A";
  }
  return code;
}

const matchViewSchema = z.object({
  id: z.number(),
  code: z.string().nullable(),
  mode: z.enum(["random", "private", "cpu", "aivsai"]),
  phase: z.enum([
    "waiting",
    "answering",
    "voting",
    "judging",
    "round_result",
    "finished",
    "cancelled",
  ]),
  round: z.number(),
  scoreA: z.number(),
  scoreB: z.number(),
  prompt: z.string(),
  promptImage: z.string().nullable(),
  nameA: z.string().nullable(),
  nameB: z.string().nullable(),
  regionA: z.string().nullable(),
  regionB: z.string().nullable(),
  hasPlayerA: z.boolean(),
  hasPlayerB: z.boolean(),
  isA: z.boolean(),
  isB: z.boolean(),
  isHost: z.boolean(),
  avatarSeedA: z.string(),
  avatarSeedB: z.string(),
  opponentHandle: z.string().nullable(),
  opponentName: z.string().nullable(),
  opponentBlocked: z.boolean(),
  answerA: z.string().nullable(),
  answerB: z.string().nullable(),
  audioUrlA: z.string().nullable(),
  audioUrlB: z.string().nullable(),
  submittedA: z.boolean(),
  submittedB: z.boolean(),
  holdingA: z.boolean(),
  holdingB: z.boolean(),
  answerWindowMs: z.number(),
  deadlineMs: z.number(),
  voteWindowMs: z.number(),
  serverNow: z.number(),
  votesA: z.number(),
  votesB: z.number(),
  judgeVotesA: z.number(),
  judgeVotesB: z.number(),
  myVote: z.enum(["a", "b"]).nullable(),
  winnerSide: z.enum(["a", "b"]).nullable(),
  lastVotesA: z.number(),
  lastVotesB: z.number(),
  lastJudgeA: z.number(),
  lastJudgeB: z.number(),
  lastPointsA: z.number(),
  lastPointsB: z.number(),
  lastJudgeComment: z.string(),
  targetScore: z.number(),
  maxRounds: z.number(),
});

export const Actions = {
  getLobby: defineAction({
    description: "ロビー情報（自分の戦績・待機人数・進行中の公開対戦・ランキング）を返す。",
    request: z.object({
      playerId: playerIdField,
      name: nameField,
      region: regionField,
      playerSecret: z.string().min(16).max(128).optional(),
    }),
    response: z.object({
      me: statsSchema,
      queueCount: z.number(),
      inQueue: z.boolean(),
      queueJoinedAt: z.number().nullable(),
      queueAiTimeoutMs: z.number(),
      serverNow: z.number(),
      myMatchId: z.number().nullable(),
      live: z.array(
        z.object({
          id: z.number(),
          mode: z.enum(["random", "private", "cpu", "aivsai"]),
          phase: z.string(),
          round: z.number(),
          nameA: z.string().nullable(),
          nameB: z.string().nullable(),
          regionA: z.string().nullable(),
          regionB: z.string().nullable(),
          scoreA: z.number(),
          scoreB: z.number(),
          judgeCount: z.number(),
        }),
      ),
      ranking: z.array(statsSchema),
      regionRanking: z.array(
        z.object({
          region: z.string(),
          players: z.number(),
          wins: z.number(),
          losses: z.number(),
          matchesPlayed: z.number(),
          totalPoints: z.number(),
        }),
      ),
      todayBest: z
        .object({
          prompt: z.string(),
          promptImage: z.string().nullable(),
          answer: z.string(),
          name: z.string(),
          region: z.string(),
          points: z.number(),
          judgeVotes: z.number(),
          audienceVotes: z.number(),
          audioUrl: z.string().nullable(),
        })
        .nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      // 本人の鍵を初回に紐付ける（司会権限・通報などのなりすまし防止）
      if (args.playerSecret) {
        await verifyPlayerSecret(ctx, args.playerId, args.playerSecret);
      }
      const now = Date.now();

      // 待機キューの生存確認。本人の行と人数だけを読み、全待機者を読み込まない。
      const mineRows = await db
        .select()
        .from(schema.queueEntries)
        .where(eq(schema.queueEntries.playerId, args.playerId))
        .limit(1);
      const mine = mineRows[0];
      if (mine) {
        // 生存確認はlastSeenAtだけ更新し、待機開始時刻(joinedAt)は保つ
        // （30秒でAI戦へ自動接続する判定に使う）
        await db
          .update(schema.queueEntries)
          .set({ lastSeenAt: now, name: me.name, region: me.region })
          .where(eq(schema.queueEntries.playerId, args.playerId));
      }
      const queueCount = Math.max(mine ? 1 : 0, await freshQueueCount(ctx, now));

      const myMatch = await activeMatchFor(ctx, args.playerId);
      // 対戦中なのに待機列に残っていると、別人と二重にマッチしてしまう
      if (myMatch && myMatch.phase !== "waiting" && mine) {
        await db
          .delete(schema.queueEntries)
          .where(eq(schema.queueEntries.playerId, args.playerId));
      }

      const liveRows = await db
        .select({
          id: schema.matches.id,
          mode: schema.matches.mode,
          phase: schema.matches.phase,
          round: schema.matches.round,
          nameA: schema.matches.nameA,
          nameB: schema.matches.nameB,
          regionA: schema.matches.regionA,
          regionB: schema.matches.regionB,
          scoreA: schema.matches.scoreA,
          scoreB: schema.matches.scoreB,
        })
        .from(schema.matches)
        .where(
          and(
            ne(schema.matches.mode, "private"),
            inArray(schema.matches.phase, ["answering", "voting", "judging", "round_result"]),
            gt(schema.matches.updatedAt, now - 15 * 60_000),
          ),
        )
        .orderBy(desc(schema.matches.id))
        .limit(12);

      const rankingRows = await db
        .select({
          name: schema.players.name,
          region: schema.players.region,
          totalPoints: schema.players.totalPoints,
          wins: schema.players.wins,
          losses: schema.players.losses,
          draws: schema.players.draws,
          streak: schema.players.streak,
          bestStreak: schema.players.bestStreak,
          matchesPlayed: schema.players.matchesPlayed,
          votesReceived: schema.players.votesReceived,
        })
        .from(schema.players)
        .where(gt(schema.players.matchesPlayed, 0))
        .orderBy(desc(schema.players.wins), desc(schema.players.totalPoints))
        .limit(20);

      const judgeRows = liveRows.length
        ? await db
            .select({ matchId: schema.judges.matchId })
            .from(schema.judges)
            .where(inArray(schema.judges.matchId, liveRows.map((m) => m.id)))
        : [];

      // 地域対抗ランキング: 最大1000人を読み込まず、DB側で地域ごとに集計する。
      const regionRows = await db
        .select({
          region: schema.players.region,
          players: sql<number>`count(*)`,
          wins: sql<number>`coalesce(sum(${schema.players.wins}), 0)`,
          losses: sql<number>`coalesce(sum(${schema.players.losses}), 0)`,
          matchesPlayed: sql<number>`coalesce(sum(${schema.players.matchesPlayed}), 0)`,
          totalPoints: sql<number>`coalesce(sum(${schema.players.totalPoints}), 0)`,
        })
        .from(schema.players)
        .where(and(ne(schema.players.region, ""), gt(schema.players.matchesPlayed, 0)))
        .groupBy(schema.players.region)
        .orderBy(
          desc(sql`coalesce(sum(${schema.players.wins}), 0)`),
          desc(sql`coalesce(sum(${schema.players.totalPoints}), 0)`),
        )
        .limit(10);
      const regionRanking = regionRows.map((r) => ({
        region: r.region,
        players: Number(r.players),
        wins: Number(r.wins),
        losses: Number(r.losses),
        matchesPlayed: Number(r.matchesPlayed),
        totalPoints: Number(r.totalPoints),
      }));

      // 今日の最強回答: 日本時間の今日のラウンドから、獲得ポイント最大の回答
      const jst = new Date(now + 9 * 60 * 60 * 1000);
      const todayStartMs =
        Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate()) - 9 * 60 * 60 * 1000;
      const todayRounds = await db
        .select({
          matchId: schema.rounds.matchId,
          prompt: schema.rounds.prompt,
          promptImage: schema.rounds.promptImage,
          answerA: schema.rounds.answerA,
          answerB: schema.rounds.answerB,
          audioKeyA: schema.rounds.audioKeyA,
          audioKeyB: schema.rounds.audioKeyB,
          votesA: schema.rounds.votesA,
          votesB: schema.rounds.votesB,
          judgeVotesA: schema.rounds.judgeVotesA,
          judgeVotesB: schema.rounds.judgeVotesB,
          pointsA: schema.rounds.pointsA,
          pointsB: schema.rounds.pointsB,
        })
        .from(schema.rounds)
        .where(gte(schema.rounds.createdAt, todayStartMs))
        .orderBy(desc(schema.rounds.id))
        .limit(300);
      let todayBest: {
        prompt: string;
        promptImage: string | null;
        answer: string;
        name: string;
        region: string;
        points: number;
        judgeVotes: number;
        audienceVotes: number;
        audioUrl: string | null;
      } | null = null;
      if (todayRounds.length > 0) {
        const matchIds = [...new Set(todayRounds.map((r) => r.matchId))];
        const matchRows = await db
          .select({
            id: schema.matches.id,
            nameA: schema.matches.nameA,
            nameB: schema.matches.nameB,
            regionA: schema.matches.regionA,
            regionB: schema.matches.regionB,
            playerA: schema.matches.playerA,
            playerB: schema.matches.playerB,
          })
          .from(schema.matches)
          .where(inArray(schema.matches.id, matchIds));
        const matchById = new Map(matchRows.map((m) => [m.id, m]));
        let bestScore = -1;
        let bestAudioKey: string | null = null;
        for (const r of todayRounds) {
          const m = matchById.get(r.matchId);
          if (!m) continue;
          const sides = [
            { answer: r.answerA, points: r.pointsA, judge: r.judgeVotesA, audience: r.votesA, name: m.nameA, region: m.regionA, playerId: m.playerA, audioKey: r.audioKeyA },
            { answer: r.answerB, points: r.pointsB, judge: r.judgeVotesB, audience: r.votesB, name: m.nameB, region: m.regionB, playerId: m.playerB, audioKey: r.audioKeyB },
          ];
          for (const side of sides) {
            if (!side.name || !side.answer.trim() || side.answer.startsWith("（時間切れ") || side.answer.startsWith("（音声回答")) continue;
            const score = side.points * 100 + side.judge * 10 + side.audience;
            if (score > bestScore) {
              bestScore = score;
              bestAudioKey = side.audioKey;
              todayBest = {
                prompt: r.prompt,
                promptImage: r.promptImage,
                answer: side.answer,
                name: side.name,
                region: side.region ?? "",
                points: side.points,
                judgeVotes: side.judge,
                audienceVotes: side.audience,
                audioUrl: null,
              };
            }
          }
        }
        if (todayBest && bestAudioKey) {
          todayBest = { ...todayBest, audioUrl: await ctx.blobs.getUrl(bestAudioKey) };
        }
      }

      return {
        me: toStats(me),
        queueCount,
        inQueue: Boolean(mine),
        queueJoinedAt: mine ? mine.joinedAt : null,
        queueAiTimeoutMs: QUEUE_AI_TIMEOUT_MS,
        serverNow: now,
        myMatchId: myMatch?.id ?? null,
        live: liveRows.map((m) => ({
          id: m.id,
          mode: m.mode,
          phase: m.phase,
          round: m.round,
          nameA: m.nameA,
          nameB: m.nameB,
          regionA: m.regionA,
          regionB: m.regionB,
          scoreA: m.scoreA,
          scoreB: m.scoreB,
          judgeCount: judgeRows.filter((j) => j.matchId === m.id).length,
        })),
        ranking: rankingRows.map(toStats),
        regionRanking,
        todayBest,
      };
    },
  }),

  joinQueue: defineAction({
    description: "ランダムマッチの待機列に入り、相手がいれば対戦を開始する。",
    request: z.object({ playerId: playerIdField, name: nameField, region: regionField }),
    response: z.object({
      status: z.enum(["matched", "waiting"]),
      matchId: z.number().nullable(),
      queueCount: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const now = Date.now();

      const existing = await activeMatchFor(ctx, args.playerId);
      if (existing && existing.phase !== "waiting") {
        return { status: "matched" as const, matchId: existing.id, queueCount: 0 };
      }

      const queueRows = await freshQueueCandidates(ctx, args.playerId, now);
      const blocked = await blockedIdsFor(ctx, args.playerId);
      const opponent = queueRows.find((q) => !blocked.has(q.playerId));

      if (opponent) {
        await db
          .delete(schema.queueEntries)
          .where(inArray(schema.queueEntries.playerId, [args.playerId, opponent.playerId]));
        const inserted = await db
          .insert(schema.matches)
          .values({
            code: null,
            mode: "random",
            hostId: null,
            playerA: opponent.playerId,
            playerB: args.playerId,
            nameA: opponent.name,
            nameB: me.name,
            regionA: opponent.region,
            regionB: me.region,
            phase: "waiting",
            createdAt: now,
            updatedAt: now,
          })
          .returning();
        const match = inserted[0];
        if (!match) throw new Error("対戦の作成に失敗しました");
        await beginAnswering(ctx, match);
        ctx.invalidateQueries();
        return { status: "matched" as const, matchId: match.id, queueCount: 0 };
      }

      await db
        .delete(schema.queueEntries)
        .where(eq(schema.queueEntries.playerId, args.playerId));
      await db.insert(schema.queueEntries).values({
        playerId: args.playerId,
        name: me.name,
        region: me.region,
        joinedAt: now,
        lastSeenAt: now,
      });
      ctx.invalidateQueries();
      return {
        status: "waiting" as const,
        matchId: null,
        queueCount: Math.max(1, await freshQueueCount(ctx, now)),
      };
    },
  }),

  cancelQueue: defineAction({
    description: "ランダムマッチの待機をやめる。",
    request: z.object({ playerId: playerIdField }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.queueEntries)
        .where(eq(schema.queueEntries.playerId, args.playerId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  queueTimeoutToCpu: defineAction({
    description:
      "ランダムマッチで30秒待っても相手が見つからない場合に、AI芸人戦へ自動接続する。",
    request: z.object({ playerId: playerIdField, name: nameField, region: regionField }),
    response: z.object({
      status: z.enum(["cpu", "matched", "waiting"]),
      matchId: z.number().nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const now = Date.now();
      const existing = await activeMatchFor(ctx, args.playerId);
      if (existing && existing.phase !== "waiting") {
        return { status: "matched" as const, matchId: existing.id };
      }
      const mineRows = await db
        .select()
        .from(schema.queueEntries)
        .where(eq(schema.queueEntries.playerId, args.playerId))
        .limit(1);
      const mine = mineRows[0];
      if (!mine || now - mine.joinedAt < QUEUE_AI_TIMEOUT_MS) {
        return { status: "waiting" as const, matchId: null };
      }
      // 直前に相手が現れていたら、そちらを優先してマッチさせる
      const blocked = await blockedIdsFor(ctx, args.playerId);
      const queueRows = await freshQueueCandidates(ctx, args.playerId, now);
      const opponent = queueRows.find((q) => !blocked.has(q.playerId));
      await db
        .delete(schema.queueEntries)
        .where(
          inArray(
            schema.queueEntries.playerId,
            opponent ? [args.playerId, opponent.playerId] : [args.playerId],
          ),
        );
      const inserted = await db
        .insert(schema.matches)
        .values(
          opponent
            ? {
                code: null,
                mode: "random" as const,
                hostId: null,
                playerA: opponent.playerId,
                playerB: args.playerId,
                nameA: opponent.name,
                nameB: me.name,
                regionA: opponent.region,
                regionB: me.region,
                phase: "waiting" as const,
                createdAt: now,
                updatedAt: now,
              }
            : {
                code: null,
                mode: "cpu" as const,
                hostId: args.playerId,
                playerA: args.playerId,
                playerB: CPU_ID,
                nameA: me.name,
                nameB: CPU_NAME,
                regionA: me.region,
                regionB: CPU_REGION,
                phase: "waiting" as const,
                createdAt: now,
                updatedAt: now,
              },
        )
        .returning();
      const match = inserted[0];
      if (!match) throw new Error("対戦の作成に失敗しました");
      await beginAnswering(ctx, match);
      ctx.invalidateQueries();
      return {
        status: opponent ? ("matched" as const) : ("cpu" as const),
        matchId: match.id,
      };
    },
  }),

  createRoom: defineAction({
    description: "合言葉コード付きの部屋を作る（出場者として、または司会として）。",
    request: z.object({
      playerId: playerIdField,
      name: nameField,
      region: regionField,
      role: z.enum(["player", "host"]),
    }),
    response: z.object({ matchId: z.number(), code: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const now = Date.now();
      let code = makeCode();
      for (let i = 0; i < 5; i += 1) {
        const clash = await db
          .select()
          .from(schema.matches)
          .where(
            and(
              eq(schema.matches.code, code),
              inArray(schema.matches.phase, [
                "waiting",
                "answering",
                "voting",
                "judging",
                "round_result",
              ]),
            ),
          );
        if (clash.length === 0) break;
        code = makeCode();
      }
      await db
        .delete(schema.queueEntries)
        .where(eq(schema.queueEntries.playerId, args.playerId));
      const inserted = await db
        .insert(schema.matches)
        .values({
          code,
          mode: "private",
          hostId: args.playerId,
          playerA: args.role === "player" ? args.playerId : null,
          playerB: null,
          nameA: args.role === "player" ? me.name : null,
          nameB: null,
          regionA: args.role === "player" ? me.region : null,
          regionB: null,
          phase: "waiting",
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      const match = inserted[0];
      if (!match) throw new Error("部屋の作成に失敗しました");
      ctx.invalidateQueries();
      return { matchId: match.id, code };
    },
  }),

  joinRoom: defineAction({
    description: "合言葉コードで部屋に入る（出場枠が空いていれば出場、なければ観戦）。",
    request: z.object({
      playerId: playerIdField,
      name: nameField,
      region: regionField,
      code: z.string().trim().min(4, "コードを入力してください").max(8),
      role: z.enum(["player", "spectator"]),
    }),
    response: z.object({
      matchId: z.number().nullable(),
      assignedRole: z.enum(["player", "spectator", "host"]).nullable(),
      error: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const code = args.code.trim().toUpperCase();
      const rows = await db
        .select()
        .from(schema.matches)
        .where(
          and(
            eq(schema.matches.code, code),
            inArray(schema.matches.phase, [
              "waiting",
              "answering",
              "voting",
              "judging",
              "round_result",
            ]),
          ),
        )
        .orderBy(desc(schema.matches.id))
        .limit(1);
      const match = rows[0];
      if (!match) {
        return { matchId: null, assignedRole: null, error: "そのコードの部屋が見つかりません" };
      }
      if (match.hostId === args.playerId && match.playerA !== args.playerId) {
        return { matchId: match.id, assignedRole: "host" as const, error: null };
      }
      if (match.playerA === args.playerId || match.playerB === args.playerId) {
        return { matchId: match.id, assignedRole: "player" as const, error: null };
      }

      if (args.role === "player" && match.phase === "waiting") {
        if (!match.playerA) {
          await db
            .update(schema.matches)
            .set({ playerA: args.playerId, nameA: me.name, regionA: me.region, updatedAt: Date.now() })
            .where(eq(schema.matches.id, match.id));
          ctx.invalidateQueries();
          return { matchId: match.id, assignedRole: "player" as const, error: null };
        }
        if (!match.playerB) {
          const updated: MatchRow = {
            ...match,
            playerB: args.playerId,
            nameB: me.name,
            regionB: me.region,
            updatedAt: Date.now(),
          };
          await db
            .update(schema.matches)
            .set({
              playerB: args.playerId,
              nameB: me.name,
              regionB: me.region,
              updatedAt: updated.updatedAt,
            })
            .where(eq(schema.matches.id, match.id));
          // 司会が観戦側でない部屋は、2人そろったら自動開始
          if (match.hostId === match.playerA) {
            await beginAnswering(ctx, updated);
          }
          ctx.invalidateQueries();
          return { matchId: match.id, assignedRole: "player" as const, error: null };
        }
      }
      return { matchId: match.id, assignedRole: "spectator" as const, error: null };
    },
  }),

  startMatch: defineAction({
    description: "司会が部屋の対戦を開始する。",
    request: z.object({ matchId: z.number().int(), playerId: playerIdField }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const match = await loadMatch(ctx, args.matchId);
      if (!match) return { ok: false, error: "対戦が見つかりません" };
      if (match.hostId !== args.playerId) return { ok: false, error: "開始できるのは司会だけです" };
      if (match.phase !== "waiting") return { ok: false, error: "すでに開始しています" };
      if (!match.playerA || !match.playerB) {
        return { ok: false, error: "出場者が2人そろうまで待ってください" };
      }
      await beginAnswering(ctx, match);
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  startCpu: defineAction({
    description: "AI芸人ボケ太郎とのCPU対戦を開始する。",
    request: z.object({ playerId: playerIdField, name: nameField, region: regionField }),
    response: z.object({ matchId: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const now = Date.now();
      await db
        .delete(schema.queueEntries)
        .where(eq(schema.queueEntries.playerId, args.playerId));
      const inserted = await db
        .insert(schema.matches)
        .values({
          code: null,
          mode: "cpu",
          hostId: args.playerId,
          playerA: args.playerId,
          playerB: CPU_ID,
          nameA: me.name,
          nameB: CPU_NAME,
          regionA: me.region,
          regionB: CPU_REGION,
          phase: "waiting",
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      const match = inserted[0];
      if (!match) throw new Error("対戦の作成に失敗しました");
      await beginAnswering(ctx, match);
      ctx.invalidateQueries();
      return { matchId: match.id };
    },
  }),

  startAiVsAi: defineAction({
    description:
      "AI芸人同士（ボケ太郎 vs ツッコミ次郎）の対戦を開始し、開始した人は審査員席に座って観戦・判定できる。",
    request: z.object({ playerId: playerIdField, name: nameField, region: regionField }),
    response: z.object({ matchId: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const now = Date.now();
      await db
        .delete(schema.queueEntries)
        .where(eq(schema.queueEntries.playerId, args.playerId));
      const inserted = await db
        .insert(schema.matches)
        .values({
          code: null,
          mode: "aivsai",
          hostId: args.playerId,
          playerA: CPU_ID,
          playerB: CPU2_ID,
          nameA: CPU_NAME,
          nameB: CPU2_NAME,
          regionA: CPU_REGION,
          regionB: CPU_REGION,
          phase: "waiting",
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      const match = inserted[0];
      if (!match) throw new Error("対戦の作成に失敗しました");
      // 開始した人は審査員席1番に座る（判定に参加できる）
      await db.insert(schema.judges).values({
        matchId: match.id,
        judgeId: args.playerId,
        name: me.name,
        region: me.region,
        seat: 1,
        createdAt: now,
      });
      await beginAnswering(ctx, match);
      ctx.invalidateQueries();
      return { matchId: match.id };
    },
  }),

  getMatch: defineAction({
    description: "対戦の現在状態・投票数・コメント・ラウンド履歴を返す。",
    request: z.object({ matchId: z.number().int(), playerId: playerIdField }),
    response: z.object({
      match: matchViewSchema.nullable(),
      comments: z.array(
        z.object({
          id: z.number(),
          authorHandle: z.string(),
          authorName: z.string(),
          authorRegion: z.string(),
          text: z.string(),
          createdAt: z.number(),
          isMine: z.boolean(),
          muted: z.boolean(),
          blocked: z.boolean(),
        }),
      ),
      rounds: z.array(
        z.object({
          round: z.number(),
          prompt: z.string(),
          promptImage: z.string().nullable(),
          answerA: z.string(),
          answerB: z.string(),
          audioUrlA: z.string().nullable(),
          audioUrlB: z.string().nullable(),
          votesA: z.number(),
          votesB: z.number(),
          judgeVotesA: z.number(),
          judgeVotesB: z.number(),
          pointsA: z.number(),
          pointsB: z.number(),
          judgeComment: z.string(),
        }),
      ),
      judges: z.array(
        z.object({
          seat: z.number(),
          name: z.string(),
          region: z.string(),
          isMe: z.boolean(),
          hasVoted: z.boolean(),
          vote: z.enum(["a", "b"]).nullable(),
        }),
      ),
      judgeSeats: z.number(),
      minJudges: z.number(),
      statsA: statsSchema.nullable(),
      statsB: statsSchema.nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw)
        return {
          match: null,
          comments: [],
          rounds: [],
          judges: [],
          judgeSeats: JUDGE_SEATS,
          minJudges: MIN_JUDGES,
          statsA: null,
          statsB: null,
        };
      const match = await advanceMatch(ctx, raw);

      // 出場者・司会が見ている間は対戦を「生きている」扱いに保つ。
      // ページが読み直されてもロビーから対戦に戻れるようにするため。
      // 書き込みは1分に1回まで（ポーリングのたびには書かない）。
      if (
        (match.playerA === args.playerId ||
          match.playerB === args.playerId ||
          match.hostId === args.playerId) &&
        match.phase !== "finished" &&
        match.phase !== "cancelled" &&
        Date.now() - match.updatedAt > 60_000
      ) {
        await db
          .update(schema.matches)
          .set({ updatedAt: Date.now() })
          .where(
            and(
              eq(schema.matches.id, match.id),
              eq(schema.matches.updatedAt, match.updatedAt),
            ),
          );
      }

      const counts = await voteCounts(ctx, match.id, match.round);
      const myVoteRows = await db
        .select()
        .from(schema.votes)
        .where(
          and(
            eq(schema.votes.matchId, match.id),
            eq(schema.votes.round, match.round),
            eq(schema.votes.voterId, args.playerId),
          ),
        );

      const commentRows = await db
        .select()
        .from(schema.comments)
        .where(eq(schema.comments.matchId, match.id))
        .orderBy(desc(schema.comments.id))
        .limit(60);

      const roundRows = await db
        .select()
        .from(schema.rounds)
        .where(eq(schema.rounds.matchId, match.id))
        .orderBy(asc(schema.rounds.round));

      const judgeSeatRows = await db
        .select()
        .from(schema.judges)
        .where(eq(schema.judges.matchId, match.id))
        .orderBy(asc(schema.judges.seat));
      const judgeVoteRows = await db
        .select()
        .from(schema.votes)
        .where(
          and(
            eq(schema.votes.matchId, match.id),
            eq(schema.votes.round, match.round),
            eq(schema.votes.kind, "judge"),
          ),
        );

      const blockedForViewer = await blockedIdsFor(ctx, args.playerId);
      const muteRows = await db
        .select()
        .from(schema.matchMutes)
        .where(eq(schema.matchMutes.matchId, match.id));

      const loadStats = async (playerId: string | null) => {
        if (!playerId || playerId === CPU_ID || playerId === CPU2_ID) return null;
        const rows = await db
          .select()
          .from(schema.players)
          .where(eq(schema.players.id, playerId));
        const p = rows[0];
        return p ? toStats(p) : null;
      };

      const reveal = match.phase !== "answering" && match.phase !== "waiting";
      const isA = match.playerA === args.playerId;
      const isB = match.playerB === args.playerId;
      const opponentId = isA ? match.playerB : isB ? match.playerA : null;
      const blobUrl = async (key: string | null): Promise<string | null> =>
        key ? await ctx.blobs.getUrl(key) : null;
      const audioUrlA = reveal || isA ? await blobUrl(match.audioKeyA) : null;
      const audioUrlB = reveal || isB ? await blobUrl(match.audioKeyB) : null;

      return {
        match: {
          id: match.id,
          code: match.code,
          mode: match.mode,
          phase: match.phase,
          round: match.round,
          scoreA: match.scoreA,
          scoreB: match.scoreB,
          prompt: match.prompt,
          promptImage: match.promptImage,
          nameA: match.nameA,
          nameB: match.nameB,
          regionA: match.regionA,
          regionB: match.regionB,
          hasPlayerA: match.playerA !== null,
          hasPlayerB: match.playerB !== null,
          isA,
          isB,
          isHost: match.hostId === args.playerId,
          avatarSeedA: match.playerA
            ? await handleFor(ctx, match.id, match.playerA)
            : "empty-a",
          avatarSeedB: match.playerB
            ? await handleFor(ctx, match.id, match.playerB)
            : "empty-b",
          opponentHandle: opponentId
            ? await handleFor(ctx, match.id, opponentId)
            : null,
          opponentName: isA ? match.nameB : isB ? match.nameA : null,
          opponentBlocked: opponentId
            ? blockedForViewer.has(opponentId)
            : false,
          answerA: reveal || isA ? match.answerA : null,
          answerB: reveal || isB ? match.answerB : null,
          audioUrlA,
          audioUrlB,
          submittedA: match.answerA !== null && match.answerA !== TIMEOUT_ANSWER,
          submittedB: match.answerB !== null && match.answerB !== TIMEOUT_ANSWER,
          holdingA:
            match.phase === "answering" &&
            match.answerA === null &&
            match.holdAUntil > Date.now(),
          holdingB:
            match.phase === "answering" &&
            match.answerB === null &&
            match.holdBUntil > Date.now(),
          answerWindowMs: match.mode === "aivsai" ? 15_000 : ANSWER_MS,
          deadlineMs: match.deadlineMs,
          voteWindowMs: voteDuration(match),
          serverNow: Date.now(),
          votesA: counts.a,
          votesB: counts.b,
          judgeVotesA: counts.judgeA,
          judgeVotesB: counts.judgeB,
          myVote: myVoteRows[0]?.choice ?? null,
          winnerSide:
            match.winnerId === null
              ? null
              : match.winnerId === match.playerA
                ? ("a" as const)
                : ("b" as const),
          lastVotesA: match.lastVotesA,
          lastVotesB: match.lastVotesB,
          lastJudgeA: match.lastJudgeA,
          lastJudgeB: match.lastJudgeB,
          lastPointsA: match.lastPointsA,
          lastPointsB: match.lastPointsB,
          lastJudgeComment: match.lastJudgeComment,
          targetScore: TARGET_SCORE,
          maxRounds: MAX_ROUNDS,
        },
        comments: await Promise.all(
          commentRows
            .filter((c) => c.deleted === 0 && !blockedForViewer.has(c.authorId))
            .slice()
            .reverse()
            .map(async (c) => ({
              id: c.id,
              authorHandle: await handleFor(ctx, match.id, c.authorId),
              authorName: c.authorName,
              authorRegion: c.authorRegion,
              text: c.text,
              createdAt: c.createdAt,
              isMine: c.authorId === args.playerId,
              muted: muteRows.some((m) => m.playerId === c.authorId),
              blocked: blockedForViewer.has(c.authorId),
            })),
        ),
        rounds: await Promise.all(
          roundRows.map(async (r) => ({
            round: r.round,
            prompt: r.prompt,
            promptImage: r.promptImage,
            answerA: r.answerA,
            answerB: r.answerB,
            audioUrlA: await blobUrl(r.audioKeyA),
            audioUrlB: await blobUrl(r.audioKeyB),
            votesA: r.votesA,
            votesB: r.votesB,
            judgeVotesA: r.judgeVotesA,
            judgeVotesB: r.judgeVotesB,
            pointsA: r.pointsA,
            pointsB: r.pointsB,
            judgeComment: r.judgeComment,
          })),
        ),
        judges: judgeSeatRows.map((j) => ({
          seat: j.seat,
          name: j.name,
          region: j.region,
          isMe: j.judgeId === args.playerId,
          hasVoted: judgeVoteRows.some((v) => v.voterId === j.judgeId),
          vote:
            match.phase === "round_result" || match.phase === "finished"
              ? (judgeVoteRows.find((v) => v.voterId === j.judgeId)?.choice ?? null)
              : null,
        })),
        judgeSeats: JUDGE_SEATS,
        minJudges: MIN_JUDGES,
        statsA: await loadStats(match.playerA),
        statsB: await loadStats(match.playerB),
      };
    },
  }),


  claimAnswerHold: defineAction({
    description:
      "録音開始・録音停止（文字起こし開始）を申告し、文字起こしと提出前プレビューの間は時間切れ進行を止める。",
    request: z.object({
      matchId: z.number().int(),
      playerId: playerIdField,
      stage: z.enum(["recording", "transcribing"]),
    }),
    response: z.object({ ok: z.boolean(), holdUntilMs: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const match = await loadMatch(ctx, args.matchId);
      if (!match || match.phase !== "answering") return { ok: false, holdUntilMs: 0 };
      const isA = match.playerA === args.playerId;
      const isB = match.playerB === args.playerId;
      if (!isA && !isB) return { ok: false, holdUntilMs: 0 };
      if ((isA && match.answerA !== null) || (isB && match.answerB !== null)) {
        return { ok: false, holdUntilMs: 0 };
      }
      const now = Date.now();
      // 録音中は最大30秒＋文字起こし＋プレビュー、停止後は文字起こし＋プレビューぶん確保。
      // 締切から60秒を超えては延ばさない（相手を無限に待たせない）。
      const wanted =
        now + (args.stage === "recording" ? 45_000 : 40_000);
      const holdUntil = Math.min(match.deadlineMs + HOLD_MAX_AFTER_DEADLINE_MS, wanted);
      const current = isA ? match.holdAUntil : match.holdBUntil;
      if (holdUntil <= current) return { ok: true, holdUntilMs: current };
      await db
        .update(schema.matches)
        .set(isA ? { holdAUntil: holdUntil } : { holdBUntil: holdUntil })
        .where(and(eq(schema.matches.id, match.id), eq(schema.matches.phase, "answering")));
      return { ok: true, holdUntilMs: holdUntil };
    },
  }),

  prepareCpuAnswer: defineAction({
    description:
      "AI芸人の回答を回答フェーズ中に事前生成して伏せておく。締切前に生成を終え、AI側が時間切れにならないようにする。",
    request: z.object({ matchId: z.number().int(), playerId: playerIdField }),
    response: z.object({ ok: z.boolean() }),
    privileged: [privilegedContracts.synthesizeSpeech],
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const match = await loadMatch(ctx, args.matchId);
      if (
        !match ||
        (match.mode !== "cpu" && match.mode !== "aivsai") ||
        match.phase !== "answering"
      ) {
        return { ok: false };
      }
      // CPU戦は出場者本人、AI同士戦は観戦者（審査員）が生成を促す
      if (match.mode === "cpu" && match.playerA !== args.playerId) {
        return { ok: false };
      }
      if (match.mode === "cpu" && (match.cpuAnswer || match.answerB)) {
        return { ok: true };
      }
      if (match.mode === "aivsai" && match.cpuAnswer && match.cpuAnswerA) {
        return { ok: true };
      }
      const now = Date.now();
      // 生成中マーカーで同時実行を1つに絞る（12秒で失効して再試行できる）
      if (now - match.cpuGeneratingAt < 12_000) return { ok: true };
      const claimed = await db
        .update(schema.matches)
        .set({ cpuGeneratingAt: now })
        .where(
          and(
            eq(schema.matches.id, match.id),
            eq(schema.matches.round, match.round),
            eq(schema.matches.phase, "answering"),
            eq(schema.matches.cpuGeneratingAt, match.cpuGeneratingAt),
          ),
        )
        .returning();
      if (claimed.length === 0) return { ok: true };
      if (match.mode === "aivsai") {
        // 両AIの回答と声を並行に用意し、揃ったらそのまま発表（投票）へ進む。
        // お題読み上げの間は回答フェーズに留まるよう、最低限の間を置く。
        const [answerA, answerB] = await Promise.all([
          generateCpuAnswer(ctx, match, "boketaro"),
          generateCpuAnswer(ctx, match, "tsukkomi"),
        ]);
        const [voiceA, voiceB] = await Promise.all([
          synthesizeCpuVoice(ctx, match, answerA, "boketaro"),
          synthesizeCpuVoice(ctx, match, answerB, "tsukkomi"),
        ]);
        const ready: MatchRow = {
          ...match,
          answerA,
          answerB,
          audioKeyA: voiceA?.key ?? null,
          audioKeyB: voiceB?.key ?? null,
          audioDurAMs: voiceA?.durationMs ?? 0,
          audioDurBMs: voiceB?.durationMs ?? 0,
        };
        // お題読み上げの間は発表へ進まない。早すぎる場合は回答だけ伏せて
        // 保存し、advanceMatch が読み上げ終了後に発表へ進める。
        const tooEarly = Date.now() < match.deadlineMs - 10_000;
        await db
          .update(schema.matches)
          .set({
            cpuAnswerA: answerA,
            cpuAudioKeyA: voiceA?.key ?? null,
            cpuAudioDurAMs: voiceA?.durationMs ?? 0,
            cpuAnswer: answerB,
            cpuAudioKey: voiceB?.key ?? null,
            cpuAudioDurMs: voiceB?.durationMs ?? 0,
            ...(tooEarly
              ? {}
              : {
                  answerA,
                  answerB,
                  audioKeyA: ready.audioKeyA,
                  audioKeyB: ready.audioKeyB,
                  audioDurAMs: ready.audioDurAMs,
                  audioDurBMs: ready.audioDurBMs,
                  phase: "voting" as const,
                  deadlineMs: Date.now() + voteDuration(ready),
                }),
            updatedAt: Date.now(),
          })
          .where(
            and(
              eq(schema.matches.id, match.id),
              eq(schema.matches.round, match.round),
              eq(schema.matches.phase, "answering"),
            ),
          );
        ctx.invalidateQueries();
        return { ok: true };
      }
      const answer = await generateCpuAnswer(ctx, match);
      // 回答文と一緒に発表用の声も用意しておく（発表時に合成待ちにならない）
      const voice = await synthesizeCpuVoice(ctx, match, answer);
      await db
        .update(schema.matches)
        .set({
          cpuAnswer: answer,
          cpuAudioKey: voice?.key ?? null,
          cpuAudioDurMs: voice?.durationMs ?? 0,
        })
        .where(
          and(eq(schema.matches.id, match.id), eq(schema.matches.round, match.round)),
        );
      return { ok: true };
    },
  }),

  submitAnswer: defineAction({
    description:
      "声だけの回答を提出する。録音データと文字起こしが必須で、textが空なら提出前にサーバー側で文字起こしし、それでも空なら提出を止める。CPU対戦ではプレイヤーの提出と同タイミングでAI側の回答も確定し（事前生成が間に合えばそれ、無ければ予備回答）、生成待ちなしで投票フェーズへ進む。",
    request: z.object({
      matchId: z.number().int(),
      playerId: playerIdField,
      // 文字起こし（発表時に声と一緒に出す）。空の場合はサーバー側文字起こしで補い、それでも空なら提出できない
      text: z.string().trim().max(200, "文字起こしは200文字までです").default(""),
      audioBase64: z.string().max(2_800_000).optional(),
      audioMimeType: z
        .enum(["audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg", "audio/wav", "audio/x-m4a"])
        .optional(),
      audioDurationMs: z.number().int().min(0).max(30_000).optional(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    privileged: [
      privilegedContracts.transcribeAudio,
      privilegedContracts.synthesizeSpeech,
    ],
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw) return { ok: false, error: "対戦が見つかりません" };
      // ここでは advanceMatch で時間切れ進行させない。提出リクエストが届いた
      // 時点で回答を受け付け、判定・投票フェーズに入ってしまった場合でも、
      // 自分の枠が時間切れ表示のままなら本物の回答で差し替える（最終防衛線）。
      const match = raw;
      const isA = match.playerA === args.playerId;
      const isB = match.playerB === args.playerId;
      if (!isA && !isB) return { ok: false, error: "出場者だけが回答できます" };
      const myAnswer = isA ? match.answerA : match.answerB;
      const rescuable =
        match.phase === "voting" && (myAnswer === null || myAnswer === TIMEOUT_ANSWER);
      if (match.phase !== "answering" && !rescuable) {
        return {
          ok: false,
          error:
            match.phase === "judging" || match.phase === "round_result"
              ? "判定が始まってしまいました。次のお題でリベンジ！"
              : "いまは回答できません",
        };
      }
      if (myAnswer !== null && myAnswer !== TIMEOUT_ANSWER) {
        return { ok: false, error: "すでに提出済みです" };
      }

      if (!args.audioBase64 || !args.audioMimeType) {
        return { ok: false, error: "回答は声だけです。マイクで録音してから提出してください" };
      }

      const now = Date.now();
      // 文字起こしの表記ゆれ（余分な空白）だけ整える。内容は変えない
      const cleanTranscriptText = (value: string): string =>
        value
          .replace(/[ \t　]+/g, " ")
          .replace(
            /([\u3040-\u30ff\u3400-\u9fff々ー、。！？]) (?=[\u3040-\u30ff\u3400-\u9fff々ー、。！？])/g,
            "$1",
          )
          .trim()
          .slice(0, 200);
      let effectiveTranscript = cleanTranscriptText(args.text);
      // ブラウザ認識テキストが空なら、提出する前に必ずサーバー側で
      // 文字起こしする。それでも空なら「文字起こしなし」のまま審査へ
      // 進ませず、提出自体を止める。この時点では対戦データへ何も
      // 書いていないので、クライアント側の録音データはそのまま残り、
      // 録り直し・聞き直し・再提出ができる。
      if (!effectiveTranscript) {
        let transcribed = await transcribeOnServer(
          ctx,
          args.playerId,
          args.audioBase64,
          args.audioMimeType,
        );
        // プレビュー文字起こしと重なって混み合い・間隔制限になった場合は
        // 少し待って再試行する（取りこぼしで空のままにしない）
        for (
          let attempt = 0;
          attempt < 2 && !transcribed.ok;
          attempt += 1
        ) {
          await new Promise((resolve) => setTimeout(resolve, 2_500));
          transcribed = await transcribeOnServer(
            ctx,
            args.playerId,
            args.audioBase64,
            args.audioMimeType,
          );
        }
        if (transcribed.ok && transcribed.text.trim()) {
          effectiveTranscript = cleanTranscriptText(transcribed.text);
        }
        if (!effectiveTranscript) {
          return { ok: false, error: TRANSCRIPT_REQUIRED_ERROR };
        }
      }
      const cleanTranscript = effectiveTranscript;
      let answerA = isA ? cleanTranscript : match.answerA;
      let answerB = isB ? cleanTranscript : match.answerB;
      let audioKeyA = match.audioKeyA;
      let audioKeyB = match.audioKeyB;
      let audioDurAMs = match.audioDurAMs;
      let audioDurBMs = match.audioDurBMs;
      // 相手枠が時間切れ表示のままのAI芸人は、事前生成済み回答（声付き）で差し替える
      if (match.mode === "cpu" && isA && answerB === TIMEOUT_ANSWER) {
        answerB = match.cpuAnswer;
        if (match.cpuAnswer) {
          audioKeyB = match.cpuAudioKey;
          audioDurBMs = match.cpuAudioDurMs;
        }
      }
      // AI芸人戦は、プレイヤーが提出したタイミングでAI側も同タイミングで
      // 回答終了にする。事前生成が間に合っていればその回答（声付き）を
      // 使い、まだ生成中なら、生成と音声合成の完了を待たずに予備回答で
      // 即確定する。プレイヤーがAIを待たされる時間をなくすための要。
      if (match.mode === "cpu" && isA && answerB === null) {
        if (match.cpuAnswer) {
          answerB = match.cpuAnswer;
          audioKeyB = match.cpuAudioKey;
          audioDurBMs = match.cpuAudioDurMs;
        } else {
          answerB = cpuFallback();
        }
      }

      if (args.audioBase64 && args.audioMimeType) {
        const binary = atob(args.audioBase64);
        if (binary.length > 2_000_000) {
          return { ok: false, error: "音声データが大きすぎます。短く録り直してください" };
        }
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        const ext =
          args.audioMimeType === "audio/mp4" || args.audioMimeType === "audio/x-m4a"
            ? "m4a"
            : args.audioMimeType === "audio/ogg"
              ? "ogg"
              : args.audioMimeType === "audio/mpeg"
                ? "mp3"
                : args.audioMimeType === "audio/wav"
                  ? "wav"
                  : "webm";
        const key = `answers/${match.id}/round-${match.round}-${isA ? "a" : "b"}-${now}.${ext}`;
        await ctx.blobs.put(key, bytes, { contentType: args.audioMimeType });
        const durMs = Math.min(30_000, Math.max(0, args.audioDurationMs ?? 0));
        if (isA) {
          audioKeyA = key;
          audioDurAMs = durMs;
        } else {
          audioKeyB = key;
          audioDurBMs = durMs;
        }
      }

      // 「提出済み」として保存する。AI芸人戦では上でAI側の回答も
      // 同タイミングで確定済みなので、両者そろっていればそのまま
      // 発表（投票）フェーズへ進む。AIの生成・音声合成をここで
      // 待つことは一切しない。
      // （文字起こしは上で確定済みなので、ここでは空にはならない）
      {
        const earlyBothIn = answerA !== null && answerB !== null;
        const earlyMatch: MatchRow = {
          ...match,
          answerA,
          answerB,
          audioKeyA,
          audioKeyB,
          audioDurAMs,
          audioDurBMs,
        };
        await db
          .update(schema.matches)
          .set({
            answerA,
            answerB,
            audioKeyA,
            audioKeyB,
            audioDurAMs,
            audioDurBMs,
            phase: earlyBothIn ? "voting" : match.phase,
            deadlineMs: earlyBothIn
              ? Date.now() + voteDuration(earlyMatch)
              : match.deadlineMs,
            updatedAt: Date.now(),
          })
          .where(
            and(
              eq(schema.matches.id, match.id),
              eq(schema.matches.round, match.round),
              inArray(schema.matches.phase, ["answering", "voting"]),
            ),
          );
        ctx.invalidateQueries();
      }

      const bothIn = answerA !== null && answerB !== null;
      const updatedMatch: MatchRow = {
        ...match,
        answerA,
        answerB,
        audioKeyA,
        audioKeyB,
        audioDurAMs,
        audioDurBMs,
      };
      // 判定が始まっていたら上書きしない（ラウンドとフェーズで条件付け）。
      // 投票フェーズでの差し替え・文字の後入れでは、発表と投票の時間を
      // 更新時点から確保し直す。
      const written = await db
        .update(schema.matches)
        .set({
          answerA,
          answerB,
          audioKeyA,
          audioKeyB,
          audioDurAMs,
          audioDurBMs,
          cpuAnswer: match.mode === "cpu" ? (answerB ?? match.cpuAnswer) : match.cpuAnswer,
          cpuAudioKey:
            match.mode === "cpu" ? (audioKeyB ?? match.cpuAudioKey) : match.cpuAudioKey,
          cpuAudioDurMs:
            match.mode === "cpu" ? audioDurBMs : match.cpuAudioDurMs,
          phase: bothIn ? "voting" : match.phase,
          deadlineMs: bothIn
            ? Date.now() + voteDuration(updatedMatch)
            : match.deadlineMs,
          updatedAt: Date.now(),
        })
        .where(
          and(
            eq(schema.matches.id, match.id),
            eq(schema.matches.round, match.round),
            inArray(schema.matches.phase, ["answering", "voting"]),
          ),
        )
        .returning();
      if (written.length === 0) {
        return { ok: false, error: "判定が始まってしまいました。次のお題でリベンジ！" };
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  joinJudge: defineAction({
    description: "審査員席（5席）に座る。審査員が3人に満たない場合はAI審査員が補う。",
    request: z.object({
      matchId: z.number().int(),
      playerId: playerIdField,
      name: nameField,
      region: regionField,
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      seat: z.number().nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw) return { ok: false, error: "対戦が見つかりません", seat: null };
      const match = await advanceMatch(ctx, raw);
      if (match.phase === "finished" || match.phase === "cancelled") {
        return { ok: false, error: "この対戦は終了しています", seat: null };
      }
      if (match.playerA === args.playerId || match.playerB === args.playerId) {
        return { ok: false, error: "出場者は審査員になれません", seat: null };
      }
      const seats = await db
        .select()
        .from(schema.judges)
        .where(eq(schema.judges.matchId, match.id))
        .orderBy(asc(schema.judges.seat));
      const mine = seats.find((j) => j.judgeId === args.playerId);
      if (mine) return { ok: true, error: null, seat: mine.seat };
      if (seats.length >= JUDGE_SEATS) {
        return { ok: false, error: "審査員席は満席です。観客投票で参加してください", seat: null };
      }
      const usedSeats = new Set(seats.map((j) => j.seat));
      let seat = 1;
      while (usedSeats.has(seat)) seat += 1;
      await db.insert(schema.judges).values({
        matchId: match.id,
        judgeId: args.playerId,
        name: me.name,
        region: me.region,
        seat,
        createdAt: Date.now(),
      });
      await db
        .update(schema.matches)
        .set({ updatedAt: Date.now() })
        .where(eq(schema.matches.id, match.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, seat };
    },
  }),

  vote: defineAction({
    description: "観客として面白かった方の回答に投票する（投票中は変更可能）。",
    request: z.object({
      matchId: z.number().int(),
      playerId: playerIdField,
      name: nameField,
      region: regionField,
      choice: z.enum(["a", "b"]),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      votesA: z.number(),
      votesB: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw) return { ok: false, error: "対戦が見つかりません", votesA: 0, votesB: 0 };
      const match = await advanceMatch(ctx, raw);
      if (match.phase !== "voting") {
        const counts = await voteCounts(ctx, match.id, match.round);
        return { ok: false, error: "いまは投票できません", votesA: counts.a, votesB: counts.b };
      }
      if (match.playerA === args.playerId || match.playerB === args.playerId) {
        const counts = await voteCounts(ctx, match.id, match.round);
        return {
          ok: false,
          error: "出場者は投票できません。観客の判定を待ちましょう",
          votesA: counts.a,
          votesB: counts.b,
        };
      }
      const judgeSeat = await db
        .select()
        .from(schema.judges)
        .where(
          and(
            eq(schema.judges.matchId, match.id),
            eq(schema.judges.judgeId, args.playerId),
          ),
        );
      const kind = judgeSeat.length > 0 ? ("judge" as const) : ("audience" as const);
      const existing = await db
        .select()
        .from(schema.votes)
        .where(
          and(
            eq(schema.votes.matchId, match.id),
            eq(schema.votes.round, match.round),
            eq(schema.votes.voterId, args.playerId),
          ),
        );
      if (existing[0]) {
        await db
          .update(schema.votes)
          .set({ choice: args.choice, kind })
          .where(eq(schema.votes.id, existing[0].id));
      } else {
        await db.insert(schema.votes).values({
          matchId: match.id,
          round: match.round,
          voterId: args.playerId,
          kind,
          choice: args.choice,
          createdAt: Date.now(),
        });
      }
      await db
        .update(schema.matches)
        .set({ updatedAt: Date.now() })
        .where(eq(schema.matches.id, match.id));
      const counts = await voteCounts(ctx, match.id, match.round);
      ctx.invalidateQueries();
      return { ok: true, error: null, votesA: counts.a, votesB: counts.b };
    },
  }),

  finalizeRound: defineAction({
    description:
      "投票を締め切ってラウンド結果を確定する。観客投票がなければAI審査員が判定する。",
    request: z.object({ matchId: z.number().int(), playerId: playerIdField }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw) return { ok: false, error: "対戦が見つかりません" };
      const match = await advanceMatch(ctx, raw);
      if (match.phase !== "voting") return { ok: true, error: null };

      const now = Date.now();
      // 司会でも、両方の発表が終わるまでは締め切れない（声を途中で切らない）。
      // 発表ぶんの時間 = 投票時間のうち判定用の基礎時間を除いた部分。
      const revealEndsAt = match.deadlineMs - VOTE_BASE_MS;
      const canCloseEarly =
        (match.mode === "cpu" && match.playerA === args.playerId) ||
        (match.hostId === args.playerId && now >= revealEndsAt);
      if (now < match.deadlineMs && !canCloseEarly) {
        return {
          ok: false,
          error:
            match.hostId === args.playerId && now < revealEndsAt
              ? "両方の発表が終わってから締め切れます"
              : "まだ投票受付中です",
        };
      }

      await finalizeVotingRound(ctx, match);
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  nextRound: defineAction({
    description: "結果表示をスキップして次のお題へ進む（出場者・司会のみ）。",
    request: z.object({ matchId: z.number().int(), playerId: playerIdField }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw) return { ok: false };
      const match = await advanceMatch(ctx, raw);
      if (match.phase !== "round_result") return { ok: true };
      const allowed =
        match.playerA === args.playerId ||
        match.playerB === args.playerId ||
        match.hostId === args.playerId;
      if (!allowed) return { ok: false };
      await startNextRound(ctx, match);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  postComment: defineAction({
    description: "観戦コメントを投稿する。",
    request: z.object({
      matchId: z.number().int(),
      playerId: playerIdField,
      name: nameField,
      region: regionField,
      text: z.string().trim().min(1, "コメントを入力してください").max(100, "コメントは100文字までです"),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const match = await loadMatch(ctx, args.matchId);
      if (!match) return { ok: false, error: "対戦が見つかりません" };
      if (containsNgWord(args.text)) {
        return {
          ok: false,
          error: "そのコメントは投稿できません。個人情報や連絡先の交換、強い言葉は避けてください",
        };
      }
      const muteRows = await db
        .select()
        .from(schema.matchMutes)
        .where(
          and(
            eq(schema.matchMutes.matchId, args.matchId),
            eq(schema.matchMutes.playerId, args.playerId),
          ),
        );
      if (muteRows.length > 0) {
        return { ok: false, error: "司会によりこの部屋ではコメントが制限されています" };
      }
      const recent = await db
        .select()
        .from(schema.comments)
        .where(eq(schema.comments.authorId, args.playerId))
        .orderBy(desc(schema.comments.id))
        .limit(1);
      const last = recent[0];
      if (last && Date.now() - last.createdAt < 800) {
        return { ok: false, error: "少し間隔をあけて投稿してください" };
      }
      await db.insert(schema.comments).values({
        matchId: args.matchId,
        authorId: args.playerId,
        authorName: me.name,
        authorRegion: me.region,
        text: args.text.trim(),
        createdAt: Date.now(),
      });
      await db
        .update(schema.matches)
        .set({ updatedAt: Date.now() })
        .where(eq(schema.matches.id, args.matchId));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  reportPlayer: defineAction({
    description: "不適切な言動を通報する。通報した相手はそのままブロックもできる。",
    request: z.object({
      playerId: playerIdField,
      playerSecret: z.string().min(16).max(128),
      targetHandle: z.string().min(8).max(64),
      matchId: z.number().int(),
      reason: z.enum(["abuse", "personal_info", "spam", "other"]),
      detail: z.string().trim().max(200).default(""),
      blockToo: z.boolean().default(false),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (!(await verifyPlayerSecret(ctx, args.playerId, args.playerSecret))) {
        return { ok: false, error: "本人確認ができませんでした" };
      }
      const match = await loadMatch(ctx, args.matchId);
      if (!match) return { ok: false, error: "対戦が見つかりません" };
      const targetId = await resolveHandle(ctx, match, args.targetHandle);
      if (!targetId) return { ok: false, error: "通報の対象が見つかりません" };
      if (targetId === args.playerId) {
        return { ok: false, error: "自分自身は通報できません" };
      }
      if (targetId === CPU_ID) {
        return { ok: false, error: "AI芸人は通報の対象外です" };
      }
      // 同じ相手への連投は1時間に1回まで
      const recent = await db
        .select()
        .from(schema.reports)
        .where(
          and(
            eq(schema.reports.reporterId, args.playerId),
            eq(schema.reports.targetId, targetId),
          ),
        )
        .orderBy(desc(schema.reports.id))
        .limit(1);
      const last = recent[0];
      if (last && Date.now() - last.createdAt < 60 * 60_000) {
        return { ok: false, error: "この相手はすでに通報済みです。ありがとうございます" };
      }
      await db.insert(schema.reports).values({
        reporterId: args.playerId,
        targetId,
        matchId: args.matchId,
        reason: args.reason,
        detail: args.detail,
        createdAt: Date.now(),
      });
      if (args.blockToo) {
        const existing = await db
          .select()
          .from(schema.blocks)
          .where(
            and(
              eq(schema.blocks.blockerId, args.playerId),
              eq(schema.blocks.blockedId, targetId),
            ),
          );
        if (existing.length === 0) {
          await db.insert(schema.blocks).values({
            blockerId: args.playerId,
            blockedId: targetId,
            createdAt: Date.now(),
          });
        }
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  blockPlayer: defineAction({
    description:
      "相手をブロックする。ブロックした相手とはマッチせず、コメントも表示されなくなる。",
    request: z.object({
      playerId: playerIdField,
      playerSecret: z.string().min(16).max(128),
      targetHandle: z.string().min(8).max(64),
      matchId: z.number().int(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (!(await verifyPlayerSecret(ctx, args.playerId, args.playerSecret))) {
        return { ok: false, error: "本人確認ができませんでした" };
      }
      const match = await loadMatch(ctx, args.matchId);
      if (!match) return { ok: false, error: "対戦が見つかりません" };
      const targetId = await resolveHandle(ctx, match, args.targetHandle);
      if (!targetId) return { ok: false, error: "ブロックの対象が見つかりません" };
      if (targetId === args.playerId) {
        return { ok: false, error: "自分自身はブロックできません" };
      }
      if (targetId === CPU_ID) {
        return { ok: false, error: "AI芸人はブロックの対象外です" };
      }
      const existing = await db
        .select()
        .from(schema.blocks)
        .where(
          and(
            eq(schema.blocks.blockerId, args.playerId),
            eq(schema.blocks.blockedId, targetId),
          ),
        );
      if (existing.length === 0) {
        await db.insert(schema.blocks).values({
          blockerId: args.playerId,
          blockedId: targetId,
          createdAt: Date.now(),
        });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  unblockPlayer: defineAction({
    description: "ブロックを解除する。",
    request: z.object({
      playerId: playerIdField,
      playerSecret: z.string().min(16).max(128),
      targetHandle: z.string().min(8).max(64),
      matchId: z.number().int(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (!(await verifyPlayerSecret(ctx, args.playerId, args.playerSecret))) {
        return { ok: false };
      }
      const match = await loadMatch(ctx, args.matchId);
      if (!match) return { ok: false };
      const targetId = await resolveHandle(ctx, match, args.targetHandle);
      if (!targetId) return { ok: false };
      await db
        .delete(schema.blocks)
        .where(
          and(
            eq(schema.blocks.blockerId, args.playerId),
            eq(schema.blocks.blockedId, targetId),
          ),
        );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteComment: defineAction({
    description: "コメントを削除する（司会、または投稿者本人だけ）。",
    request: z.object({
      matchId: z.number().int(),
      playerId: playerIdField,
      playerSecret: z.string().min(16).max(128),
      commentId: z.number().int(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (!(await verifyPlayerSecret(ctx, args.playerId, args.playerSecret))) {
        return { ok: false, error: "本人確認ができませんでした" };
      }
      const match = await loadMatch(ctx, args.matchId);
      if (!match) return { ok: false, error: "対戦が見つかりません" };
      const rows = await db
        .select()
        .from(schema.comments)
        .where(
          and(
            eq(schema.comments.id, args.commentId),
            eq(schema.comments.matchId, args.matchId),
          ),
        );
      const comment = rows[0];
      if (!comment) return { ok: false, error: "コメントが見つかりません" };
      const isHost = match.hostId === args.playerId;
      if (!isHost && comment.authorId !== args.playerId) {
        return { ok: false, error: "削除できるのは司会か投稿者本人だけです" };
      }
      await db
        .update(schema.comments)
        .set({ deleted: 1 })
        .where(eq(schema.comments.id, args.commentId));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  mutePlayer: defineAction({
    description: "司会が部屋内のコメントを制限／解除する。",
    request: z.object({
      matchId: z.number().int(),
      playerId: playerIdField,
      playerSecret: z.string().min(16).max(128),
      targetHandle: z.string().min(8).max(64),
      muted: z.boolean(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (!(await verifyPlayerSecret(ctx, args.playerId, args.playerSecret))) {
        return { ok: false, error: "本人確認ができませんでした" };
      }
      const match = await loadMatch(ctx, args.matchId);
      if (!match) return { ok: false, error: "対戦が見つかりません" };
      if (match.hostId !== args.playerId) {
        return { ok: false, error: "ミュートできるのは司会だけです" };
      }
      const targetId = await resolveHandle(ctx, match, args.targetHandle);
      if (!targetId) return { ok: false, error: "ミュートの対象が見つかりません" };
      if (targetId === args.playerId) {
        return { ok: false, error: "自分自身はミュートできません" };
      }
      if (args.muted) {
        const existing = await db
          .select()
          .from(schema.matchMutes)
          .where(
            and(
              eq(schema.matchMutes.matchId, args.matchId),
              eq(schema.matchMutes.playerId, targetId),
            ),
          );
        if (existing.length === 0) {
          await db.insert(schema.matchMutes).values({
            matchId: args.matchId,
            playerId: targetId,
            createdAt: Date.now(),
          });
        }
      } else {
        await db
          .delete(schema.matchMutes)
          .where(
            and(
              eq(schema.matchMutes.matchId, args.matchId),
              eq(schema.matchMutes.playerId, targetId),
            ),
          );
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  getWarehouse: defineAction({
    description:
      "大喜利倉庫のお題一覧（カテゴリ・回答数付き）と、いいねが多い回答トップ5を返す。",
    request: z.object({ playerId: playerIdField }),
    response: z.object({
      prompts: z.array(
        z.object({
          id: z.string(),
          kind: z.string(),
          kindLabel: z.string(),
          text: z.string(),
          image: z.string().nullable(),
          answerCount: z.number(),
          topLikes: z.number(),
        }),
      ),
      top5: z.array(
        z.object({
          answerId: z.number(),
          promptId: z.string(),
          promptText: z.string(),
          promptImage: z.string().nullable(),
          text: z.string(),
          name: z.string(),
          region: z.string(),
          likes: z.number(),
          audioUrl: z.string().nullable(),
          audioDurMs: z.number(),
          likedByMe: z.boolean(),
          isMine: z.boolean(),
          createdAt: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select({
          promptId: schema.warehouseAnswers.promptId,
          likesCount: schema.warehouseAnswers.likesCount,
        })
        .from(schema.warehouseAnswers)
        .where(eq(schema.warehouseAnswers.deleted, 0));
      const counts = new Map<string, { count: number; topLikes: number }>();
      for (const row of rows) {
        const entry = counts.get(row.promptId) ?? { count: 0, topLikes: 0 };
        entry.count += 1;
        entry.topLikes = Math.max(entry.topLikes, row.likesCount);
        counts.set(row.promptId, entry);
      }
      const topRows = await db
        .select()
        .from(schema.warehouseAnswers)
        .where(
          and(
            eq(schema.warehouseAnswers.deleted, 0),
            gt(schema.warehouseAnswers.likesCount, 0),
          ),
        )
        .orderBy(desc(schema.warehouseAnswers.likesCount), desc(schema.warehouseAnswers.id))
        .limit(5);
      const myLikes = await db
        .select({ answerId: schema.warehouseLikes.answerId })
        .from(schema.warehouseLikes)
        .where(eq(schema.warehouseLikes.playerId, args.playerId));
      const likedIds = new Set(myLikes.map((l) => l.answerId));
      const top5 = await Promise.all(
        topRows.map(async (row) => {
          const def = PROMPTS.find((p) => p.id === row.promptId);
          return {
            answerId: row.id,
            promptId: row.promptId,
            promptText: def?.text ?? "",
            promptImage: def?.image ?? null,
            text: row.text,
            name: row.authorName,
            region: row.authorRegion,
            likes: row.likesCount,
            audioUrl: row.audioKey ? await ctx.blobs.getUrl(row.audioKey) : null,
            audioDurMs: row.audioDurMs,
            likedByMe: likedIds.has(row.id),
            isMine: row.authorId === args.playerId,
            createdAt: row.createdAt,
          };
        }),
      );
      return {
        prompts: PROMPTS.map((p) => ({
          id: p.id,
          kind: p.kind,
          kindLabel: PROMPT_KIND_LABELS[p.kind],
          text: p.text,
          image: p.image ?? null,
          answerCount: counts.get(p.id)?.count ?? 0,
          topLikes: counts.get(p.id)?.topLikes ?? 0,
        })),
        top5,
      };
    },
  }),

  getWarehousePrompt: defineAction({
    description: "大喜利倉庫の1つのお題と、その回答一覧（いいね順または新着順）を返す。",
    request: z.object({
      playerId: playerIdField,
      promptId: z.string().min(1).max(80),
      sort: z.enum(["likes", "new"]).default("likes"),
    }),
    response: z.object({
      prompt: z
        .object({
          id: z.string(),
          kind: z.string(),
          kindLabel: z.string(),
          text: z.string(),
          image: z.string().nullable(),
        })
        .nullable(),
      answers: z.array(
        z.object({
          answerId: z.number(),
          text: z.string(),
          name: z.string(),
          region: z.string(),
          likes: z.number(),
          audioUrl: z.string().nullable(),
          audioDurMs: z.number(),
          likedByMe: z.boolean(),
          isMine: z.boolean(),
          createdAt: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const def = PROMPTS.find((p) => p.id === args.promptId);
      if (!def) return { prompt: null, answers: [] };
      const rows = await db
        .select()
        .from(schema.warehouseAnswers)
        .where(
          and(
            eq(schema.warehouseAnswers.promptId, args.promptId),
            eq(schema.warehouseAnswers.deleted, 0),
          ),
        )
        .orderBy(
          ...(args.sort === "likes"
            ? [desc(schema.warehouseAnswers.likesCount), desc(schema.warehouseAnswers.id)]
            : [desc(schema.warehouseAnswers.id)]),
        )
        .limit(100);
      const myLikes = await db
        .select({ answerId: schema.warehouseLikes.answerId })
        .from(schema.warehouseLikes)
        .where(eq(schema.warehouseLikes.playerId, args.playerId));
      const likedIds = new Set(myLikes.map((l) => l.answerId));
      const answers = await Promise.all(
        rows.map(async (row) => ({
          answerId: row.id,
          text: row.text,
          name: row.authorName,
          region: row.authorRegion,
          likes: row.likesCount,
          audioUrl: row.audioKey ? await ctx.blobs.getUrl(row.audioKey) : null,
          audioDurMs: row.audioDurMs,
          likedByMe: likedIds.has(row.id),
          isMine: row.authorId === args.playerId,
          createdAt: row.createdAt,
        })),
      );
      return {
        prompt: {
          id: def.id,
          kind: def.kind,
          kindLabel: PROMPT_KIND_LABELS[def.kind],
          text: def.text,
          image: def.image ?? null,
        },
        answers,
      };
    },
  }),

  postWarehouseAnswer: defineAction({
    description:
      "大喜利倉庫のお題に回答を投稿する。声＋文字起こし、または文字だけでも投稿できる。声だけで文字が空ならサーバー側で文字起こしする。",
    request: z.object({
      playerId: playerIdField,
      name: nameField,
      region: regionField,
      promptId: z.string().min(1).max(80),
      text: z.string().trim().max(200, "回答は200文字までです").default(""),
      audioBase64: z.string().max(2_800_000).optional(),
      audioMimeType: audioMimeField.optional(),
      audioDurationMs: z.number().int().min(0).max(30_000).optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      answerId: z.number().nullable(),
    }),
    privileged: [privilegedContracts.transcribeAudio],
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const def = PROMPTS.find((p) => p.id === args.promptId);
      if (!def) return { ok: false, error: "お題が見つかりません", answerId: null };
      const me = await upsertPlayer(ctx, args.playerId, args.name, {
        region: args.region,
      });
      let text = args.text.replace(/\s+/g, " ").trim().slice(0, 200);
      const hasAudio = Boolean(args.audioBase64 && args.audioMimeType);
      if (!text && !hasAudio) {
        return {
          ok: false,
          error: "回答を声で録音するか、文字で入れてください",
          answerId: null,
        };
      }
      if (text && containsNgWord(text)) {
        return {
          ok: false,
          error: "その回答は投稿できません。個人情報や連絡先の交換、強い言葉は避けてください",
          answerId: null,
        };
      }
      const recent = await db
        .select({ createdAt: schema.warehouseAnswers.createdAt })
        .from(schema.warehouseAnswers)
        .where(eq(schema.warehouseAnswers.authorId, args.playerId))
        .orderBy(desc(schema.warehouseAnswers.id))
        .limit(1);
      if (recent[0] && Date.now() - recent[0].createdAt < 10_000) {
        return {
          ok: false,
          error: "少し間隔をあけて投稿してください",
          answerId: null,
        };
      }
      if (!text && hasAudio && args.audioBase64 && args.audioMimeType) {
        const transcribed = await transcribeOnServer(
          ctx,
          args.playerId,
          args.audioBase64,
          args.audioMimeType,
        );
        if (transcribed.ok) text = transcribed.text;
      }
      let audioKey: string | null = null;
      let audioDurMs = 0;
      if (hasAudio && args.audioBase64 && args.audioMimeType) {
        const binary = atob(args.audioBase64);
        if (binary.length > 2_000_000) {
          return {
            ok: false,
            error: "音声データが大きすぎます。短く録り直してください",
            answerId: null,
          };
        }
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        const ext =
          args.audioMimeType === "audio/mp4" || args.audioMimeType === "audio/x-m4a"
            ? "m4a"
            : args.audioMimeType === "audio/ogg"
              ? "ogg"
              : args.audioMimeType === "audio/mpeg"
                ? "mp3"
                : args.audioMimeType === "audio/wav"
                  ? "wav"
                  : "webm";
        audioKey = `warehouse/${args.promptId}/${Date.now()}-${Math.floor(Math.random() * 1e9)}.${ext}`;
        await ctx.blobs.put(audioKey, bytes, { contentType: args.audioMimeType });
        audioDurMs = Math.min(25_000, Math.max(0, args.audioDurationMs ?? 0));
      }
      const inserted = await db
        .insert(schema.warehouseAnswers)
        .values({
          promptId: args.promptId,
          authorId: args.playerId,
          authorName: me.name,
          authorRegion: me.region,
          text,
          audioKey,
          audioDurMs,
          likesCount: 0,
          deleted: 0,
          createdAt: Date.now(),
        })
        .returning({ id: schema.warehouseAnswers.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, answerId: inserted[0]?.id ?? null };
    },
  }),

  toggleWarehouseLike: defineAction({
    description: "大喜利倉庫の回答にいいねを付ける／外す。",
    request: z.object({
      playerId: playerIdField,
      answerId: z.number().int(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      liked: z.boolean(),
      likes: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.warehouseAnswers)
        .where(eq(schema.warehouseAnswers.id, args.answerId));
      const answer = rows[0];
      if (!answer || answer.deleted === 1) {
        return { ok: false, error: "回答が見つかりません", liked: false, likes: 0 };
      }
      if (answer.authorId === args.playerId) {
        return {
          ok: false,
          error: "自分の回答にはいいねできません",
          liked: false,
          likes: answer.likesCount,
        };
      }
      const existing = await db
        .select()
        .from(schema.warehouseLikes)
        .where(
          and(
            eq(schema.warehouseLikes.answerId, args.answerId),
            eq(schema.warehouseLikes.playerId, args.playerId),
          ),
        );
      let liked: boolean;
      if (existing.length > 0) {
        await db
          .delete(schema.warehouseLikes)
          .where(
            and(
              eq(schema.warehouseLikes.answerId, args.answerId),
              eq(schema.warehouseLikes.playerId, args.playerId),
            ),
          );
        liked = false;
      } else {
        await db.insert(schema.warehouseLikes).values({
          answerId: args.answerId,
          playerId: args.playerId,
          createdAt: Date.now(),
        });
        liked = true;
      }
      const all = await db
        .select({ id: schema.warehouseLikes.id })
        .from(schema.warehouseLikes)
        .where(eq(schema.warehouseLikes.answerId, args.answerId));
      await db
        .update(schema.warehouseAnswers)
        .set({ likesCount: all.length })
        .where(eq(schema.warehouseAnswers.id, args.answerId));
      ctx.invalidateQueries();
      return { ok: true, error: null, liked, likes: all.length };
    },
  }),

  deleteWarehouseAnswer: defineAction({
    description: "大喜利倉庫に投稿した自分の回答を削除する。",
    request: z.object({
      playerId: playerIdField,
      answerId: z.number().int(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.warehouseAnswers)
        .where(eq(schema.warehouseAnswers.id, args.answerId));
      const answer = rows[0];
      if (!answer) return { ok: false, error: "回答が見つかりません" };
      if (answer.authorId !== args.playerId) {
        return { ok: false, error: "自分の回答だけ削除できます" };
      }
      await db
        .update(schema.warehouseAnswers)
        .set({ deleted: 1 })
        .where(eq(schema.warehouseAnswers.id, args.answerId));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  reportWarehouseAnswer: defineAction({
    description:
      "大喜利倉庫の不適切な回答を通報する。3人から通報された回答は自動で非表示になる。",
    request: z.object({
      playerId: playerIdField,
      answerId: z.number().int(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.warehouseAnswers)
        .where(eq(schema.warehouseAnswers.id, args.answerId));
      const answer = rows[0];
      if (!answer || answer.deleted === 1) {
        return { ok: false, error: "回答が見つかりません" };
      }
      if (answer.authorId === args.playerId) {
        return { ok: false, error: "自分の回答は削除ボタンから消せます" };
      }
      const existing = await db
        .select()
        .from(schema.warehouseReports)
        .where(
          and(
            eq(schema.warehouseReports.answerId, args.answerId),
            eq(schema.warehouseReports.playerId, args.playerId),
          ),
        );
      if (existing.length === 0) {
        await db.insert(schema.warehouseReports).values({
          answerId: args.answerId,
          playerId: args.playerId,
          createdAt: Date.now(),
        });
      }
      const all = await db
        .select({ id: schema.warehouseReports.id })
        .from(schema.warehouseReports)
        .where(eq(schema.warehouseReports.answerId, args.answerId));
      if (all.length >= 3) {
        await db
          .update(schema.warehouseAnswers)
          .set({ deleted: 1 })
          .where(eq(schema.warehouseAnswers.id, args.answerId));
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  transcribeAnswer: defineAction({
    description:
      "録音した回答音声をサーバー側で文字起こしして返す。ブラウザの音声認識が使えない環境（iOSアプリ内ブラウザ等）でも提出前プレビューに文字が入るようにするための経路。対戦中はmatchIdを付け、大喜利倉庫への投稿では付けない。",
    request: z.object({
      matchId: z.number().int().optional(),
      playerId: playerIdField,
      audioBase64: z.string().min(100).max(2_800_000),
      audioMimeType: audioMimeField,
    }),
    response: z.object({
      ok: z.boolean(),
      text: z.string(),
      error: z.string().nullable(),
    }),
    privileged: [privilegedContracts.transcribeAudio],
    async handler(ctx, args) {
      if (args.matchId !== undefined) {
        const raw = await loadMatch(ctx, args.matchId);
        if (!raw) return { ok: false, text: "", error: "対戦が見つかりません" };
        // 文字起こしの開始自体が「間に合って録音した」証拠。ここで時間切れ
        // 進行を止め、文字起こし待ちの間に締切を過ぎても回答を守る。
        // advanceMatch は呼ばない（呼ぶと締切超過でフェーズが進んでしまう）。
        const match = raw;
        const isA = match.playerA === args.playerId;
        const isB = match.playerB === args.playerId;
        if (!isA && !isB) {
          return { ok: false, text: "", error: "出場者だけが文字起こしできます" };
        }
        if (match.phase === "answering") {
          const db = ctx.db<typeof schema>();
          const holdUntil = Math.min(
            match.deadlineMs + HOLD_MAX_AFTER_DEADLINE_MS,
            Date.now() + 60_000,
          );
          const current = isA ? match.holdAUntil : match.holdBUntil;
          if (holdUntil > current) {
            await db
              .update(schema.matches)
              .set(isA ? { holdAUntil: holdUntil } : { holdBUntil: holdUntil })
              .where(
                and(
                  eq(schema.matches.id, match.id),
                  eq(schema.matches.phase, "answering"),
                ),
              );
          }
        } else if (match.phase !== "voting") {
          return { ok: false, text: "", error: "いまは回答フェーズではありません" };
        }
      }
      return transcribeOnServer(ctx, args.playerId, args.audioBase64, args.audioMimeType);
    },
  }),

  leaveMatch: defineAction({
    description: "対戦から離脱する。対戦中の出場者が離脱すると不戦敗になる。",
    request: z.object({ matchId: z.number().int(), playerId: playerIdField }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw) return { ok: true };
      const match = await advanceMatch(ctx, raw);

      if (match.phase === "waiting") {
        if (match.hostId === args.playerId && match.playerA !== args.playerId) {
          await db
            .update(schema.matches)
            .set({ phase: "cancelled", updatedAt: Date.now() })
            .where(eq(schema.matches.id, match.id));
        } else if (match.playerA === args.playerId) {
          if (match.hostId === args.playerId) {
            await db
              .update(schema.matches)
              .set({ phase: "cancelled", updatedAt: Date.now() })
              .where(eq(schema.matches.id, match.id));
          } else {
            await db
              .update(schema.matches)
              .set({ playerA: null, nameA: null, regionA: null, updatedAt: Date.now() })
              .where(eq(schema.matches.id, match.id));
          }
        } else if (match.playerB === args.playerId) {
          await db
            .update(schema.matches)
            .set({ playerB: null, nameB: null, regionB: null, updatedAt: Date.now() })
            .where(eq(schema.matches.id, match.id));
        }
      } else if (
        match.phase === "answering" ||
        match.phase === "voting" ||
        match.phase === "round_result"
      ) {
        if (match.playerA === args.playerId && match.playerB) {
          await finishMatch(ctx, match, match.playerB);
        } else if (match.playerB === args.playerId && match.playerA) {
          await finishMatch(ctx, match, match.playerA);
        }
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
