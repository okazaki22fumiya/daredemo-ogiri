ALTER TABLE players ADD COLUMN region TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE queue_entries ADD COLUMN region TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE matches ADD COLUMN region_a TEXT;
--> statement-breakpoint
ALTER TABLE matches ADD COLUMN region_b TEXT;
--> statement-breakpoint
ALTER TABLE matches ADD COLUMN audio_key_a TEXT;
--> statement-breakpoint
ALTER TABLE matches ADD COLUMN audio_key_b TEXT;
--> statement-breakpoint
ALTER TABLE judges ADD COLUMN region TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE comments ADD COLUMN author_region TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE rounds ADD COLUMN audio_key_a TEXT;
--> statement-breakpoint
ALTER TABLE rounds ADD COLUMN audio_key_b TEXT;
