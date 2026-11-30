import { db } from './client';
import { works, type WorkFields } from './schema';

export function upsertWork(fields: WorkFields): number {
	const { id } = db
		.insert(works)
		.values(fields)
		.onConflictDoUpdate({ target: [works.source, works.externalId], set: fields })
		.returning({ id: works.id })
		.get();
	return id;
}
