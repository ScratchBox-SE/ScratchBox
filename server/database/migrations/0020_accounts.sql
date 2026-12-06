CREATE TABLE `auth_identities` (
	`provider` text NOT NULL,
	`external_id` text NOT NULL,
	`user` text NOT NULL,
	`created_at` integer DEFAULT (strftime('%s', 'now')) NOT NULL,
	PRIMARY KEY(`provider`, `external_id`),
	FOREIGN KEY (`user`) REFERENCES `users`(`username`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `users` (
	`username` text PRIMARY KEY NOT NULL,
	`username_key` text NOT NULL,
	`password_hash` text,
	`created_at` integer DEFAULT (strftime('%s', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_key_unique` ON `users` (`username_key`);
--> statement-breakpoint
ALTER TABLE `auth_tokens` ADD `link_user` text;
--> statement-breakpoint
INSERT OR IGNORE INTO `users` (`username`, `username_key`)
SELECT name, lower(name) FROM (
	SELECT `user` AS name FROM `projects`
	UNION SELECT `user` FROM `project_likes`
	UNION SELECT `user` FROM `project_comments`
	UNION SELECT `user` FROM `user_roles`
	UNION SELECT `owner` FROM `boxes`
	UNION SELECT `user` FROM `box_members`
	UNION SELECT `user` FROM `box_invites`
	UNION SELECT `reporter` FROM `reports`
) WHERE name IS NOT NULL AND name != '';
--> statement-breakpoint
INSERT OR IGNORE INTO `auth_identities` (`provider`, `external_id`, `user`)
SELECT 'scratch', `username_key`, `username` FROM `users`;
