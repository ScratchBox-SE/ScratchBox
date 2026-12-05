CREATE TABLE `box_invites` (
	`box_id` text NOT NULL,
	`user` text NOT NULL,
	`invited_by` text NOT NULL,
	`created_at` integer DEFAULT (strftime('%s', 'now')) NOT NULL,
	PRIMARY KEY(`box_id`, `user`),
	FOREIGN KEY (`box_id`) REFERENCES `boxes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `box_members` (
	`box_id` text NOT NULL,
	`user` text NOT NULL,
	`role` text DEFAULT 'member' NOT NULL,
	`added_at` integer DEFAULT (strftime('%s', 'now')) NOT NULL,
	PRIMARY KEY(`box_id`, `user`),
	FOREIGN KEY (`box_id`) REFERENCES `boxes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `box_projects` (
	`box_id` text NOT NULL,
	`project_id` text NOT NULL,
	`added_by` text NOT NULL,
	`added_at` integer DEFAULT (strftime('%s', 'now')) NOT NULL,
	PRIMARY KEY(`box_id`, `project_id`),
	FOREIGN KEY (`box_id`) REFERENCES `boxes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `boxes` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`type` text NOT NULL,
	`owner` text NOT NULL,
	`created_at` integer DEFAULT (strftime('%s', 'now')) NOT NULL
);
