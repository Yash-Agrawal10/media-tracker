import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from './client';
import {
	deleteEntry,
	findEntries,
	findEntry,
	insertEntry,
	listEntries,
	updateEntry
} from './entries';
import type { EntryFields } from './schema';
import { entries } from './schema';
import { storeEntry, storeWork, useTestDatabase } from './test-helpers';

vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
useTestDatabase();

afterEach(() => {
	vi.useRealTimers();
});

const planned: EntryFields = { status: 'planned', rating: null, finished: null, notes: null };
const finished: EntryFields = {
	status: 'finished',
	rating: 'loved',
	finished: '2024-03',
	notes: 'Great'
};

// Timestamps come from the clock, so tests that compare them set it explicitly.
function setTime(iso: string): void {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date(iso));
}

// testWork's default identity, for addressing its entry.
const work = ['musicbrainz', 'work-1'] as const;

describe('insertEntry', () => {
	it('adds the entry for the work and returns its ID', () => {
		const workId = storeWork();
		const id = insertEntry(...work, finished);

		expect(db.select().from(entries).all()).toEqual([
			expect.objectContaining({ ...finished, id, workId })
		]);
	});

	it('returns undefined for a work that is already tracked, keeping the first entry', () => {
		storeWork();
		insertEntry(...work, planned);

		expect(insertEntry(...work, finished)).toBeUndefined();
		expect(db.select().from(entries).all()).toEqual([expect.objectContaining(planned)]);
	});

	it('throws for a work that is not stored', () => {
		expect(() => insertEntry(...work, planned)).toThrow();
	});
});

describe('findEntry', () => {
	it('finds the entry by the work’s source and external ID, with the work', () => {
		const workId = storeWork({ externalId: 'kid-a' });
		const id = storeEntry(finished, { externalId: 'kid-a' });

		expect(findEntry('musicbrainz', 'kid-a')).toEqual({
			id,
			workId,
			...finished,
			createdAt: expect.any(String),
			updatedAt: expect.any(String),
			work: expect.objectContaining({ id: workId, externalId: 'kid-a' })
		});
	});

	it('returns undefined when the work is stored but not tracked', () => {
		storeWork({ externalId: 'kid-a' });
		expect(findEntry('musicbrainz', 'kid-a')).toBeUndefined();
	});

	it('returns undefined when the work is not stored', () => {
		expect(findEntry('musicbrainz', 'missing')).toBeUndefined();
	});

	it('returns only the matching work’s entry', () => {
		storeEntry(planned, { externalId: 'a' });
		storeEntry(finished, { externalId: 'b' });

		expect(findEntry('musicbrainz', 'b')?.status).toBe('finished');
	});
});

describe('updateEntry', () => {
	it('replaces the work’s entry’s fields, reporting that it existed', () => {
		storeEntry(planned);
		expect(updateEntry(...work, finished)).toBe(true);

		expect(db.select().from(entries).get()).toEqual(expect.objectContaining(finished));
	});

	it('can clear optional fields', () => {
		storeEntry(finished);
		updateEntry(...work, planned);

		expect(db.select().from(entries).get()).toEqual(expect.objectContaining(planned));
	});

	it('bumps updatedAt but keeps createdAt', () => {
		setTime('2026-01-01T00:00:00.000Z');
		storeEntry(planned);

		setTime('2026-02-01T00:00:00.000Z');
		updateEntry(...work, finished);

		expect(db.select().from(entries).get()).toEqual(
			expect.objectContaining({
				createdAt: '2026-01-01T00:00:00.000Z',
				updatedAt: '2026-02-01T00:00:00.000Z'
			})
		);
	});

	it('reports a work that has no entry, or isn’t stored', () => {
		storeWork();
		expect(updateEntry(...work, finished)).toBe(false);
		expect(updateEntry('musicbrainz', 'missing', finished)).toBe(false);
	});

	it('changes only that work’s entry', () => {
		storeEntry(planned, { externalId: 'a' });
		storeEntry(planned, { externalId: 'b' });
		updateEntry('musicbrainz', 'b', finished);

		expect(findEntry('musicbrainz', 'a')?.status).toBe('planned');
		expect(findEntry('musicbrainz', 'b')?.status).toBe('finished');
	});
});

describe('deleteEntry', () => {
	it('removes the entry but keeps the work, reporting that it existed', () => {
		storeEntry(planned, { externalId: 'kid-a' });
		expect(deleteEntry('musicbrainz', 'kid-a')).toBe(true);

		expect(db.select().from(entries).all()).toEqual([]);
		expect(findEntry('musicbrainz', 'kid-a')).toBeUndefined();
	});

	it('reports a work that has no entry, or isn’t stored', () => {
		storeWork();
		expect(deleteEntry(...work)).toBe(false);
		expect(deleteEntry('musicbrainz', 'missing')).toBe(false);
	});
});

describe('findEntries', () => {
	const externalIds = (found: { work: { externalId: string } }[]) =>
		found.map((e) => e.work.externalId).sort();

	it('returns each tracked work’s entry, with the work', () => {
		const a = storeEntry(planned, { externalId: 'a' });
		storeEntry(finished, { externalId: 'b' });

		const found = findEntries('musicbrainz', ['a', 'b']);
		expect(externalIds(found)).toEqual(['a', 'b']);
		expect(found.find((e) => e.work.externalId === 'a')).toEqual(
			listEntries().find((e) => e.id === a)
		);
	});

	it('leaves out works that are untracked, unstored or not asked for', () => {
		storeEntry(planned, { externalId: 'tracked' });
		storeWork({ externalId: 'stored' });
		storeEntry(planned, { externalId: 'other' });

		const found = findEntries('musicbrainz', ['tracked', 'stored', 'missing']);
		expect(externalIds(found)).toEqual(['tracked']);
	});

	it('matches only the given source', () => {
		storeEntry(planned, { medium: 'book', source: 'openlibrary', externalId: 'a' });
		expect(findEntries('musicbrainz', ['a'])).toEqual([]);
	});

	it('handles an empty list', () => {
		storeEntry(planned);
		expect(findEntries('musicbrainz', [])).toEqual([]);
	});
});

describe('listEntries', () => {
	it('returns nothing when nothing is tracked', () => {
		storeWork();
		expect(listEntries()).toEqual([]);
	});

	it('includes the work each entry is about', () => {
		const coverUrl = 'https://example.com/kid-a.jpg';
		const workId = storeWork({ externalId: 'kid-a', title: 'Kid A', coverUrl });
		const id = storeEntry(finished, { externalId: 'kid-a', title: 'Kid A', coverUrl });

		expect(listEntries()).toEqual([
			{
				id,
				workId,
				...finished,
				createdAt: expect.any(String),
				updatedAt: expect.any(String),
				work: {
					id: workId,
					medium: 'album',
					source: 'musicbrainz',
					externalId: 'kid-a',
					title: 'Kid A',
					properties: { artist: [{ id: 'artist-1', name: 'Radiohead' }] },
					released: '2000',
					coverUrl,
					createdAt: expect.any(String),
					updatedAt: expect.any(String)
				}
			}
		]);
	});

	it('lists the newest entries first', () => {
		setTime('2026-01-01T00:00:00.000Z');
		storeEntry(planned, { externalId: 'first', title: 'First' });
		setTime('2026-01-02T00:00:00.000Z');
		storeEntry(planned, { externalId: 'second', title: 'Second' });
		setTime('2026-01-03T00:00:00.000Z');
		storeEntry(planned, { externalId: 'third', title: 'Third' });

		expect(listEntries().map((e) => e.work.title)).toEqual(['Third', 'Second', 'First']);
	});
});
