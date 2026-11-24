-- Every party now lives in a room. What was here becomes the room "rc2026". The tables that gain
-- a room are rebuilt, as SQLite cannot add a required column that references another table.
-- openDb runs migrations with foreign keys off, so dropping a table does not cascade.
CREATE TABLE `rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rooms_name_unique` ON `rooms` (`name`);--> statement-breakpoint
INSERT INTO `rooms` (`id`, `name`, `created_at`) VALUES ('4f055169-06e7-4393-82ab-f59f8fce9ba7', 'rc2026', CAST(unixepoch('subsec') * 1000 AS integer));--> statement-breakpoint
CREATE TABLE `__new_teams` (
	`id` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`emoji` text NOT NULL,
	`sort_order` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_teams` (`id`, `room_id`, `name`, `color`, `emoji`, `sort_order`, `created_at`)
	SELECT `id`, '4f055169-06e7-4393-82ab-f59f8fce9ba7', `name`, `color`, `emoji`, `sort_order`, `created_at` FROM `teams`;--> statement-breakpoint
DROP TABLE `teams`;--> statement-breakpoint
ALTER TABLE `__new_teams` RENAME TO `teams`;--> statement-breakpoint
CREATE TABLE `__new_players` (
	`id` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`name` text NOT NULL,
	`username` text NOT NULL,
	`pin_hash` text NOT NULL,
	`role` text NOT NULL,
	`team_id` text,
	`photo_path` text,
	`avatar_path` text,
	`avatar_job_status` text DEFAULT 'idle' NOT NULL,
	`avatar_job_error` text,
	`reaction_faces` text DEFAULT '{}' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_players` (`id`, `room_id`, `name`, `username`, `pin_hash`, `role`, `team_id`, `photo_path`, `avatar_path`, `avatar_job_status`, `avatar_job_error`, `reaction_faces`, `created_at`)
	SELECT `id`, '4f055169-06e7-4393-82ab-f59f8fce9ba7', `name`, `username`, `pin_hash`, `role`, `team_id`, `photo_path`, `avatar_path`, `avatar_job_status`, `avatar_job_error`, `reaction_faces`, `created_at` FROM `players`;--> statement-breakpoint
DROP TABLE `players`;--> statement-breakpoint
ALTER TABLE `__new_players` RENAME TO `players`;--> statement-breakpoint
CREATE UNIQUE INDEX `players_room_username_unique` ON `players` (`room_id`,`username`);--> statement-breakpoint
CREATE TABLE `__new_games` (
	`id` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`name` text NOT NULL,
	`emoji` text DEFAULT '🏆' NOT NULL,
	`tagline` text NOT NULL,
	`instructions` text NOT NULL,
	`game_type` text DEFAULT 'countdown' NOT NULL,
	`play_mode` text DEFAULT 'together' NOT NULL,
	`duration_sec` integer NOT NULL,
	`ranking` text DEFAULT 'first-wins' NOT NULL,
	`words` text DEFAULT '[]' NOT NULL,
	`scene` text NOT NULL,
	`video_kind` text DEFAULT 'none' NOT NULL,
	`video_ref` text,
	`video_source` text,
	`video_job` text DEFAULT 'idle' NOT NULL,
	`video_job_error` text,
	`music_path` text,
	`music_name` text,
	`music_youtube_id` text,
	`no_music` integer DEFAULT false NOT NULL,
	`sort_order` integer NOT NULL,
	`completed` integer DEFAULT false NOT NULL,
	`participants` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_games` (`id`, `room_id`, `name`, `emoji`, `tagline`, `instructions`, `game_type`, `play_mode`, `duration_sec`, `ranking`, `words`, `scene`, `video_kind`, `video_ref`, `video_source`, `video_job`, `video_job_error`, `music_path`, `music_name`, `music_youtube_id`, `no_music`, `sort_order`, `completed`, `participants`, `created_at`)
	SELECT `id`, '4f055169-06e7-4393-82ab-f59f8fce9ba7', `name`, `emoji`, `tagline`, `instructions`, `game_type`, `play_mode`, `duration_sec`, `ranking`, `words`, `scene`, `video_kind`, `video_ref`, `video_source`, `video_job`, `video_job_error`, `music_path`, `music_name`, `music_youtube_id`, `no_music`, `sort_order`, `completed`, `participants`, `created_at` FROM `games`;--> statement-breakpoint
DROP TABLE `games`;--> statement-breakpoint
ALTER TABLE `__new_games` RENAME TO `games`;--> statement-breakpoint
CREATE TABLE `__new_kv` (
	`room_id` text NOT NULL,
	`key` text NOT NULL,
	`value` text NOT NULL,
	PRIMARY KEY(`room_id`, `key`),
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_kv` (`room_id`, `key`, `value`) SELECT '4f055169-06e7-4393-82ab-f59f8fce9ba7', `key`, `value` FROM `kv`;--> statement-breakpoint
DROP TABLE `kv`;--> statement-breakpoint
ALTER TABLE `__new_kv` RENAME TO `kv`;
