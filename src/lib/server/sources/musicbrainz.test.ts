import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FetcherOptions } from './http';
import { musicbrainz } from './musicbrainz';

// The client's fetcher is replaced, so tests control every response and no
// real requests are made. vi.hoisted makes these exist before the mocks run.
const fake = vi.hoisted(() => ({
	get: vi.fn<(url: string) => Promise<Response>>(),
	// The options the client created its fetcher with, when the module loaded.
	options: undefined as FetcherOptions | undefined
}));
vi.mock('./http', () => ({
	createFetcher: (options: FetcherOptions) => {
		fake.options = options;
		return fake.get;
	}
}));
const { get } = fake;
vi.mock('$app/env/private', () => ({ API_CONTACT: 'test@example.com' }));

beforeEach(() => {
	get.mockReset();
});

const kidAId = 'e75c0549-ad55-39e3-8025-c72c5d4a3c5d';

// Shaped like a real MusicBrainz release group, trimmed to the fields we read.
function releaseGroup(overrides: Record<string, unknown> = {}) {
	return {
		id: kidAId,
		title: 'Kid A',
		'primary-type': 'Album',
		'first-release-date': '2000-10-02',
		'artist-credit': [{ name: 'Radiohead', artist: { id: 'artist-1', name: 'Radiohead' } }],
		...overrides
	};
}

function respond(body: unknown, status = 200): void {
	get.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
}

// The search query MusicBrainz was sent.
function sentQuery(): string | null {
	return new URL(get.mock.calls[0][0]).searchParams.get('query');
}

describe('the fetcher', () => {
	it('sends the contact in the User-Agent', () => {
		expect(fake.options?.headers['User-Agent']).toBe('MediaTracker/0.1 ( test@example.com )');
	});

	it('stays within MusicBrainz’s rate limit of one request per second', () => {
		expect(fake.options?.minIntervalMs).toBeGreaterThanOrEqual(1000);
	});
});

describe('search', () => {
	it('searches album and EP release groups by title', async () => {
		respond({ 'release-groups': [] });
		await musicbrainz.search({ medium: 'album', title: 'kid a' });

		const url = new URL(get.mock.calls[0][0]);
		expect(url.origin + url.pathname).toBe('https://musicbrainz.org/ws/2/release-group');
		expect(sentQuery()).toBe('releasegroup:"kid a" AND (primarytype:album OR primarytype:ep)');
	});

	it('adds the artist when given', async () => {
		respond({ 'release-groups': [] });
		await musicbrainz.search({ medium: 'album', title: 'kid a', creator: 'radiohead' });

		expect(sentQuery()).toBe(
			'releasegroup:"kid a" AND (primarytype:album OR primarytype:ep) AND artist:"radiohead"'
		);
	});

	it('escapes quotes and backslashes in user text', async () => {
		respond({ 'release-groups': [] });
		await musicbrainz.search({ medium: 'album', title: 'say "hi" \\ now' });

		expect(sentQuery()).toMatch(/^releasegroup:"say \\"hi\\" \\\\ now" AND/);
	});

	it('returns each result as a search result', async () => {
		respond({ 'release-groups': [releaseGroup()] });

		expect(await musicbrainz.search({ medium: 'album', title: 'kid a' })).toEqual([
			{
				source: 'musicbrainz',
				externalId: kidAId,
				title: 'Kid A',
				properties: { artist: [{ id: 'artist-1', name: 'Radiohead' }] },
				released: '2000-10-02',
				coverUrl: `https://coverartarchive.org/release-group/${kidAId}/front-250`
			}
		]);
	});

	it('throws when the response has no results list', async () => {
		respond({ count: 0 });
		await expect(musicbrainz.search({ medium: 'album', title: 'kid a' })).rejects.toThrow('Unexpected response shape');
	});
});

describe('lookup', () => {
	it('looks up the release group with its artists', async () => {
		respond(releaseGroup());
		await musicbrainz.lookup(kidAId);

		expect(get).toHaveBeenCalledWith(
			`https://musicbrainz.org/ws/2/release-group/${kidAId}?inc=artist-credits&fmt=json`
		);
	});

	it('returns the work', async () => {
		respond(releaseGroup());

		expect(await musicbrainz.lookup(kidAId)).toEqual({
			medium: 'album',
			source: 'musicbrainz',
			title: 'Kid A',
			properties: { artist: [{ id: 'artist-1', name: 'Radiohead' }] },
			released: '2000-10-02',
			coverUrl: `https://coverartarchive.org/release-group/${kidAId}/front-250`
		});
	});

	it('leaves out the ID, even when MusicBrainz answers with another for a merged release', async () => {
		respond(releaseGroup({ id: '11111111-2222-4333-8444-555555555555' }));
		expect(await musicbrainz.lookup(kidAId)).not.toHaveProperty('externalId');
	});

	it('builds the cover URL from the returned ID', async () => {
		const newId = '11111111-2222-4333-8444-555555555555';
		respond(releaseGroup({ id: newId }));

		expect((await musicbrainz.lookup(kidAId))?.coverUrl).toBe(
			`https://coverartarchive.org/release-group/${newId}/front-250`
		);
	});

	it('accepts EPs', async () => {
		respond(releaseGroup({ 'primary-type': 'EP' }));
		expect(await musicbrainz.lookup(kidAId)).toBeDefined();
	});

	describe('not found', () => {
		it.each(['not-an-id', 'E75C0549-AD55-39E3-8025-C72C5D4A3C5D', `${kidAId}?inc=x`, '../artist'])(
			'returns undefined for %j without sending a request',
			async (id) => {
				expect(await musicbrainz.lookup(id)).toBeUndefined();
				expect(get).not.toHaveBeenCalled();
			}
		);

		it('returns undefined for a 404', async () => {
			respond({ error: 'Not Found' }, 404);
			expect(await musicbrainz.lookup(kidAId)).toBeUndefined();
		});

		it.each(['Single', 'Broadcast', 'Other', null])(
			'returns undefined for primary type %j',
			async (type) => {
				respond(releaseGroup({ 'primary-type': type }));
				expect(await musicbrainz.lookup(kidAId)).toBeUndefined();
			}
		);
	});

	describe('errors', () => {
		it('points at the contact setting on a 403', async () => {
			respond({}, 403);
			await expect(musicbrainz.lookup(kidAId)).rejects.toThrow('API_CONTACT');
		});

		it.each([400, 500, 503])('throws on a %i', async (status) => {
			respond({}, status);
			await expect(musicbrainz.lookup(kidAId)).rejects.toThrow(`status ${status}`);
		});

		it.each([
			['a missing title', { title: undefined }],
			['a non-string ID', { id: 42 }],
			['missing artist credits', { 'artist-credit': undefined }],
			['a credit without an artist', { 'artist-credit': [{ name: 'Radiohead' }] }],
			['an artist without an ID', { 'artist-credit': [{ name: 'Radiohead', artist: {} }] }]
		])('throws on %s', async (_, overrides) => {
			respond(releaseGroup(overrides));
			await expect(musicbrainz.lookup(kidAId)).rejects.toThrow('Unexpected response shape');
		});
	});

	describe('released', () => {
		it.each([
			['2000-10-02', '2000-10-02'],
			['2000-10', '2000-10'],
			['2000', '2000'],
			['2000-10-32', '2000-10'],
			['2000-13-01', '2000'],
			['', null],
			['unknown', null],
			[undefined, null]
		])('reads %j as %j', async (date, released) => {
			respond(releaseGroup({ 'first-release-date': date }));
			expect((await musicbrainz.lookup(kidAId))?.released).toBe(released);
		});
	});

	describe('artists', () => {
		it('uses the name as credited, not the artist’s current name', async () => {
			respond(
				releaseGroup({
					'artist-credit': [{ name: 'Kanye West', artist: { id: 'artist-2', name: 'Ye' } }]
				})
			);
			expect((await musicbrainz.lookup(kidAId))?.properties.artist).toEqual([
				{ id: 'artist-2', name: 'Kanye West' }
			]);
		});

		it('keeps every credited artist in order', async () => {
			respond(
				releaseGroup({
					'artist-credit': [
						{ name: 'Jay-Z', joinphrase: ' & ', artist: { id: 'a', name: 'Jay-Z' } },
						{ name: 'Kanye West', artist: { id: 'b', name: 'Ye' } }
					]
				})
			);
			expect((await musicbrainz.lookup(kidAId))?.properties.artist?.map((c) => c.name)).toEqual([
				'Jay-Z',
				'Kanye West'
			]);
		});

		it('allows an album with no credited artists', async () => {
			respond(releaseGroup({ 'artist-credit': [] }));
			expect((await musicbrainz.lookup(kidAId))?.properties.artist).toEqual([]);
		});
	});
});
