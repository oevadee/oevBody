CREATE TABLE `plan_day` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`weekday` integer NOT NULL,
	`title` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `plan_day_weekday_unique` ON `plan_day` (`weekday`);--> statement-breakpoint
CREATE TABLE `plan_exercise` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`plan_day_id` integer NOT NULL,
	`position` integer NOT NULL,
	`name` text NOT NULL,
	`sets` integer NOT NULL,
	`reps` integer NOT NULL,
	`weight_kg` real,
	FOREIGN KEY (`plan_day_id`) REFERENCES `plan_day`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `plan_exercise_day_idx` ON `plan_exercise` (`plan_day_id`);--> statement-breakpoint
ALTER TABLE `workout_session` ADD `date` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `workout_session` ADD `title` text DEFAULT 'Workout' NOT NULL;