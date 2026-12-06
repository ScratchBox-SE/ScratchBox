CREATE TABLE `news_tags` (
	`news_id` integer NOT NULL,
	`tag` text NOT NULL,
	PRIMARY KEY(`news_id`, `tag`),
	FOREIGN KEY (`news_id`) REFERENCES `news`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `news_tags` (`news_id`, `tag`) SELECT `id`, 'Update' FROM `news` WHERE `source` = 'github';
