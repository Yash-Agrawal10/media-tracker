import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeEntry, storeWork, testWork, useTestDatabase } from '#lib/server/db/test-helpers.ts';
import { toSearchResult, type SourceClient } from '#lib/server/sources/types.ts';
import { load } from './+page.server';

// MusicBrainz is replaced by a fake whose answers each test sets.
const albums = vi.hoisted(() => ({
	search: vi.fn<SourceClient['search']>(),
	lookup: vi.fn<SourceClient['lookup']>()
}));
vi.mock('#lib/server/sources/musicbrainz.ts', () => ({ musicbrainz: albums }));
vi.mock('#lib/server/sources/openlibrary.ts', () => ({ openlibrary: {} }));
vi.mock('#lib/server/sources/tmdb.ts', () => ({ tmdb: {} }));
vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
useTestDatabase();

beforeEach(() => {
	albums.search.mockReset();
});

// Only the URL is read, so the rest of the event is left out.
async function search(query: string) {
	const url = new URL(`http://localhost/search?${query}`);
	return load({ url } as Parameters<typeof load>[0]);
}

describe('load', () => {
	it('has no results before a search', async () => {
		expect(await search('')).toMatchObject({ results: null });
		expect(albums.search).not.toHaveBeenCalled();
	});

	it('searches the medium for the title and creator, trimmed', async () => {
		albums.search.mockResolvedValue([]);
		await search('medium=album&title=%20kid%20a%20&creator=radiohead');
		expect(albums.search).toHaveBeenCalledWith({
			medium: 'album',
			title: 'kid a',
			creator: 'radiohead'
		});
	});

	it('leaves out an empty creator', async () => {
		albums.search.mockResolvedValue([]);
		await search('medium=album&title=kid&creator=');
		expect(albums.search).toHaveBeenCalledWith({ medium: 'album', title: 'kid' });
	});

	it('attaches the entry of results already in the library', async () => {
		const tracked = testWork({ externalId: 'tracked' });
		const finished = { status: 'finished', rating: null, finished: null, notes: null } as const;
		const id = storeEntry(finished, tracked);
		albums.search.mockResolvedValue([
			toSearchResult(tracked),
			toSearchResult(testWork({ externalId: 'untracked' }))
		]);

		expect(await search('medium=album&title=kid')).toMatchObject({
			results: [
				{ externalId: 'tracked', entry: { id, status: 'finished' } },
				{ externalId: 'untracked', entry: null }
			]
		});
	});
});
