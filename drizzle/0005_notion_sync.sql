CREATE TABLE `notion_links` (
	`page_id` text PRIMARY KEY NOT NULL,
	`task_id` integer,
	`base` text NOT NULL,
	`seen_assignee` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notion_links_task_id_unique` ON `notion_links` (`task_id`);--> statement-breakpoint
ALTER TABLE `tasks` ADD `updated_at` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `external` integer DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE `tasks` SET `updated_at` = `created_at`;