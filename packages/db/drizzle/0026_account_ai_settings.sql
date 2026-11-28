ALTER TABLE `accounts` ADD `openai_api_key` text;--> statement-breakpoint
ALTER TABLE `accounts` ADD `gemini_api_key` text;--> statement-breakpoint
ALTER TABLE `accounts` ADD `ai_models` text DEFAULT '{}' NOT NULL;