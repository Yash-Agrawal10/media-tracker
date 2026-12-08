PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`work_id` integer NOT NULL,
	`status` text NOT NULL,
	`finished` text,
	`rating` text,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`work_id`) REFERENCES `works`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "entries_status" CHECK("__new_entries"."status" in ('planned', 'in_progress', 'finished', 'dropped')),
	CONSTRAINT "entries_rating" CHECK("__new_entries"."rating" in ('loved', 'liked', 'fine', 'disliked')),
	CONSTRAINT "entries_finished" CHECK("__new_entries"."finished" glob '[0-9][0-9][0-9][0-9]'
		or ("__new_entries"."finished" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
			and date("__new_entries"."finished" || '-01') is "__new_entries"."finished" || '-01')
		or ("__new_entries"."finished" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
			and date("__new_entries"."finished") is "__new_entries"."finished")),
	CONSTRAINT "entries_finished_status" CHECK("__new_entries"."status" = 'finished' or "__new_entries"."finished" is null)
);
--> statement-breakpoint
-- Hand-fixed: drizzle selected "finished", but the old table still calls it "date".
INSERT INTO `__new_entries`("id", "work_id", "status", "finished", "rating", "notes", "created_at", "updated_at") SELECT "id", "work_id", "status", "date", "rating", "notes", "created_at", "updated_at" FROM `entries`;--> statement-breakpoint
DROP TABLE `entries`;--> statement-breakpoint
ALTER TABLE `__new_entries` RENAME TO `entries`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `entries_work_id_unique` ON `entries` (`work_id`);