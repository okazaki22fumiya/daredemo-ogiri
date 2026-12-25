ALTER TABLE queue_entries ADD COLUMN last_seen_at integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE comments ADD COLUMN deleted integer NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE reports (
  id integer PRIMARY KEY AUTOINCREMENT,
  reporter_id text NOT NULL,
  target_id text NOT NULL,
  match_id integer,
  reason text NOT NULL,
  detail text NOT NULL DEFAULT '',
  created_at integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE blocks (
  id integer PRIMARY KEY AUTOINCREMENT,
  blocker_id text NOT NULL,
  blocked_id text NOT NULL,
  created_at integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE UNIQUE INDEX blocks_unique ON blocks (blocker_id, blocked_id);
--> statement-breakpoint
CREATE TABLE match_mutes (
  id integer PRIMARY KEY AUTOINCREMENT,
  match_id integer NOT NULL,
  player_id text NOT NULL,
  created_at integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE UNIQUE INDEX match_mutes_unique ON match_mutes (match_id, player_id);
