DROP TABLE IF EXISTS entries;
--> statement-breakpoint
DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  total_points INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  draws INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  matches_played INTEGER NOT NULL DEFAULT 0,
  votes_received INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0,
  last_seen_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE queue_entries (
  player_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  joined_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT,
  mode TEXT NOT NULL,
  host_id TEXT,
  player_a TEXT,
  player_b TEXT,
  name_a TEXT,
  name_b TEXT,
  phase TEXT NOT NULL DEFAULT 'waiting',
  round INTEGER NOT NULL DEFAULT 1,
  score_a INTEGER NOT NULL DEFAULT 0,
  score_b INTEGER NOT NULL DEFAULT 0,
  prompt TEXT NOT NULL DEFAULT '',
  prompt_image TEXT,
  answer_a TEXT,
  answer_b TEXT,
  deadline_ms INTEGER NOT NULL DEFAULT 0,
  winner_id TEXT,
  used_prompts TEXT NOT NULL DEFAULT '[]',
  last_votes_a INTEGER NOT NULL DEFAULT 0,
  last_judge_a INTEGER NOT NULL DEFAULT 0,
  last_judge_b INTEGER NOT NULL DEFAULT 0,
  last_votes_b INTEGER NOT NULL DEFAULT 0,
  last_points_a INTEGER NOT NULL DEFAULT 0,
  last_points_b INTEGER NOT NULL DEFAULT 0,
  last_judge_comment TEXT NOT NULL DEFAULT '',
  stats_applied INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  round INTEGER NOT NULL,
  voter_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'audience',
  choice TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE UNIQUE INDEX votes_unique ON votes (match_id, round, voter_id);
--> statement-breakpoint
CREATE TABLE comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE rounds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  round INTEGER NOT NULL,
  prompt TEXT NOT NULL,
  prompt_image TEXT,
  answer_a TEXT NOT NULL,
  answer_b TEXT NOT NULL,
  votes_a INTEGER NOT NULL DEFAULT 0,
  votes_b INTEGER NOT NULL DEFAULT 0,
  judge_votes_a INTEGER NOT NULL DEFAULT 0,
  judge_votes_b INTEGER NOT NULL DEFAULT 0,
  points_a INTEGER NOT NULL DEFAULT 0,
  points_b INTEGER NOT NULL DEFAULT 0,
  judge_comment TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE judges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  judge_id TEXT NOT NULL,
  name TEXT NOT NULL,
  seat INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE UNIQUE INDEX judges_unique ON judges (match_id, judge_id);
