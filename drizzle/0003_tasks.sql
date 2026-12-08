CREATE TABLE `tasks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`due` text,
	`assignee` text NOT NULL,
	`recurrence` text,
	`link` text,
	`done_at` text,
	`created_at` text NOT NULL
);
