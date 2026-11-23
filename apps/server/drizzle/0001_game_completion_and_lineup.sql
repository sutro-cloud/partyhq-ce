ALTER TABLE `games` ADD `completed` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `games` ADD `participants` text;--> statement-breakpoint
UPDATE `games` SET `completed` = true WHERE `id` IN (SELECT DISTINCT `game_id` FROM `results`);
