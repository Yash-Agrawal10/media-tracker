import { LRUCache } from 'lru-cache';
import { sources, workTypes, type Source, type WorkType } from '#lib/domain.ts';
import type { WorkFields } from '#lib/server/db/schema.ts';
import { musicbrainz } from '#lib/server/sources/musicbrainz.ts';
import { openlibrary } from '#lib/server/sources/openlibrary.ts';
import type { LookupResult, SearchQuery, SourceClient } from '#lib/server/sources/types.ts';

/** Where new works of each type are searched for. */
export const sourceForType: Record<WorkType, Source> = {
	album: 'musicbrainz',
	book: 'openlibrary',
	anime: 'tmdb'
};

/**
 * Sources without a client yet are missing.
 * Eventually partial will be removed.
 */
const clients: Partial<Record<Source, SourceClient>> = {
	musicbrainz,
	openlibrary
};

/** Types that can be searched, i.e. whose source has a client. */
export const supportedTypes = workTypes.filter((type) => clients[sourceForType[type]]);

/** Sources whose works can be looked up, i.e. that have a client. */
export const supportedSources = sources.filter((source) => clients[source]);

function clientFor(source: Source): SourceClient {
	const client = clients[source];
	if (!client) throw new Error(`No client for source "${source}"`);
	return client;
}

export function searchWorks(type: WorkType, query: SearchQuery) {
	return clientFor(sourceForType[type]).search(query);
}

const lookupCache = new LRUCache<string, LookupResult, { source: Source; externalId: string }>({
	max: 1000,
	ttl: 60 * 60 * 1000,
	fetchMethod: (_key, _stale, { context }) => clientFor(context.source).lookup(context.externalId)
});

export async function lookupWork(
	source: Source,
	externalId: string
): Promise<WorkFields | undefined> {
	const work = await lookupCache.fetch(`${source}/${externalId}`, { context: { source, externalId } });
	// The work keeps the requested ID, even after a merge. See TODO for details
	return work && { ...work, externalId };
}
