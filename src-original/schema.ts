import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const players = sqliteTable("players", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  region: text("region").notNull().default(""),
  isComedian: integer("is_comedian").notNull().default(0),
  comedianVerified: integer("comedian_verified").notNull().default(0),
  totalPoints: integer("total_points").notNull().default(0),
  wins: integer("wins").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  draws: integer("draws").notNull().default(0),
  streak: integer("streak").notNull().default(0),
  bestStreak: integer("best_streak").notNull().default(0),
  matchesPlayed: integer("matches_played").notNull().default(0),
  votesReceived: integer("votes_received").notNull().default(0),
  secretHash: text("secret_hash").notNull().default(""),
  createdAt: integer("created_at").notNull().default(0),
  lastSeenAt: integer("last_seen_at").notNull().default(0),
}, (t) => [
  index("players_ranking_idx").on(t.matchesPlayed, t.wins, t.totalPoints),
  index("players_region_idx").on(t.region, t.matchesPlayed),
]);

export const queueEntries = sqliteTable("queue_entries", {
  playerId: text("player_id").primaryKey(),
  name: text("name").notNull(),
  region: text("region").notNull().default(""),
  joinedAt: integer("joined_at").notNull(),
  lastSeenAt: integer("last_seen_at").notNull().default(0),
}, (t) => [
  index("queue_entries_fresh_idx").on(t.lastSeenAt, t.joinedAt),
  index("queue_entries_joined_idx").on(t.joinedAt),
]);

export const matches = sqliteTable("matches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code"),
  mode: text("mode", { enum: ["random", "private", "cpu", "aivsai"] }).notNull(),
  hostId: text("host_id"),
  playerA: text("player_a"),
  playerB: text("player_b"),
  nameA: text("name_a"),
  nameB: text("name_b"),
  regionA: text("region_a"),
  regionB: text("region_b"),
  phase: text("phase", {
    enum: ["waiting", "answering", "voting", "judging", "round_result", "finished", "cancelled"],
  })
    .notNull()
    .default("waiting"),
  round: integer("round").notNull().default(1),
  scoreA: integer("score_a").notNull().default(0),
  scoreB: integer("score_b").notNull().default(0),
  prompt: text("prompt").notNull().default(""),
  promptImage: text("prompt_image"),
  answerA: text("answer_a"),
  answerB: text("answer_b"),
  audioKeyA: text("audio_key_a"),
  audioKeyB: text("audio_key_b"),
  audioDurAMs: integer("audio_dur_a_ms").notNull().default(0),
  audioDurBMs: integer("audio_dur_b_ms").notNull().default(0),
  deadlineMs: integer("deadline_ms").notNull().default(0),
  // 録音・文字起こし・提出待ちの間、時間切れ進行を止める期限（各側）
  holdAUntil: integer("hold_a_until").notNull().default(0),
  holdBUntil: integer("hold_b_until").notNull().default(0),
  // AI芸人の回答（回答フェーズ中に事前生成し、発表まで伏せる）
  cpuAnswer: text("cpu_answer"),
  // AI芸人の回答音声（事前生成時に音声合成して用意し、発表で再生する）
  cpuAudioKey: text("cpu_audio_key"),
  cpuAudioDurMs: integer("cpu_audio_dur_ms").notNull().default(0),
  // AI同士対戦の赤側AI回答（青側は上のcpuAnswer系を使う）
  cpuAnswerA: text("cpu_answer_a"),
  cpuAudioKeyA: text("cpu_audio_key_a"),
  cpuAudioDurAMs: integer("cpu_audio_dur_a_ms").notNull().default(0),
  cpuGeneratingAt: integer("cpu_generating_at").notNull().default(0),
  winnerId: text("winner_id"),
  usedPrompts: text("used_prompts").notNull().default("[]"),
  lastVotesA: integer("last_votes_a").notNull().default(0),
  lastJudgeA: integer("last_judge_a").notNull().default(0),
  lastJudgeB: integer("last_judge_b").notNull().default(0),
  lastVotesB: integer("last_votes_b").notNull().default(0),
  lastPointsA: integer("last_points_a").notNull().default(0),
  lastPointsB: integer("last_points_b").notNull().default(0),
  lastJudgeComment: text("last_judge_comment").notNull().default(""),
  statsApplied: integer("stats_applied").notNull().default(0),
  createdAt: integer("created_at").notNull().default(0),
  updatedAt: integer("updated_at").notNull().default(0),
}, (t) => [
  index("matches_live_idx").on(t.mode, t.phase, t.updatedAt),
  index("matches_player_a_idx").on(t.playerA, t.phase, t.updatedAt),
  index("matches_player_b_idx").on(t.playerB, t.phase, t.updatedAt),
  index("matches_host_idx").on(t.hostId, t.phase, t.updatedAt),
  index("matches_code_idx").on(t.code, t.phase),
]);

export const votes = sqliteTable(
  "votes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    matchId: integer("match_id").notNull(),
    round: integer("round").notNull(),
    voterId: text("voter_id").notNull(),
    kind: text("kind", { enum: ["judge", "audience"] }).notNull().default("audience"),
    choice: text("choice", { enum: ["a", "b"] }).notNull(),
    createdAt: integer("created_at").notNull().default(0),
  },
  (t) => [
    uniqueIndex("votes_unique").on(t.matchId, t.round, t.voterId),
    index("votes_match_round_kind_idx").on(t.matchId, t.round, t.kind),
  ],
);

export const comments = sqliteTable("comments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  matchId: integer("match_id").notNull(),
  authorId: text("author_id").notNull(),
  authorName: text("author_name").notNull(),
  authorRegion: text("author_region").notNull().default(""),
  authorIsComedian: integer("author_is_comedian").notNull().default(0),
  authorComedianVerified: integer("author_comedian_verified").notNull().default(0),
  text: text("text").notNull(),
  deleted: integer("deleted").notNull().default(0),
  createdAt: integer("created_at").notNull().default(0),
}, (t) => [index("comments_match_id_idx").on(t.matchId, t.id)]);

export const rounds = sqliteTable("rounds", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  matchId: integer("match_id").notNull(),
  round: integer("round").notNull(),
  prompt: text("prompt").notNull(),
  promptImage: text("prompt_image"),
  answerA: text("answer_a").notNull(),
  answerB: text("answer_b").notNull(),
  audioKeyA: text("audio_key_a"),
  audioKeyB: text("audio_key_b"),
  votesA: integer("votes_a").notNull().default(0),
  votesB: integer("votes_b").notNull().default(0),
  judgeVotesA: integer("judge_votes_a").notNull().default(0),
  judgeVotesB: integer("judge_votes_b").notNull().default(0),
  pointsA: integer("points_a").notNull().default(0),
  pointsB: integer("points_b").notNull().default(0),
  judgeComment: text("judge_comment").notNull().default(""),
  createdAt: integer("created_at").notNull().default(0),
}, (t) => [
  index("rounds_match_round_idx").on(t.matchId, t.round),
  index("rounds_created_idx").on(t.createdAt),
]);

export const judges = sqliteTable(
  "judges",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    matchId: integer("match_id").notNull(),
    judgeId: text("judge_id").notNull(),
    name: text("name").notNull(),
    region: text("region").notNull().default(""),
    isComedian: integer("is_comedian").notNull().default(0),
    comedianVerified: integer("comedian_verified").notNull().default(0),
    seat: integer("seat").notNull(),
    createdAt: integer("created_at").notNull().default(0),
  },
  (t) => [
    uniqueIndex("judges_unique").on(t.matchId, t.judgeId),
    index("judges_match_seat_idx").on(t.matchId, t.seat),
  ],
);

export const reports = sqliteTable("reports", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  reporterId: text("reporter_id").notNull(),
  targetId: text("target_id").notNull(),
  matchId: integer("match_id"),
  reason: text("reason").notNull(),
  detail: text("detail").notNull().default(""),
  createdAt: integer("created_at").notNull().default(0),
});

export const blocks = sqliteTable(
  "blocks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    blockerId: text("blocker_id").notNull(),
    blockedId: text("blocked_id").notNull(),
    createdAt: integer("created_at").notNull().default(0),
  },
  (t) => [
    uniqueIndex("blocks_unique").on(t.blockerId, t.blockedId),
    index("blocks_blocked_idx").on(t.blockedId, t.blockerId),
  ],
);

export const matchMutes = sqliteTable(
  "match_mutes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    matchId: integer("match_id").notNull(),
    playerId: text("player_id").notNull(),
    createdAt: integer("created_at").notNull().default(0),
  },
  (t) => [uniqueIndex("match_mutes_unique").on(t.matchId, t.playerId)],
);

export const serverSecrets = sqliteTable("server_secrets", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

/** 大喜利倉庫：お題ごとの回答（声＋文字起こし、または文字だけ） */
export const warehouseAnswers = sqliteTable("warehouse_answers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  promptId: text("prompt_id").notNull(),
  authorId: text("author_id").notNull(),
  authorName: text("author_name").notNull(),
  authorRegion: text("author_region").notNull().default(""),
  text: text("text").notNull().default(""),
  audioKey: text("audio_key"),
  audioDurMs: integer("audio_dur_ms").notNull().default(0),
  likesCount: integer("likes_count").notNull().default(0),
  deleted: integer("deleted").notNull().default(0),
  createdAt: integer("created_at").notNull().default(0),
}, (t) => [
  index("warehouse_answers_prompt_idx").on(t.promptId, t.deleted, t.likesCount),
  index("warehouse_answers_author_idx").on(t.authorId, t.createdAt),
]);

export const warehouseLikes = sqliteTable(
  "warehouse_likes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    answerId: integer("answer_id").notNull(),
    playerId: text("player_id").notNull(),
    createdAt: integer("created_at").notNull().default(0),
  },
  (t) => [uniqueIndex("warehouse_likes_unique").on(t.answerId, t.playerId)],
);

export const warehouseReports = sqliteTable(
  "warehouse_reports",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    answerId: integer("answer_id").notNull(),
    playerId: text("player_id").notNull(),
    createdAt: integer("created_at").notNull().default(0),
  },
  (t) => [uniqueIndex("warehouse_reports_unique").on(t.answerId, t.playerId)],
);
