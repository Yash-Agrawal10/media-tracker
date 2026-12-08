import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FetcherOptions } from './http';
import { openlibrary } from './openlibrary';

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
vi.mock('$app/env/private', () => ({ API_CONTACT: 'test@example.com' }));
const { get } = fake;

beforeEach(() => {
	get.mockReset();
});

const duneId = 'OL893414W';

// Shaped like a real Open Library search result, trimmed to the fields we ask for.
function doc(overrides: Record<string, unknown> = {}) {
	return {
		key: `/works/${duneId}`,
		title: 'Dune',
		author_key: ['OL79034A'],
		author_name: ['Frank Herbert'],
		first_publish_year: 1965,
		cover_i: 11481354,
		...overrides
	};
}

function respond(body: unknown, status = 200): void {
	get.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
}

function respondWithDocs(...docs: unknown[]): void {
	respond({ numFound: docs.length, docs });
}

// The URL Open Library was sent.
function sentUrl(): URL {
	return new URL(get.mock.calls[0][0]);
}

const duneWork = {
	medium: 'book',
	source: 'openlibrary',
	title: 'Dune',
	properties: { author: [{ id: 'OL79034A', name: 'Frank Herbert' }] },
	released: '1965',
	coverUrl: 'https://covers.openlibrary.org/b/id/11481354-M.jpg'
};

describe('the fetcher', () => {
	it('sends the app name and contact in the User-Agent', () => {
		expect(fake.options?.headers['User-Agent']).toBe('MediaTracker/0.1 (test@example.com)');
	});

	it('stays within Open Library’s limit of three requests per second', () => {
		expect(fake.options?.minIntervalMs).toBeGreaterThanOrEqual(1000 / 3);
	});
});

describe('search', () => {
	it('searches by title, asking only for the fields it reads', async () => {
		respondWithDocs();
		await openlibrary.search({ medium: 'book', title: 'dune' });

		const url = sentUrl();
		expect(url.origin + url.pathname).toBe('https://openlibrary.org/search.json');
		expect(url.searchParams.get('title')).toBe('dune');
		expect(url.searchParams.get('author')).toBeNull();
		expect(url.searchParams.get('fields')).toBe(
			'key,title,author_key,author_name,first_publish_year,cover_i'
		);
	});

	it('adds the author when given', async () => {
		respondWithDocs();
		await openlibrary.search({ medium: 'book', title: 'dune', creator: 'herbert' });

		expect(sentUrl().searchParams.get('author')).toBe('herbert');
	});

	it('returns each result as a search result', async () => {
		respondWithDocs(doc());

		expect(await openlibrary.search({ medium: 'book', title: 'dune' })).toEqual([
			{
				source: 'openlibrary',
				externalId: duneId,
				title: 'Dune',
				properties: { author: [{ id: 'OL79034A', name: 'Frank Herbert' }] },
				released: '1965',
				coverUrl: 'https://covers.openlibrary.org/b/id/11481354-M.jpg'
			}
		]);
	});

	it('throws when the response has no results list', async () => {
		respond({ numFound: 0 });
		await expect(openlibrary.search({ medium: 'book', title: 'dune' })).rejects.toThrow('Unexpected response shape');
	});
});

describe('lookup', () => {
	it('finds the work by searching for its key', async () => {
		respondWithDocs(doc());
		await openlibrary.lookup(duneId);

		const url = sentUrl();
		expect(url.origin + url.pathname).toBe('https://openlibrary.org/search.json');
		expect(url.searchParams.get('q')).toBe(`key:/works/${duneId}`);
	});

	it('returns the work', async () => {
		respondWithDocs(doc());
		expect(await openlibrary.lookup(duneId)).toEqual(duneWork);
	});

	describe('not found', () => {
		it.each(['not-an-id', 'OL79034A', 'ol893414w', `/works/${duneId}`, `${duneId}&q=x`])(
			'returns undefined for %j without sending a request',
			async (id) => {
				expect(await openlibrary.lookup(id)).toBeUndefined();
				expect(get).not.toHaveBeenCalled();
			}
		);

		// Includes works merged into another, whose old IDs no longer show up in search.
		it('returns undefined when the search finds nothing', async () => {
			respondWithDocs();
			expect(await openlibrary.lookup(duneId)).toBeUndefined();
		});
	});

	describe('errors', () => {
		it.each([403, 404, 500])('throws on a %i', async (status) => {
			respond({}, status);
			await expect(openlibrary.lookup(duneId)).rejects.toThrow(`status ${status}`);
		});

		it.each([
			['a missing title', { title: undefined }],
			['a key that is not a work', { key: '/authors/OL79034A' }],
			['author IDs without names', { author_name: undefined }],
			['mismatched author lists', { author_name: ['Frank Herbert', 'Someone Else'] }],
			['a non-string author name', { author_name: [42] }],
			['a different work than the one asked for', { key: '/works/OL1W' }]
		])('throws on %s', async (_, overrides) => {
			respondWithDocs(doc(overrides));
			await expect(openlibrary.lookup(duneId)).rejects.toThrow('Unexpected response shape');
		});
	});

	describe('optional fields', () => {
		it('allows a work with no known author', async () => {
			respondWithDocs(doc({ author_key: undefined, author_name: undefined }));
			expect((await openlibrary.lookup(duneId))?.properties.author).toEqual([]);
		});

		it('keeps every author in order', async () => {
			respondWithDocs(
				doc({ author_key: ['a', 'b'], author_name: ['Neil Gaiman', 'Terry Pratchett'] })
			);
			expect((await openlibrary.lookup(duneId))?.properties.author).toEqual([
				{ id: 'a', name: 'Neil Gaiman' },
				{ id: 'b', name: 'Terry Pratchett' }
			]);
		});

		it.each([
			[380, '0380'],
			[undefined, null],
			[-380, null],
			[12345, null]
		])('reads the first publish year %j as %j', async (year, released) => {
			respondWithDocs(doc({ first_publish_year: year }));
			expect((await openlibrary.lookup(duneId))?.released).toBe(released);
		});

		it('has no cover URL when the work has no cover', async () => {
			respondWithDocs(doc({ cover_i: undefined }));
			expect((await openlibrary.lookup(duneId))?.coverUrl).toBeNull();
		});
	});
});
