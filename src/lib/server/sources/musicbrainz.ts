import { API_CONTACT } from '$app/env/private';
import type { Credit } from '#lib/domain.ts';
import { isPartialDate } from '#lib/partial-date.ts';
import type { WorkFields } from '#lib/server/db/schema.ts';
import { isRecord } from '#lib/type-guards.ts';
import { createFetcher } from './http';
import { toLookupResult, toSearchResult, type SourceClient } from './types';

const api = 'https://musicbrainz.org/ws/2';

/**
 * MusicBrainz allows about one request per second, often answers 503 when
 * busy, and rejects requests without a contact in the User-Agent.
 */
const get = createFetcher({
	minIntervalMs: 1000,
	maxRetries: 3,
	headers: {
		'User-Agent': `MediaTracker/0.1 ( ${API_CONTACT} )`,
		Accept: 'application/json'
	}
});

/** Albums are release groups: an album with all its editions grouped together. */
const albumTypes = ['Album', 'EP'];

/**
 * Covers are hosted by the Cover Art Archive under the same IDs. Not every
 * album has one, so this URL can 404, and pages fall back to a placeholder.
 */
function coverUrl(id: string): string {
	return `https://coverartarchive.org/release-group/${id}/front-250`;
}

const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const musicbrainz: SourceClient = {
	async search({ title, creator }) {
		const terms = [`releasegroup:${phrase(title)}`, '(primarytype:album OR primarytype:ep)'];
		if (creator) terms.push(`artist:${phrase(creator)}`);
		const params = new URLSearchParams({ query: terms.join(' AND '), limit: '20', fmt: 'json' });

		const body = await readJson(await get(`${api}/release-group?${params}`));
		if (!isRecord(body) || !Array.isArray(body['release-groups'])) throw unexpected();
		return body['release-groups'].map((group) => toSearchResult(toWorkFields(group)));
	},

	async lookup(externalId) {
		// Anything else would be rejected by MusicBrainz as a bad request.
		if (!idPattern.test(externalId)) return undefined;

		const response = await get(`${api}/release-group/${externalId}?inc=artist-credits&fmt=json`);
		if (response.status === 404) return undefined;

		const body = await readJson(response);
		// Exists, but isn't something we treat as an album (e.g. a single).
		if (isRecord(body) && !albumTypes.includes(String(body['primary-type']))) return undefined;
		return toLookupResult(toWorkFields(body));
	}
};

async function readJson(response: Response): Promise<unknown> {
	if (response.status === 403) {
		throw new Error('MusicBrainz refused the request. Is API_CONTACT set?');
	}
	if (!response.ok) throw new Error(`MusicBrainz request failed with status ${response.status}`);
	return response.json();
}

/**
 * Quotes user text for MusicBrainz's search syntax, where characters like
 * ":" and "(" have special meaning.
 */
function phrase(text: string): string {
	return `"${text.replace(/[\\"]/g, '\\$&')}"`;
}

/** Response fields are checked by hand, since the JSON is untrusted. */
function toWorkFields(group: unknown): WorkFields {
	if (!isRecord(group) || typeof group.id !== 'string' || typeof group.title !== 'string') {
		throw unexpected();
	}
	// Partial dates like "2000" or "2000-10" are allowed, and unknown ones are "".
	// Keeps as much of the date as is valid, e.g. the year of "2000-13-01".
	const date = group['first-release-date'];
	const released =
		typeof date === 'string'
			? ([date, date.slice(0, 7), date.slice(0, 4)].find(isPartialDate) ?? null)
			: null;

	return {
		medium: 'album',
		source: 'musicbrainz',
		externalId: group.id,
		title: group.title,
		properties: { artist: toCredits(group['artist-credit']) },
		released,
		coverUrl: coverUrl(group.id)
	};
}

/** Uses each artist's name as credited on the album. */
function toCredits(credits: unknown): Credit[] {
	if (!Array.isArray(credits)) throw unexpected();
	return credits.map((credit) => {
		if (!isRecord(credit) || typeof credit.name !== 'string' || !isRecord(credit.artist)) {
			throw unexpected();
		}
		if (typeof credit.artist.id !== 'string') throw unexpected();
		return { id: credit.artist.id, name: credit.name };
	});
}

function unexpected(): Error {
	return new Error('Unexpected response shape from MusicBrainz');
}
