// Shared setup for tests that touch the database. Not a test file itself.
//
// Each test file using this must first point the database at memory:
//   vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
// Vitest gives every test file its own modules, so each file gets a fresh database.

import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { beforeAll, beforeEach } from 'vitest';
import { db } from './client';
import { insertEntry } from './entries';
import { entries, works, type EntryFields, type WorkFields } from './schema';
import { upsertWork } from './works';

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

export function testWork(overrides: Partial<WorkFields> = {}): WorkFields {
	return {
		medium: 'album',
		source: 'musicbrainz',
		externalId: 'work-1',
		title: 'Kid A',
		properties: { artist: [{ id: 'artist-1', name: 'Radiohead' }] },
		released: '2000',
		coverUrl: null,
		...overrides
	};
}

/** Stores a work and returns its database ID. */
export function storeWork(overrides: Partial<WorkFields> = {}): number {
	return upsertWork(testWork(overrides));
}

/**
 * Stores a work (see `testWork`) and an entry for it, and returns the entry's ID.
 * Setup never expects the work to have an entry already.
 */
export function storeEntry(fields: EntryFields, workOverrides: Partial<WorkFields> = {}): number {
	const work = testWork(workOverrides);
	upsertWork(work);
	const id = insertEntry(work.source, work.externalId, fields);
	if (id === undefined) throw new Error(`Work ${work.externalId} already has an entry`);
	return id;
}
