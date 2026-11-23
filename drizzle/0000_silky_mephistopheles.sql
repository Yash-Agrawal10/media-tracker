CREATE TABLE `entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`work_id` integer NOT NULL,
	`status` text NOT NULL,
	`date` text,
	`rating` text,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`work_id`) REFERENCES `works`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "entries_status" CHECK("entries"."status" in ('planned', 'in_progress', 'finished', 'dropped')),
	CONSTRAINT "entries_rating" CHECK("entries"."rating" in ('loved', 'liked', 'fine', 'disliked')),
	CONSTRAINT "entries_date" CHECK("entries"."date" glob '[0-9][0-9][0-9][0-9]'
				or "entries"."date" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
				or "entries"."date" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `entries_work_id_unique` ON `entries` (`work_id`);--> statement-breakpoint
CREATE TABLE `works` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`source` text NOT NULL,
	`external_id` text NOT NULL,
	`title` text NOT NULL,
	`creators` text NOT NULL,
	`year` integer,
	`cover_url` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "works_type" CHECK("works"."type" in ('album', 'book', 'anime')),
	CONSTRAINT "works_source" CHECK("works"."source" in ('musicbrainz', 'openlibrary', 'tmdb'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `works_source_external_id` ON `works` (`source`,`external_id`);