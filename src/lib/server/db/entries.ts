import { and, desc, eq, getTableColumns, inArray } from 'drizzle-orm';
import { db } from './client';
import { entries, works } from './schema';
import type { Source, Status } from '#lib/domain.ts';

export type EntryInput = Omit<
	typeof entries.$inferInsert,
	'id' | 'workId' | 'createdAt' | 'updatedAt'
>;

export type InsertEntryResult =
	| { ok: true; id: number }
	| { ok: false; reason: 'already_tracked' };

export function insertEntry(workId: number, entry: EntryInput): InsertEntryResult {
	const existing = db
		.select({ id: entries.id })
		.from(entries)
		.where(eq(entries.workId, workId))
		.get();
	if (existing) return { ok: false, reason: 'already_tracked' };

	const { id } = db
		.insert(entries)
		.values({ ...entry, workId })
		.returning({ id: entries.id })
		.get();
	return { ok: true, id };
}

// Throws if there's no such entry
export function updateEntry(id: number, entry: EntryInput): void {
	const { changes } = db.update(entries).set(entry).where(eq(entries.id, id)).run();
	if (changes === 0) throw new Error(`Entry ${id} not found for update`);
}

// Throws if there's no such entry
export function deleteEntry(id: number): void {
	const { changes } = db.delete(entries).where(eq(entries.id, id)).run();
	if (changes === 0) throw new Error(`Entry ${id} not found for delete`);
}

export function findEntryForWork(source: Source, externalId: string) {
	return db
		.select(getTableColumns(entries))
		.from(entries)
		.innerJoin(works, eq(entries.workId, works.id))
		.where(and(eq(works.source, source), eq(works.externalId, externalId)))
		.get();
}

// Maps each external ID that's in the library to its entry's status.
export function findStatuses(source: Source, externalIds: string[]): Map<string, Status> {
	const rows = db
		.select({ externalId: works.externalId, status: entries.status })
		.from(entries)
		.innerJoin(works, eq(entries.workId, works.id))
		.where(and(eq(works.source, source), inArray(works.externalId, externalIds)))
		.all();
	return new Map(rows.map((row) => [row.externalId, row.status]));
}

// Each entry with the work it's about, newest first.
export function listEntries() {
	return db
		.select({
			id: entries.id,
			status: entries.status,
			date: entries.date,
			rating: entries.rating,
			notes: entries.notes,
			type: works.type,
			source: works.source,
			externalId: works.externalId,
			title: works.title,
			creators: works.creators,
			year: works.year,
			coverUrl: works.coverUrl
		})
		.from(entries)
		.innerJoin(works, eq(entries.workId, works.id))
		.orderBy(desc(entries.createdAt))
		.all();
}
