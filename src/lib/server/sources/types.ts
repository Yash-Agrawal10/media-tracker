import type { Source, Work } from '#lib/domain.ts';

export type SearchQuery = { title: string; creator?: string };

export type Candidate = {
	source: Source;
	externalId: string;
	title: string;
	creators: string[];
	year: number | null;
	coverUrl: string | null;
};

export type SourceClient = {
	search(query: SearchQuery): Promise<Candidate[]>;
	/** Undefined when the source has no work with this ID. */
	lookup(externalId: string): Promise<Work | undefined>;
};

/** For sources whose search results have everything a full lookup does. */
export function toCandidate(work: Work): Candidate {
	return {
		source: work.source,
		externalId: work.externalId,
		title: work.title,
		creators: work.creators.map((c) => c.name),
		year: work.year,
		coverUrl: work.coverUrl
	};
}
