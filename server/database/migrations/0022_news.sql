CREATE TABLE `news` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`content` text NOT NULL,
	`author` text,
	`has_image` integer DEFAULT false NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`github_release_id` text,
	`github_url` text,
	`github_author_id` text,
	`github_author_login` text,
	`github_author_url` text,
	`created_at` integer DEFAULT (strftime('%s', 'now')) NOT NULL,
	`updated_at` integer DEFAULT (strftime('%s', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `news_github_release_id_unique` ON `news` (`github_release_id`);