import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureWork, lookupWork, searchWorks } from './catalog';
import { db } from './db/client';
import { works } from './db/schema';
import { storeWork, testWork, useTestDatabase } from './db/test-helpers';
import type { SourceClient } from './sources/types';

// The real source clients are replaced by fakes whose answers each test sets.
const { albums, books } = vi.hoisted(() => {
	const fakeClient = () => ({
		search: vi.fn<SourceClient['search']>(),
		lookup: vi.fn<SourceClient['lookup']>()
	});
	return { albums: fakeClient(), books: fakeClient() };
});
vi.mock('./sources/musicbrainz', () => ({ musicbrainz: albums }));
vi.mock('./sources/openlibrary', () => ({ openlibrary: books }));
vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
useTestDatabase();

beforeEach(() => {
	for (const fake of [albums, books]) {
		fake.search.mockReset();
		fake.lookup.mockReset();
	}
});

// The lookup cache lives for the whole file, so each test uses its own IDs to
// avoid seeing another test's cached results.

describe('searchWorks', () => {
	it('searches MusicBrainz for albums', async () => {
		albums.search.mockResolvedValue([]);
		await searchWorks('album', { title: 'kid a' });

		expect(albums.search).toHaveBeenCalledWith({ title: 'kid a' });
		expect(books.search).not.toHaveBeenCalled();
	});

	it('searches Open Library for books', async () => {
		books.search.mockResolvedValue([]);
		await searchWorks('book', { title: 'dune' });

		expect(books.search).toHaveBeenCalledWith({ title: 'dune' });
		expect(albums.search).not.toHaveBeenCalled();
	});
});

describe('lookupWork', () => {
	it('returns the source’s work', async () => {
		const work = testWork({ externalId: 'lookup-1' });
		albums.lookup.mockResolvedValue(work);

		expect(await lookupWork('musicbrainz', 'lookup-1')).toEqual(work);
		expect(albums.lookup).toHaveBeenCalledWith('lookup-1');
	});

	it('remembers the work, so a second lookup makes no request', async () => {
		albums.lookup.mockResolvedValue(testWork({ externalId: 'lookup-2' }));

		await lookupWork('musicbrainz', 'lookup-2');
		await lookupWork('musicbrainz', 'lookup-2');
		expect(albums.lookup).toHaveBeenCalledTimes(1);
	});

	it('shares one request between simultaneous lookups', async () => {
		albums.lookup.mockResolvedValue(testWork({ externalId: 'lookup-3' }));

		await Promise.all([lookupWork('musicbrainz', 'lookup-3'), lookupWork('musicbrainz', 'lookup-3')]);
		expect(albums.lookup).toHaveBeenCalledTimes(1);
	});

	it('does not remember a missing work, so it is retried', async () => {
		albums.lookup.mockResolvedValue(undefined);

		expect(await lookupWork('musicbrainz', 'lookup-4')).toBeUndefined();
		expect(await lookupWork('musicbrainz', 'lookup-4')).toBeUndefined();
		expect(albums.lookup).toHaveBeenCalledTimes(2);
	});

	it('keeps the requested ID when the source answers with another', async () => {
		albums.lookup.mockResolvedValue(testWork({ externalId: 'lookup-7-new', title: 'Merged' }));

		expect(await lookupWork('musicbrainz', 'lookup-7-old')).toMatchObject({
			externalId: 'lookup-7-old',
			title: 'Merged'
		});
	});

	it('keeps different works apart', async () => {
		albums.lookup.mockImplementation(async (id) => testWork({ externalId: id }));

		expect((await lookupWork('musicbrainz', 'lookup-5'))?.externalId).toBe('lookup-5');
		expect((await lookupWork('musicbrainz', 'lookup-6'))?.externalId).toBe('lookup-6');
	});
});

describe('ensureWork', () => {
	it('returns a stored work without looking it up', async () => {
		const id = storeWork({ externalId: 'ensure-1' });

		expect(await ensureWork('musicbrainz', 'ensure-1')).toEqual({ ok: true, id });
		expect(albums.lookup).not.toHaveBeenCalled();
	});

	// E.g. a double submit, where the other request finishes its lookup first.
	it('uses a work stored while its lookup was waiting', async () => {
		let storedMeanwhile = 0;
		albums.lookup.mockImplementation(async (id) => {
			storedMeanwhile = storeWork({ externalId: id });
			return testWork({ externalId: id });
		});

		expect(await ensureWork('musicbrainz', 'ensure-6')).toEqual({ ok: true, id: storedMeanwhile });
		expect(db.select().from(works).all()).toHaveLength(1);
	});

	it('looks up and stores a new work', async () => {
		albums.lookup.mockResolvedValue(testWork({ externalId: 'ensure-2', title: 'Kid A' }));

		const result = await ensureWork('musicbrainz', 'ensure-2');
		expect(result.ok).toBe(true);
		expect(db.select().from(works).all()).toEqual([
			expect.objectContaining({ externalId: 'ensure-2', title: 'Kid A' })
		]);
	});

	it('reports a work the source does not have', async () => {
		albums.lookup.mockResolvedValue(undefined);

		expect(await ensureWork('musicbrainz', 'ensure-3')).toEqual({ ok: false, reason: 'not_found' });
		expect(db.select().from(works).all()).toEqual([]);
	});

	it('stores the work under the requested ID, even when the source answers with another', async () => {
		albums.lookup.mockResolvedValue(testWork({ externalId: 'ensure-4-new' }));

		const result = await ensureWork('musicbrainz', 'ensure-4-old');
		const [stored] = db.select().from(works).all();
		expect(stored.externalId).toBe('ensure-4-old');
		expect(result).toEqual({ ok: true, id: stored.id });
	});

	it('reuses a recent lookup instead of asking the source again', async () => {
		albums.lookup.mockResolvedValue(testWork({ externalId: 'ensure-5' }));

		await lookupWork('musicbrainz', 'ensure-5');
		await ensureWork('musicbrainz', 'ensure-5');
		expect(albums.lookup).toHaveBeenCalledTimes(1);
	});
});
