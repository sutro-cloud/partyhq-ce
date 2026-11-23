ALTER TABLE `games` ADD `play_mode` text DEFAULT 'together' NOT NULL;--> statement-breakpoint
UPDATE `games` SET `play_mode` = 'turns' WHERE `game_type` = 'guess';
