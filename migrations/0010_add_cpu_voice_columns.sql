ALTER TABLE matches ADD COLUMN cpu_audio_key text;
--> statement-breakpoint
ALTER TABLE matches ADD COLUMN cpu_audio_dur_ms integer DEFAULT 0 NOT NULL;
