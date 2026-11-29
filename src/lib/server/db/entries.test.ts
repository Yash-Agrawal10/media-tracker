import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from './client';
import {
	deleteEntry,
	findEntryForWork,
	findStatuses,
	insertEntry,
	listEntries,
	updateEntry
} from './entries';
import type { Entry } from '#lib/domain.ts';
import { entries } from './schema';
import { storeWork, useTestDatabase } from './test-helpers';

vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
useTestDatabase();

afterEach(() => {
	vi.useRealTimers();
});

const planned: Entry = { status: 'planned', rating: null, date: null, notes: null };
const finished: Entry = { status: 'finished', rating: 'loved', date: '2024-03', notes: 'Great' };

// Timestamps come from the clock, so tests that compare them set it explicitly.
function setTime(iso: string): void {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date(iso));
}

// Adds an entry that the test expects to succeed, and returns its ID.
function addEntry(workId: number, entry: Entry = planned): number {
	const result = insertEntry(workId, entry);
	if (!result.ok) throw new Error(`Expected insert to succeed, got ${result.reason}`);
	return result.id;
}

describe('insertEntry', () => {
	it('stores the entry and returns its ID', () => {
		const workId = storeWork();
		const id = addEntry(workId, finished);

		expect(db.select().from(entries).all()).toEqual([
			expect.objectContaining({ ...finished, id, workId })
		]);
	});

	it('reports a work that is already tracked', () => {
		const workId = storeWork();
		addEntry(workId);

		expect(insertEntry(workId, finished)).toEqual({ ok: false, reason: 'already_tracked' });
		expect(db.select().from(entries).all()).toHaveLength(1);
	});
});

describe('findEntryForWork', () => {
	it('finds the entry by the work’s source and external ID', () => {
		const workId = storeWork({ externalId: 'kid-a' });
		const id = addEntry(workId, finished);

		expect(findEntryForWork('musicbrainz', 'kid-a')).toEqual(
			expect.objectContaining({ ...finished, id, workId })
		);
	});

	it('returns undefined when the work is stored but not tracked', () => {
		storeWork({ externalId: 'kid-a' });
		expect(findEntryForWork('musicbrainz', 'kid-a')).toBeUndefined();
	});

	it('returns undefined when the work is not stored', () => {
		expect(findEntryForWork('musicbrainz', 'missing')).toBeUndefined();
	});

	it('returns only the matching work’s entry', () => {
		addEntry(storeWork({ externalId: 'a' }), planned);
		addEntry(storeWork({ externalId: 'b' }), finished);

		expect(findEntryForWork('musicbrainz', 'b')?.status).toBe('finished');
	});
});

describe('updateEntry', () => {
	it('replaces the entry’s fields', () => {
		const id = addEntry(storeWork(), planned);
		updateEntry(id, finished);

		expect(db.select().from(entries).get()).toEqual(expect.objectContaining(finished));
	});

	it('can clear optional fields', () => {
		const id = addEntry(storeWork(), finished);
		updateEntry(id, planned);

		expect(db.select().from(entries).get()).toEqual(expect.objectContaining(planned));
	});

	it('bumps updatedAt but keeps createdAt', () => {
		setTime('2026-01-01T00:00:00.000Z');
		const id = addEntry(storeWork());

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
		deleteEntry(addEntry(workId));

		expect(db.select().from(entries).all()).toEqual([]);
		expect(findEntryForWork('musicbrainz', 'kid-a')).toBeUndefined();
	});

	it('throws for an entry that does not exist', () => {
		expect(() => deleteEntry(9999)).toThrow('Entry 9999 not found');
	});
});

describe('findStatuses', () => {
	it('returns the status of each tracked work', () => {
		addEntry(storeWork({ externalId: 'a' }), planned);
		addEntry(storeWork({ externalId: 'b' }), finished);

		expect(findStatuses('musicbrainz', ['a', 'b'])).toEqual(
			new Map([
				['a', 'planned'],
				['b', 'finished']
			])
		);
	});

	it('leaves out works that are untracked, unstored or not asked for', () => {
		addEntry(storeWork({ externalId: 'tracked' }));
		storeWork({ externalId: 'stored' });
		addEntry(storeWork({ externalId: 'other' }));

		expect(findStatuses('musicbrainz', ['tracked', 'stored', 'missing'])).toEqual(
			new Map([['tracked', 'planned']])
		);
	});

	it('matches only the given source', () => {
		addEntry(storeWork({ type: 'book', source: 'openlibrary', externalId: 'a' }));
		expect(findStatuses('musicbrainz', ['a'])).toEqual(new Map());
	});

	it('handles an empty list', () => {
		addEntry(storeWork());
		expect(findStatuses('musicbrainz', [])).toEqual(new Map());
	});
});

describe('listEntries', () => {
	it('returns nothing when nothing is tracked', () => {
		storeWork();
		expect(listEntries()).toEqual([]);
	});

	it('includes the work each entry is about', () => {
		const coverUrl = 'https://example.com/kid-a.jpg';
		const id = addEntry(storeWork({ externalId: 'kid-a', title: 'Kid A', coverUrl }), finished);

		expect(listEntries()).toEqual([
			{
				id,
				...finished,
				type: 'album',
				source: 'musicbrainz',
				externalId: 'kid-a',
				title: 'Kid A',
				creators: [{ id: 'artist-1', name: 'Radiohead' }],
				year: 2000,
				coverUrl
			}
		]);
	});

	it('lists the newest entries first', () => {
		setTime('2026-01-01T00:00:00.000Z');
		addEntry(storeWork({ externalId: 'first', title: 'First' }));
		setTime('2026-01-02T00:00:00.000Z');
		addEntry(storeWork({ externalId: 'second', title: 'Second' }));
		setTime('2026-01-03T00:00:00.000Z');
		addEntry(storeWork({ externalId: 'third', title: 'Third' }));

		expect(listEntries().map((e) => e.title)).toEqual(['Third', 'Second', 'First']);
	});
});
