import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from './client';
import {
	deleteEntry,
	findEntryForWork,
	findStatuses,
	insertEntry,
	listEntriesWithWorks,
	updateEntry
} from './entries';
import type { EntryFields } from './schema';
import { entries } from './schema';
import { storeWork, useTestDatabase } from './test-helpers';

vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
useTestDatabase();

afterEach(() => {
	vi.useRealTimers();
});

const planned: EntryFields = { status: 'planned', rating: null, date: null, notes: null };
const finished: EntryFields = { status: 'finished', rating: 'loved', date: '2024-03', notes: 'Great' };

// Timestamps come from the clock, so tests that compare them set it explicitly.
function setTime(iso: string): void {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date(iso));
}

describe('insertEntry', () => {
	it('stores the entry and returns its ID', () => {
		const workId = storeWork();
		const id = insertEntry(workId, finished);

		expect(db.select().from(entries).all()).toEqual([
			expect.objectContaining({ ...finished, id, workId })
		]);
	});

	it('throws for a work that is already tracked, keeping the first entry', () => {
		const workId = storeWork();
		insertEntry(workId, planned);

		expect(() => insertEntry(workId, finished)).toThrow();
		expect(db.select().from(entries).all()).toEqual([expect.objectContaining(planned)]);
	});
});

describe('findEntryForWork', () => {
	it('finds the entry by the work’s source and external ID', () => {
		const workId = storeWork({ externalId: 'kid-a' });
		const id = insertEntry(workId, finished);

		expect(findEntryForWork('musicbrainz', 'kid-a')).toEqual({
			id,
			workId,
			...finished,
			createdAt: expect.any(String),
			updatedAt: expect.any(String)
		});
	});

	it('returns undefined when the work is stored but not tracked', () => {
		storeWork({ externalId: 'kid-a' });
		expect(findEntryForWork('musicbrainz', 'kid-a')).toBeUndefined();
	});

	it('returns undefined when the work is not stored', () => {
		expect(findEntryForWork('musicbrainz', 'missing')).toBeUndefined();
	});

	it('returns only the matching work’s entry', () => {
		insertEntry(storeWork({ externalId: 'a' }), planned);
		insertEntry(storeWork({ externalId: 'b' }), finished);

		expect(findEntryForWork('musicbrainz', 'b')?.status).toBe('finished');
	});
});

describe('updateEntry', () => {
	it('replaces the entry’s fields', () => {
		const id = insertEntry(storeWork(), planned);
		updateEntry(id, finished);

		expect(db.select().from(entries).get()).toEqual(expect.objectContaining(finished));
	});

	it('can clear optional fields', () => {
		const id = insertEntry(storeWork(), finished);
		updateEntry(id, planned);

		expect(db.select().from(entries).get()).toEqual(expect.objectContaining(planned));
	});

	it('bumps updatedAt but keeps createdAt', () => {
		setTime('2026-01-01T00:00:00.000Z');
		const id = insertEntry(storeWork(), planned);

		setTime('2026-02-01T00:00:00.000Z');
		updateEntry(id, finished);

		expect(db.select().from(entries).get()).toEqual(
			expect.objectContaining({
				createdAt: '2026-01-01T00:00:00.000Z',
				updatedAt: '2026-02-01T00:00:00.000Z'
			})
		);
	});

	it('throws for an entry that does not exist', () => {
		expect(() => updateEntry(9999, finished)).toThrow('Entry 9999 not found');
	});
});

describe('deleteEntry', () => {
	it('removes the entry but keeps the work', () => {
		const workId = storeWork({ externalId: 'kid-a' });
		deleteEntry(insertEntry(workId, planned));

		expect(db.select().from(entries).all()).toEqual([]);
		expect(findEntryForWork('musicbrainz', 'kid-a')).toBeUndefined();
	});

	it('throws for an entry that does not exist', () => {
		expect(() => deleteEntry(9999)).toThrow('Entry 9999 not found');
	});
});

describe('findStatuses', () => {
	it('returns the status of each tracked work', () => {
		insertEntry(storeWork({ externalId: 'a' }), planned);
		insertEntry(storeWork({ externalId: 'b' }), finished);

		expect(findStatuses('musicbrainz', ['a', 'b'])).toEqual(
			new Map([
				['a', 'planned'],
				['b', 'finished']
			])
		);
	});

	it('leaves out works that are untracked, unstored or not asked for', () => {
		insertEntry(storeWork({ externalId: 'tracked' }), planned);
		storeWork({ externalId: 'stored' });
		insertEntry(storeWork({ externalId: 'other' }), planned);

		expect(findStatuses('musicbrainz', ['tracked', 'stored', 'missing'])).toEqual(
			new Map([['tracked', 'planned']])
		);
	});

	it('matches only the given source', () => {
		insertEntry(storeWork({ type: 'book', source: 'openlibrary', externalId: 'a' }), planned);
		expect(findStatuses('musicbrainz', ['a'])).toEqual(new Map());
	});

	it('handles an empty list', () => {
		insertEntry(storeWork(), planned);
		expect(findStatuses('musicbrainz', [])).toEqual(new Map());
	});
});

describe('listEntriesWithWorks', () => {
	it('returns nothing when nothing is tracked', () => {
		storeWork();
		expect(listEntriesWithWorks()).toEqual([]);
	});

	it('includes the work each entry is about', () => {
		const coverUrl = 'https://example.com/kid-a.jpg';
		const workId = storeWork({ externalId: 'kid-a', title: 'Kid A', coverUrl });
		const id = insertEntry(workId, finished);

		expect(listEntriesWithWorks()).toEqual([
			{
				id,
				workId,
				...finished,
				createdAt: expect.any(String),
				updatedAt: expect.any(String),
				work: {
					id: workId,
					type: 'album',
					source: 'musicbrainz',
					externalId: 'kid-a',
					title: 'Kid A',
					creators: [{ id: 'artist-1', name: 'Radiohead' }],
					year: 2000,
					coverUrl,
					createdAt: expect.any(String),
					updatedAt: expect.any(String)
				}
			}
		]);
	});

	it('lists the newest entries first', () => {
		setTime('2026-01-01T00:00:00.000Z');
		insertEntry(storeWork({ externalId: 'first', title: 'First' }), planned);
		setTime('2026-01-02T00:00:00.000Z');
		insertEntry(storeWork({ externalId: 'second', title: 'Second' }), planned);
		setTime('2026-01-03T00:00:00.000Z');
		insertEntry(storeWork({ externalId: 'third', title: 'Third' }), planned);

		expect(listEntriesWithWorks().map((e) => e.work.title)).toEqual(['Third', 'Second', 'First']);
	});
});
