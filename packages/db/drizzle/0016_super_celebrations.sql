CREATE TABLE `super_celebrations` (
	`id` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`player_id` text NOT NULL,
	`partner_id` text,
	`prompt` text NOT NULL,
	`status` text NOT NULL,
	`error` text,
	`operation` text,
	`video_path` text,
	`duration_ms` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`partner_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE set null
);
