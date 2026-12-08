import type { Medium, Properties, Source } from '#lib/domain.ts';
import type { WorkFields } from '#lib/server/db/schema.ts';

/**
 * What to search for. The medium matters to sources with more than one, e.g.
 * TMDB's shows and movies; the others can ignore it.
 */
export type SearchQuery = { medium: Medium; title: string; creator?: string };

/**
 * A work as a search lists it. It can know less than a full lookup, e.g. a
 * source whose search results leave out some properties.
 */
export type SearchResult = {
	source: Source;
	externalId: string;
	title: string;
	properties: Properties;
	released: string | null;
	coverUrl: string | null;
};

/**
 * A work as a lookup returns it: everything but its ID. A work keeps the ID it
 * was requested by, even if the source now uses another (see `lookupWork`).
 * At least the stored fields; a source that knows more adds them here.
 */
export type LookupResult = Omit<WorkFields, 'externalId'>;

export type SourceClient = {
	search(query: SearchQuery): Promise<SearchResult[]>;
	/** Undefined when the source has no work with this ID. */
	lookup(externalId: string): Promise<LookupResult | undefined>;
};

/** For sources whose search results have everything a full lookup does. */
export function toSearchResult(work: WorkFields): SearchResult {
	return {
		source: work.source,
		externalId: work.externalId,
		title: work.title,
		properties: work.properties,
		released: work.released,
		coverUrl: work.coverUrl
	};
}

export function toLookupResult(work: WorkFields): LookupResult {
	return {
		medium: work.medium,
		source: work.source,
		title: work.title,
		properties: work.properties,
		released: work.released,
		coverUrl: work.coverUrl
	};
}
