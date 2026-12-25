CREATE TABLE warehouse_answers (
  id integer PRIMARY KEY AUTOINCREMENT,
  prompt_id text NOT NULL,
  author_id text NOT NULL,
  author_name text NOT NULL,
  author_region text NOT NULL DEFAULT '',
  text text NOT NULL DEFAULT '',
  audio_key text,
  audio_dur_ms integer NOT NULL DEFAULT 0,
  likes_count integer NOT NULL DEFAULT 0,
  deleted integer NOT NULL DEFAULT 0,
  created_at integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX warehouse_answers_prompt_idx ON warehouse_answers (prompt_id, deleted, likes_count);
--> statement-breakpoint
CREATE TABLE warehouse_likes (
  id integer PRIMARY KEY AUTOINCREMENT,
  answer_id integer NOT NULL,
  player_id text NOT NULL,
  created_at integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE UNIQUE INDEX warehouse_likes_unique ON warehouse_likes (answer_id, player_id);
--> statement-breakpoint
CREATE TABLE warehouse_reports (
  id integer PRIMARY KEY AUTOINCREMENT,
  answer_id integer NOT NULL,
  player_id text NOT NULL,
  created_at integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE UNIQUE INDEX warehouse_reports_unique ON warehouse_reports (answer_id, player_id);
