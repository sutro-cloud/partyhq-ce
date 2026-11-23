ALTER TABLE `games` ADD `game_type` text DEFAULT 'countdown' NOT NULL;--> statement-breakpoint
ALTER TABLE `games` ADD `ranking` text DEFAULT 'first-wins' NOT NULL;