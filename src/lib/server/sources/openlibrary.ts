import { API_CONTACT } from '$app/env/private';
import type { Credit } from '#lib/domain.ts';
import { isPartialDate } from '#lib/partial-date.ts';
import type { WorkFields } from '#lib/server/db/schema.ts';
import { isRecord } from '#lib/type-guards.ts';
import { createFetcher } from './http';
import { toLookupResult, toSearchResult, type SourceClient } from './types';

const api = 'https://openlibrary.org';

/**
 * Open Library allows 3 requests per second when the User-Agent names the app
 * and a contact (1 per second otherwise). This stays a little under that.
 */
const get = createFetcher({
	minIntervalMs: 400,
	maxRetries: 3,
	headers: {
		'User-Agent': `MediaTracker/0.1 (${API_CONTACT})`,
		Accept: 'application/json'
	}
});

/** Only the fields we read, since Open Library asks clients not to fetch everything. */
const fields = 'key,title,author_key,author_name,first_publish_year,cover_i';

/**
 * Books are Open Library works: a book with all its editions grouped together.
 * IDs look like "OL893414W"; Open Library itself prefixes them with "/works/".
 */
const idPattern = /^OL\d+W$/;

export const openlibrary: SourceClient = {
	async search({ title, creator }) {
		const params = new URLSearchParams({ title, fields, limit: '20' });
		if (creator) params.set('author', creator);

		return (await searchDocs(params)).map((doc) => toSearchResult(toWorkFields(doc)));
	},

	// Uses search rather than the works API, whose responses have author IDs but
	// not names, and often no year. Searching by key isn't documented, and it
	// misses works merged into another, so their old IDs count as not found.
	async lookup(externalId) {
		if (!idPattern.test(externalId)) return undefined;

		const params = new URLSearchParams({ q: `key:/works/${externalId}`, fields });
		const [doc] = await searchDocs(params);
		if (doc === undefined) return undefined;

		// Keys match exactly today, but since that's undocumented, never return a different work.
		const work = toWorkFields(doc);
		if (work.externalId !== externalId) throw unexpected();
		return toLookupResult(work);
	}
};

async function searchDocs(params: URLSearchParams): Promise<unknown[]> {
	const response = await get(`${api}/search.json?${params}`);
	if (!response.ok) throw new Error(`Open Library request failed with status ${response.status}`);

	const body: unknown = await response.json();
	if (!isRecord(body) || !Array.isArray(body.docs)) throw unexpected();
	return body.docs;
}

/** Response fields are checked by hand, since the JSON is untrusted. */
function toWorkFields(doc: unknown): WorkFields {
	if (!isRecord(doc) || typeof doc.key !== 'string' || typeof doc.title !== 'string') {
		throw unexpected();
	}
	const externalId = doc.key.replace(/^\/works\//, '');
	if (!idPattern.test(externalId)) throw unexpected();

	const year = doc.first_publish_year;
	const coverId = doc.cover_i;

	return {
		medium: 'book',
		source: 'openlibrary',
		externalId,
		title: doc.title,
		properties: { author: toCredits(doc.author_key, doc.author_name) },
		released: typeof year === 'number' ? toReleased(year) : null,
		// Only works with a cover have a cover ID, so this never points at a missing image.
		coverUrl: typeof coverId === 'number' ? coverUrl(coverId) : null
	};
}

/** Open Library only gives a year. Ancient works have fewer digits, e.g. 380. */
function toReleased(year: number): string | null {
	const released = String(year).padStart(4, '0');
	return isPartialDate(released) ? released : null;
}

/**
 * Authors come as two lists in matching order, one of IDs and one of names.
 * Both are missing for works without a known author.
 */
function toCredits(keys: unknown, names: unknown): Credit[] {
	if (keys === undefined && names === undefined) return [];
	if (!Array.isArray(keys) || !Array.isArray(names) || keys.length !== names.length) {
		throw unexpected();
	}
	return keys.map((id, i) => {
		const name = names[i];
		if (typeof id !== 'string' || typeof name !== 'string') throw unexpected();
		return { id, name };
	});
}

/** The medium size is 180×283. */
function coverUrl(coverId: number): string {
	return `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`;
}

function unexpected(): Error {
	return new Error('Unexpected response shape from Open Library');
}
