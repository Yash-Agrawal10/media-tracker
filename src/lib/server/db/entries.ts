import { eq } from 'drizzle-orm';
import { db } from './client';
import { entries } from './schema';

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
