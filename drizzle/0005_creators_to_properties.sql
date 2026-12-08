ALTER TABLE `works` RENAME COLUMN "creators" TO "properties";--> statement-breakpoint
-- Hand-added: creators were a list, and become a credit property named by the
-- work's medium, e.g. [{"id":…,"name":…}] becomes {"artist":[{"id":…,"name":…}]}.
UPDATE `works` SET `properties` = json_object(
	CASE `medium` WHEN 'album' THEN 'artist' WHEN 'book' THEN 'author' END,
	json(`properties`)
);
