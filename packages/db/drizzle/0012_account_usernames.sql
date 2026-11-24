ALTER TABLE `accounts` ADD `username` text;--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_username_unique` ON `accounts` (`username`);