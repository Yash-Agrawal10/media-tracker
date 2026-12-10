import { TMDB_TOKEN } from '$app/env/private';
import type { Country, Credit, Form } from '#lib/domain.ts';
import { isCountry } from '#lib/country.ts';
import { isPartialDate } from '#lib/partial-date.ts';
import { isRecord } from '#lib/type-guards.ts';
import { createFetcher } from './http';
import type { LookupResult, SearchResult, SourceClient } from './types';

const api = 'https://api.themoviedb.org/3';

/** TMDB allows about 40 requests per second, and answers 429 beyond that. */
const get = createFetcher({
	minIntervalMs: 50,
	maxRetries: 3,
	headers: { Authorization: `Bearer ${TMDB_TOKEN}`, Accept: 'application/json' }
});

/**
 * Shows are TMDB TV series, each one whole with all its seasons. TMDB numbers
 * shows and movies separately, so IDs include the kind, e.g. "tv/1429".
 */
const showIdPattern = /^tv\/\d+$/;

export const tmdb: SourceClient = {
	// TMDB's search only matches titles, so the creator text is ignored.
	async search({ title }) {
		const params = new URLSearchParams({ query: title, include_adult: 'false' });
		const body = await readJson(await get(`${api}/search/tv?${params}`));
		if (!isRecord(body) || !Array.isArray(body.results)) throw unexpected();
		return body.results.map(toSearchedShow);
	},

	async lookup(externalId) {
		// Anything else would be a different TMDB endpoint, or none.
		if (!showIdPattern.test(externalId)) return undefined;

		const response = await get(`${api}/${externalId}`);
		if (response.status === 404) return undefined;
		return toShow(await readJson(response));
	}
};

async function readJson(response: Response): Promise<unknown> {
	if (response.status === 401) throw new Error('TMDB refused the request. Is TMDB_TOKEN set?');
	if (!response.ok) throw new Error(`TMDB request failed with status ${response.status}`);
	return response.json();
}

/**
 * Response fields are checked by hand, since the JSON is untrusted. Search
 * results have no credits or companies, so their properties are empty.
 */
function toSearchedShow(result: unknown): SearchResult {
	if (!isRecord(result) || typeof result.id !== 'number' || typeof result.name !== 'string') {
		throw unexpected();
	}
	return {
		source: 'tmdb',
		externalId: `tv/${result.id}`,
		title: result.name,
		properties: {},
		released: toReleased(result.first_air_date),
		coverUrl: toCoverUrl(result.poster_path)
	};
}

/** Response fields are checked by hand, since the JSON is untrusted. */
function toShow(show: unknown): LookupResult {
	if (!isRecord(show) || typeof show.name !== 'string') throw unexpected();
	return {
		medium: 'show',
		source: 'tmdb',
		title: show.name,
		properties: {
			// Often empty for anime, whose byline then falls back to the companies.
			creator: toCredits(show.created_by),
			// Studios and other companies alike, e.g. an anime's production
			// committee, in TMDB's order.
			company: toCredits(show.production_companies),
			form: toForm(show.genres),
			// Co-productions have several, e.g. ["JP", "US"].
			country: toCountries(show.origin_country)
		},
		released: toReleased(show.first_air_date),
		coverUrl: toCoverUrl(show.poster_path)
	};
}

/** People and companies alike come as objects with a numeric ID and a name. */
function toCredits(list: unknown): Credit[] {
	if (!Array.isArray(list)) throw unexpected();
	return list.map((item) => {
		if (!isRecord(item) || typeof item.id !== 'number' || typeof item.name !== 'string') {
			throw unexpected();
		}
		return { id: String(item.id), name: item.name };
	});
}

/** TMDB's genres have no "live action", so it's anything without Animation. */
function toForm(genres: unknown): Form {
	if (!Array.isArray(genres)) throw unexpected();
	return genres.some((genre) => isRecord(genre) && genre.id === animationGenreId)
		? 'animation'
		: 'live_action';
}

/** TMDB's ID for its Animation genre, the same for shows and movies. */
const animationGenreId = 16;

function toCountries(codes: unknown): Country[] {
	if (!Array.isArray(codes)) throw unexpected();
	return codes.map((code) => {
		if (typeof code !== 'string' || !isCountry(code)) throw unexpected();
		return code;
	});
}

/** Unknown dates are "" or missing. */
function toReleased(date: unknown): string | null {
	return typeof date === 'string' && isPartialDate(date) ? date : null;
}

/**
 * Posters are served from TMDB's image host, 342px wide. TMDB suggests reading
 * the host from its configuration API, but it hasn't changed in years.
 */
function toCoverUrl(path: unknown): string | null {
	return typeof path === 'string' && path.startsWith('/')
		? `https://image.tmdb.org/t/p/w342${path}`
		: null;
}

function unexpected(): Error {
	return new Error('Unexpected response shape from TMDB');
}
