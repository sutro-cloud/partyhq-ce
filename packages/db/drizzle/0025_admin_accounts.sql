PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`name` text NOT NULL,
	`password_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	`last_login_at` integer NOT NULL
);
--> statement-breakpoint
-- Accounts now sign in with their username and a password. One that never set a username, or signs in with Google
-- only, can't: it goes, its rooms lose their owner, and everyone signs in again on the new sign-in page.
INSERT INTO `__new_accounts`("id", "username", "name", "password_hash", "created_at", "last_login_at") SELECT "id", "username", coalesce("name", "username"), "password_hash", "created_at", "last_login_at" FROM `accounts` WHERE "username" IS NOT NULL AND "password_hash" IS NOT NULL;--> statement-breakpoint
UPDATE `rooms` SET `owner_account_id` = NULL WHERE `owner_account_id` NOT IN (SELECT `id` FROM `__new_accounts`);--> statement-breakpoint
UPDATE `players` SET `account_id` = NULL WHERE `account_id` NOT IN (SELECT `id` FROM `__new_accounts`);--> statement-breakpoint
DELETE FROM `account_sessions`;--> statement-breakpoint
DROP TABLE `accounts`;--> statement-breakpoint
ALTER TABLE `__new_accounts` RENAME TO `accounts`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_username_unique` ON `accounts` (`username`);