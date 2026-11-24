PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`google_sub` text,
	`password_hash` text,
	`email` text NOT NULL,
	`name` text,
	`username` text,
	`picture_url` text,
	`created_at` integer NOT NULL,
	`last_login_at` integer NOT NULL,
	CONSTRAINT "accounts_one_sign_in" CHECK((google_sub is null) <> (password_hash is null))
);
--> statement-breakpoint
INSERT INTO `__new_accounts`("id", "google_sub", "password_hash", "email", "name", "username", "picture_url", "created_at", "last_login_at") SELECT "id", "google_sub", "password_hash", "email", "name", "username", "picture_url", "created_at", "last_login_at" FROM `accounts`;--> statement-breakpoint
DROP TABLE `accounts`;--> statement-breakpoint
ALTER TABLE `__new_accounts` RENAME TO `accounts`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_google_sub_unique` ON `accounts` (`google_sub`);--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_username_unique` ON `accounts` (`username`);--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_password_email_unique` ON `accounts` (`email`) WHERE "accounts"."password_hash" is not null;