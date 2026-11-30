import { and, desc, eq, getTableColumns, inArray, sql } from 'drizzle-orm';
import { db } from './client';
import { entries, works, type Entry, type EntryFields, type Work } from './schema';
import type { Source } from '#lib/domain.ts';

/** An entry together with the work it's about. Every entry read returns these. */
export type EntryWithWork = Entry & { work: Work };
/** What to select for an `EntryWithWork`, joining entries to works. */
const entryWithWork = { ...getTableColumns(entries), work: getTableColumns(works) };

function workIdQuery(source: Source, externalId: string) {
	return db
		.select({ id: works.id })
		.from(works)
		.where(and(eq(works.source, source), eq(works.externalId, externalId)));
}

/**
 * Adds the entry for a stored work. Returns its ID, or undefined if the work
 * already has an entry. Throws if the work isn't stored.
 */
export function insertEntry(
	source: Source,
	externalId: string,
	fields: EntryFields
): number | undefined {
	return db
		.insert(entries)
		.values({ ...fields, workId: sql`(${workIdQuery(source, externalId)})` })
		.onConflictDoNothing({ target: entries.workId })
		.returning({ id: entries.id })
		.get()?.id;
}

/** Returns whether the work had an entry to update. */
export function updateEntry(source: Source, externalId: string, fields: EntryFields): boolean {
	return (
		db
			.update(entries)
			.set(fields)
			.where(inArray(entries.workId, workIdQuery(source, externalId)))
			.run().changes > 0
	);
}

/** Returns whether the work had an entry to delete. */
export function deleteEntry(source: Source, externalId: string): boolean {
	return (
		db
			.delete(entries)
			.where(inArray(entries.workId, workIdQuery(source, externalId)))
			.run().changes > 0
	);
}

/** The entry for the work, if it's in the library. */
export function findEntry(source: Source, externalId: string): EntryWithWork | undefined {
	return findEntries(source, [externalId])[0];
}

/** The entries for whichever of these works are in the library, in one query. */
export function findEntries(source: Source, externalIds: string[]): EntryWithWork[] {
	return db
		.select(entryWithWork)
		.from(entries)
		.innerJoin(works, eq(entries.workId, works.id))
		.where(and(eq(works.source, source), inArray(works.externalId, externalIds)))
		.all();
}

/** Every entry, newest first. */
export function listEntries(): EntryWithWork[] {
	return db
		.select(entryWithWork)
		.from(entries)
		.innerJoin(works, eq(entries.workId, works.id))
		.orderBy(desc(entries.createdAt))
		.all();
}
