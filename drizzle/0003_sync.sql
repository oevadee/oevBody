CREATE TABLE `sync_row` (
	`kind` text NOT NULL,
	`id` text NOT NULL,
	`local_id` integer,
	`fields` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`is_waiting` integer NOT NULL,
	PRIMARY KEY(`kind`, `id`)
);
--> statement-breakpoint
CREATE INDEX `sync_row_local_idx` ON `sync_row` (`kind`,`local_id`);--> statement-breakpoint
CREATE TABLE `sync_state` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
