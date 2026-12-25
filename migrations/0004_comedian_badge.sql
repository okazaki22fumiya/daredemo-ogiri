ALTER TABLE players ADD COLUMN is_comedian INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN comedian_verified INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE judges ADD COLUMN is_comedian INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE judges ADD COLUMN comedian_verified INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE comments ADD COLUMN author_is_comedian INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE comments ADD COLUMN author_comedian_verified INTEGER NOT NULL DEFAULT 0;
