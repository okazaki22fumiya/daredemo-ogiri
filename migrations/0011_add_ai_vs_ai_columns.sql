ALTER TABLE matches ADD COLUMN cpu_answer_a text;
--> statement-breakpoint
ALTER TABLE matches ADD COLUMN cpu_audio_key_a text;
--> statement-breakpoint
ALTER TABLE matches ADD COLUMN cpu_audio_dur_a_ms integer DEFAULT 0 NOT NULL;
