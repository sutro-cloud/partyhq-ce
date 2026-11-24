PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_super_celebrations` (
	`id` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`player_id` text NOT NULL,
	`cast` text NOT NULL,
	`prompt` text NOT NULL,
	`status` text NOT NULL,
	`error` text,
	`operation` text,
	`video_path` text,
	`duration_ms` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_super_celebrations`("id", "room_id", "player_id", "cast", "prompt", "status", "error", "operation", "video_path", "duration_ms", "created_at") SELECT "id", "room_id", "player_id", CASE WHEN "partner_id" IS NULL THEN json_array("player_id") ELSE json_array("player_id", "partner_id") END, "prompt", "status", "error", "operation", "video_path", "duration_ms", "created_at" FROM `super_celebrations`;--> statement-breakpoint
DROP TABLE `super_celebrations`;--> statement-breakpoint
ALTER TABLE `__new_super_celebrations` RENAME TO `super_celebrations`;--> statement-breakpoint
PRAGMA foreign_keys=ON;