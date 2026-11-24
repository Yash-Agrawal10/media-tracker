import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureWork, lookupWork, searchWorks } from './catalog';
import { db } from './db/client';
import { works } from './db/schema';
import { storeWork, testWork, useTestDatabase } from './db/test-helpers';
import type { SourceClient } from './sources/types';

// The real MusicBrainz client is replaced by a fake whose answers each test sets.
const client = vi.hoisted(() => ({
	search: vi.fn<SourceClient['search']>(),
	lookup: vi.fn<SourceClient['lookup']>()
}));
vi.mock('./sources/musicbrainz', () => ({ musicbrainz: client }));
vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
useTestDatabase();

beforeEach(() => {
	client.search.mockReset();
	client.lookup.mockReset();
});

// The lookup cache lives for the whole file, so each test uses its own IDs to
// avoid seeing another test's cached results.

describe('searchWorks', () => {
	it('searches the source for the type', async () => {
		client.search.mockResolvedValue([]);
		await searchWorks('album', { title: 'kid a' });
		expect(client.search).toHaveBeenCalledWith({ title: 'kid a' });
	});
});

describe('lookupWork', () => {
	it('returns the source’s work', async () => {
		const work = testWork({ externalId: 'lookup-1' });
		client.lookup.mockResolvedValue(work);

		expect(await lookupWork('musicbrainz', 'lookup-1')).toEqual(work);
		expect(client.lookup).toHaveBeenCalledWith('lookup-1');
	});

	it('remembers the work, so a second lookup makes no request', async () => {
		client.lookup.mockResolvedValue(testWork({ externalId: 'lookup-2' }));

		await lookupWork('musicbrainz', 'lookup-2');
		await lookupWork('musicbrainz', 'lookup-2');
		expect(client.lookup).toHaveBeenCalledTimes(1);
	});

	it('shares one request between simultaneous lookups', async () => {
		client.lookup.mockResolvedValue(testWork({ externalId: 'lookup-3' }));

		await Promise.all([lookupWork('musicbrainz', 'lookup-3'), lookupWork('musicbrainz', 'lookup-3')]);
		expect(client.lookup).toHaveBeenCalledTimes(1);
	});

	it('does not remember a missing work, so it is retried', async () => {
		client.lookup.mockResolvedValue(undefined);

		expect(await lookupWork('musicbrainz', 'lookup-4')).toBeUndefined();
		expect(await lookupWork('musicbrainz', 'lookup-4')).toBeUndefined();
		expect(client.lookup).toHaveBeenCalledTimes(2);
	});

	it('keeps different works apart', async () => {
		client.lookup.mockImplementation(async (id) => testWork({ externalId: id }));

		expect((await lookupWork('musicbrainz', 'lookup-5'))?.externalId).toBe('lookup-5');
		expect((await lookupWork('musicbrainz', 'lookup-6'))?.externalId).toBe('lookup-6');
	});
});

describe('ensureWork', () => {
	it('returns a stored work without looking it up', async () => {
		const id = storeWork({ externalId: 'ensure-1' });

		expect(await ensureWork('musicbrainz', 'ensure-1')).toEqual({ ok: true, id });
		expect(client.lookup).not.toHaveBeenCalled();
	});

	it('looks up and stores a new work', async () => {
		client.lookup.mockResolvedValue(testWork({ externalId: 'ensure-2', title: 'Kid A' }));

		const result = await ensureWork('musicbrainz', 'ensure-2');
		expect(result.ok).toBe(true);
		expect(db.select().from(works).all()).toEqual([
			expect.objectContaining({ externalId: 'ensure-2', title: 'Kid A' })
		]);
	});

	it('reports a work the source does not have', async () => {
		client.lookup.mockResolvedValue(undefined);

		expect(await ensureWork('musicbrainz', 'ensure-3')).toEqual({ ok: false, reason: 'not_found' });
		expect(db.select().from(works).all()).toEqual([]);
	});

	it('stores a redirected work under the ID the source returned', async () => {
		client.lookup.mockResolvedValue(testWork({ externalId: 'ensure-4-new' }));

		const result = await ensureWork('musicbrainz', 'ensure-4-old');
		const [stored] = db.select().from(works).all();
		expect(stored.externalId).toBe('ensure-4-new');
		expect(result).toEqual({ ok: true, id: stored.id });
	});

	it('reuses a recent lookup instead of asking the source again', async () => {
		client.lookup.mockResolvedValue(testWork({ externalId: 'ensure-5' }));

		await lookupWork('musicbrainz', 'ensure-5');
		await ensureWork('musicbrainz', 'ensure-5');
		expect(client.lookup).toHaveBeenCalledTimes(1);
	});
});
