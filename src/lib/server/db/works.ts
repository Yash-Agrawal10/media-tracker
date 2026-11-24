import { and, eq } from 'drizzle-orm';
import { db } from './client';
import { sources, works } from './schema';

export type WorkInput = Omit<typeof works.$inferInsert, 'id' | 'createdAt' | 'updatedAt'>;
export type Source = (typeof sources)[number];

export function findWorkId(source: Source, externalId: string): number | undefined {
	const row = db
		.select({ id: works.id })
		.from(works)
		.where(and(eq(works.source, source), eq(works.externalId, externalId)))
		.get();
	return row?.id;
}

// Does nothing if the work is already stored
export function insertWork(work: WorkInput): void {
	db.insert(works)
		.values(work)
		.onConflictDoNothing({ target: [works.source, works.externalId] })
		.run();
}
