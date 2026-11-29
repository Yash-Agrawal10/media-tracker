// Shared setup for tests that touch the database. Not a test file itself.
//
// Each test file using this must first point the database at memory:
//   vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
// Vitest gives every test file its own modules, so each file gets a fresh database.

import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { beforeAll, beforeEach } from 'vitest';
import { db } from './client';
import { entries, works } from './schema';
import type { Work } from '#lib/domain.ts';
import { findWorkId, insertWork } from './works';

/** Builds the real schema from our migrations, and empties the tables before each test. */
export function useTestDatabase(): void {
	beforeAll(() => {
		// Guards against wiping the real database if the mock above is missing.
		if (db.$client.name !== ':memory:') throw new Error('Tests must use an in-memory database');
		migrate(db, { migrationsFolder: 'drizzle' });
	});

	beforeEach(() => {
		db.delete(entries).run();
		db.delete(works).run();
	});
}

export function testWork(overrides: Partial<Work> = {}): Work {
	return {
		type: 'album',
		source: 'musicbrainz',
		externalId: 'work-1',
		title: 'Kid A',
		creators: [{ id: 'artist-1', name: 'Radiohead' }],
		year: 2000,
		coverUrl: null,
		...overrides
	};
}

/** Stores a work and returns its database ID. */
export function storeWork(overrides: Partial<Work> = {}): number {
	const work = testWork(overrides);
	insertWork(work);
	const id = findWorkId(work.source, work.externalId);
	if (id === undefined) throw new Error('Test work was not stored');
	return id;
}
