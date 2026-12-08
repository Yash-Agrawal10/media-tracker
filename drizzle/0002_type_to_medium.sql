PRAGMA foreign_keys=OFF;--> statement-breakpoint
-- Hand-added: migrations run in a transaction, where SQLite ignores the pragma
-- above, so dropping `works` cascades to `entries`. Keep a copy to restore.
CREATE TABLE `__entries_backup` AS SELECT * FROM `entries`;--> statement-breakpoint
CREATE TABLE `__new_works` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`medium` text NOT NULL,
	`source` text NOT NULL,
	`external_id` text NOT NULL,
	`title` text NOT NULL,
	`creators` text NOT NULL,
	`year` integer,
	`cover_url` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "works_medium" CHECK("__new_works"."medium" in ('album', 'book')),
	CONSTRAINT "works_source" CHECK("__new_works"."source" in ('musicbrainz', 'openlibrary'))
);
--> statement-breakpoint
-- Hand-fixed: drizzle selected "medium", but the old table still calls it "type".
INSERT INTO `__new_works`("id", "medium", "source", "external_id", "title", "creators", "year", "cover_url", "created_at", "updated_at") SELECT "id", "type", "source", "external_id", "title", "creators", "year", "cover_url", "created_at", "updated_at" FROM `works`;--> statement-breakpoint
DROP TABLE `works`;--> statement-breakpoint
ALTER TABLE `__new_works` RENAME TO `works`;--> statement-breakpoint
INSERT INTO `entries` SELECT * FROM `__entries_backup`;--> statement-breakpoint
DROP TABLE `__entries_backup`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `works_source_external_id` ON `works` (`source`,`external_id`);
