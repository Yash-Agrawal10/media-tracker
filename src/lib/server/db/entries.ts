import { and, desc, eq, getTableColumns, inArray } from 'drizzle-orm';
import { db } from './client';
import { entries, works, type Entry, type EntryFields, type Work } from './schema';
import type { Source } from '#lib/domain.ts';

/** An entry together with the work it's about. Every entry read returns these. */
export type EntryWithWork = Entry & { work: Work };
/** What to select for an `EntryWithWork`, joining entries to works. */
const entryWithWork = { ...getTableColumns(entries), work: getTableColumns(works) };

/** Returns the new entry's ID. Throws if the work already has an entry. */
export function insertEntry(workId: number, fields: EntryFields): number {
	const { id } = db
		.insert(entries)
		.values({ ...fields, workId })
		.returning({ id: entries.id })
		.get();
	return id;
}

/** Throws if there's no such entry */
export function updateEntry(id: number, fields: EntryFields): void {
	const { changes } = db.update(entries).set(fields).where(eq(entries.id, id)).run();
	if (changes === 0) throw new Error(`Entry ${id} not found for update`);
}

/** Throws if there's no such entry */
export function deleteEntry(id: number): void {
	const { changes } = db.delete(entries).where(eq(entries.id, id)).run();
	if (changes === 0) throw new Error(`Entry ${id} not found for delete`);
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
