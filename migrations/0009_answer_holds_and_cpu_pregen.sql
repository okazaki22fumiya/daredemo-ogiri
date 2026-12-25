ALTER TABLE matches ADD COLUMN hold_a_until integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE matches ADD COLUMN hold_b_until integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE matches ADD COLUMN cpu_answer text;
--> statement-breakpoint
ALTER TABLE matches ADD COLUMN cpu_generating_at integer NOT NULL DEFAULT 0;
