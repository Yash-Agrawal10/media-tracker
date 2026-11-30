import type { Source } from '#lib/domain.ts';
import type { WorkFields } from '#lib/server/db/schema.ts';

export type SearchQuery = { title: string; creator?: string };

/**
 * A work as a search lists it. It can know less than a full lookup, e.g. a
 * source whose search results leave out creators.
 */
export type SearchResult = {
	source: Source;
	externalId: string;
	title: string;
	creators: string[];
	year: number | null;
	coverUrl: string | null;
};

export type SourceClient = {
	search(query: SearchQuery): Promise<SearchResult[]>;
	/** Undefined when the source has no work with this ID. */
	lookup(externalId: string): Promise<WorkFields | undefined>;
};

/** For sources whose search results have everything a full lookup does. */
export function toSearchResult(work: WorkFields): SearchResult {
	return {
		source: work.source,
		externalId: work.externalId,
		title: work.title,
		creators: work.creators.map((c) => c.name),
		year: work.year,
		coverUrl: work.coverUrl
	};
}
