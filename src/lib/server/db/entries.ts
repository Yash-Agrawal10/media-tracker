import { and, desc, eq, getTableColumns, inArray } from 'drizzle-orm';
import { db } from './client';
import { entries, works, type Entry, type EntryFields, type Work } from './schema';
import type { Source, Status } from '#lib/domain.ts';

/** An entry together with the work it's about. */
export type EntryWithWork = Entry & { work: Work };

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

export function findEntryForWork(source: Source, externalId: string): Entry | undefined {
	return db
		.select(getTableColumns(entries))
		.from(entries)
		.innerJoin(works, eq(entries.workId, works.id))
		.where(and(eq(works.source, source), eq(works.externalId, externalId)))
		.get();
}

/** Maps each external ID that's in the library to its entry's status. */
export function findStatuses(source: Source, externalIds: string[]): Map<string, Status> {
	const rows = db
		.select({ externalId: works.externalId, status: entries.status })
		.from(entries)
		.innerJoin(works, eq(entries.workId, works.id))
		.where(and(eq(works.source, source), inArray(works.externalId, externalIds)))
		.all();
	return new Map(rows.map((row) => [row.externalId, row.status]));
}

/** Each entry with the work it's about, newest first. */
export function listEntriesWithWorks(): EntryWithWork[] {
	return db
		.select({ ...getTableColumns(entries), work: getTableColumns(works) })
		.from(entries)
		.innerJoin(works, eq(entries.workId, works.id))
		.orderBy(desc(entries.createdAt))
		.all();
}
