import { and, eq } from 'drizzle-orm';
import { db } from './client';
import type { Source } from '#lib/domain.ts';
import { works, type WorkFields } from './schema';

export function findWorkId(source: Source, externalId: string): number | undefined {
	const row = db
		.select({ id: works.id })
		.from(works)
		.where(and(eq(works.source, source), eq(works.externalId, externalId)))
		.get();
	return row?.id;
}

/** Returns the new work's ID. Throws if the work is already stored. */
export function insertWork(fields: WorkFields): number {
	const { id } = db.insert(works).values(fields).returning({ id: works.id }).get();
	return id;
}
