import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FetcherOptions } from './http';
import { tmdb } from './tmdb';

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
vi.mock('$app/env/private', () => ({ TMDB_TOKEN: 'test-token' }));

beforeEach(() => {
	get.mockReset();
});

const aotId = 'tv/1429';

// Shaped like a real TMDB show, trimmed to the fields we read.
function show(overrides: Record<string, unknown> = {}) {
	return {
		id: 1429,
		name: 'Attack on Titan',
		first_air_date: '2013-04-07',
		poster_path: '/aot.jpg',
		created_by: [],
		production_companies: [
			{ id: 10, name: 'WIT STUDIO' },
			{ id: 11, name: 'MAPPA' }
		],
		genres: [
			{ id: 16, name: 'Animation' },
			{ id: 10759, name: 'Action & Adventure' }
		],
		origin_country: ['JP'],
		...overrides
	};
}

// Shaped like a real TMDB search result, which has no credits or companies.
function searchResult(overrides: Record<string, unknown> = {}) {
	return {
		id: 1429,
		name: 'Attack on Titan',
		first_air_date: '2013-04-07',
		poster_path: '/aot.jpg',
		...overrides
	};
}

function respond(body: unknown, status = 200): void {
	get.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
}

function sentUrl(): URL {
	return new URL(get.mock.calls[0][0]);
}

describe('the fetcher', () => {
	it('sends the token', () => {
		expect(fake.options?.headers.Authorization).toBe('Bearer test-token');
	});
});

describe('search', () => {
	it('searches shows by title, leaving out adult results', async () => {
		respond({ results: [] });
		await tmdb.search({ medium: 'show', title: 'attack on titan' });

		const url = sentUrl();
		expect(url.origin + url.pathname).toBe('https://api.themoviedb.org/3/search/tv');
		expect(url.searchParams.get('query')).toBe('attack on titan');
		expect(url.searchParams.get('include_adult')).toBe('false');
	});

	it('ignores the creator, since TMDB only searches titles', async () => {
		respond({ results: [] });
		await tmdb.search({ medium: 'show', title: 'attack on titan', creator: 'isayama' });

		expect([...sentUrl().searchParams.keys()]).toEqual(['query', 'include_adult']);
	});

	it('returns each result as a search result, without credits', async () => {
		respond({ results: [searchResult()] });

		expect(await tmdb.search({ medium: 'show', title: 'attack on titan' })).toEqual([
			{
				source: 'tmdb',
				externalId: aotId,
				title: 'Attack on Titan',
				properties: {},
				released: '2013-04-07',
				coverUrl: 'https://image.tmdb.org/t/p/w342/aot.jpg'
			}
		]);
	});

	it.each([
		['no results list', {}],
		['a result without a name', { results: [searchResult({ name: undefined })] }],
		['a result with a string ID', { results: [searchResult({ id: '1429' })] }]
	])('throws on %s', async (_, body) => {
		respond(body);
		await expect(tmdb.search({ medium: 'show', title: 'x' })).rejects.toThrow(
			'Unexpected response shape'
		);
	});
});

describe('lookup', () => {
	it('returns the show', async () => {
		respond(show());

		expect(await tmdb.lookup(aotId)).toEqual({
			medium: 'show',
			source: 'tmdb',
			title: 'Attack on Titan',
			properties: {
				creator: [],
				company: [
					{ id: '10', name: 'WIT STUDIO' },
					{ id: '11', name: 'MAPPA' }
				],
				form: 'animation',
				country: ['JP']
			},
			released: '2013-04-07',
			coverUrl: 'https://image.tmdb.org/t/p/w342/aot.jpg'
		});
		expect(sentUrl().href).toBe('https://api.themoviedb.org/3/tv/1429');
	});

	it('keeps every creator in order', async () => {
		respond(
			show({
				created_by: [
					{ id: 1, name: 'Christian Linke' },
					{ id: 2, name: 'Alex Yee' }
				]
			})
		);
		expect((await tmdb.lookup(aotId))?.properties.creator).toEqual([
			{ id: '1', name: 'Christian Linke' },
			{ id: '2', name: 'Alex Yee' }
		]);
	});

	it('is live action without the Animation genre', async () => {
		respond(show({ genres: [{ id: 18, name: 'Drama' }] }));
		expect((await tmdb.lookup(aotId))?.properties.form).toBe('live_action');
	});

	it('keeps every origin country in order', async () => {
		respond(show({ origin_country: ['JP', 'US'] }));
		expect((await tmdb.lookup(aotId))?.properties.country).toEqual(['JP', 'US']);
	});

	it.each([
		['no genres', { genres: undefined }],
		['no origin countries', { origin_country: undefined }],
		['a country that is not a code', { origin_country: ['Japan'] }]
	])('throws on %s', async (_, overrides) => {
		respond(show(overrides));
		await expect(tmdb.lookup(aotId)).rejects.toThrow('Unexpected response shape');
	});

	describe('not found', () => {
		it.each(['1429', 'movie/129', 'tv/', 'tv/12a', 'tv/1429/season/1', '../tv/1429'])(
			'returns undefined for %j without sending a request',
			async (id) => {
				expect(await tmdb.lookup(id)).toBeUndefined();
				expect(get).not.toHaveBeenCalled();
			}
		);

		it('returns undefined for a 404', async () => {
			respond({ success: false }, 404);
			expect(await tmdb.lookup(aotId)).toBeUndefined();
		});
	});

	describe('errors', () => {
		it('points at the token setting on a 401', async () => {
			respond({}, 401);
			await expect(tmdb.lookup(aotId)).rejects.toThrow('TMDB_TOKEN');
		});

		it.each([400, 500, 503])('throws on a %i', async (status) => {
			respond({}, status);
			await expect(tmdb.lookup(aotId)).rejects.toThrow(`status ${status}`);
		});

		it.each([
			['a missing name', { name: undefined }],
			['missing creators', { created_by: undefined }],
			['missing companies', { production_companies: undefined }],
			['a company without a name', { production_companies: [{ id: 10 }] }],
			['a creator with a string ID', { created_by: [{ id: '1', name: 'Vince Gilligan' }] }]
		])('throws on %s', async (_, overrides) => {
			respond(show(overrides));
			await expect(tmdb.lookup(aotId)).rejects.toThrow('Unexpected response shape');
		});
	});

	describe('optional fields', () => {
		it.each(['', null, undefined, '2013-13-01'])(
			'has no release date for %j',
			async (date) => {
				respond(show({ first_air_date: date }));
				expect((await tmdb.lookup(aotId))?.released).toBeNull();
			}
		);

		it.each([null, undefined, 'aot.jpg'])('has no cover for the poster path %j', async (path) => {
			respond(show({ poster_path: path }));
			expect((await tmdb.lookup(aotId))?.coverUrl).toBeNull();
		});
	});
});
