CREATE TABLE `tiebreaks` (
	`id` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`game_id` text,
	`team_ids` text NOT NULL,
	`points` integer NOT NULL,
	`participants` text NOT NULL,
	`ranks` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE set null
);
