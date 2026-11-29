import { and, eq } from 'drizzle-orm';
import { db } from './client';
import type { Source, Work } from '#lib/domain.ts';
import { works } from './schema';

export function findWorkId(source: Source, externalId: string): number | undefined {
	const row = db
		.select({ id: works.id })
		.from(works)
		.where(and(eq(works.source, source), eq(works.externalId, externalId)))
		.get();
	return row?.id;
}

/** Does nothing if the work is already stored */
export function insertWork(work: Work): void {
	db.insert(works)
		.values(work)
		.onConflictDoNothing({ target: [works.source, works.externalId] })
		.run();
}
