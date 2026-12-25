ALTER TABLE players ADD COLUMN secret_hash text NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE server_secrets (
  key text PRIMARY KEY,
  value text NOT NULL
);
