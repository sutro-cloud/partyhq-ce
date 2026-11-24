ALTER TABLE `games` ADD `video_source` text;--> statement-breakpoint
ALTER TABLE `games` ADD `video_job` text DEFAULT 'idle' NOT NULL;--> statement-breakpoint
ALTER TABLE `games` ADD `video_job_error` text;