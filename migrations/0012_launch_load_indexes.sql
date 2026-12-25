CREATE INDEX IF NOT EXISTS queue_entries_fresh_idx ON queue_entries (last_seen_at, joined_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS queue_entries_joined_idx ON queue_entries (joined_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS matches_live_idx ON matches (mode, phase, updated_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS matches_player_a_idx ON matches (player_a, phase, updated_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS matches_player_b_idx ON matches (player_b, phase, updated_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS matches_host_idx ON matches (host_id, phase, updated_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS matches_code_idx ON matches (code, phase);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS votes_match_round_kind_idx ON votes (match_id, round, kind);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS comments_match_id_idx ON comments (match_id, id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS rounds_match_round_idx ON rounds (match_id, round);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS rounds_created_idx ON rounds (created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS judges_match_seat_idx ON judges (match_id, seat);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS players_ranking_idx ON players (matches_played, wins, total_points);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS players_region_idx ON players (region, matches_played);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS blocks_blocked_idx ON blocks (blocked_id, blocker_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS warehouse_answers_author_idx ON warehouse_answers (author_id, created_at);
