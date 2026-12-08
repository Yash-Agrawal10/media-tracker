import { LRUCache } from 'lru-cache';
import type { Medium, Source } from '#lib/domain.ts';
import type { WorkFields } from '#lib/server/db/schema.ts';
import { musicbrainz } from '#lib/server/sources/musicbrainz.ts';
import { openlibrary } from '#lib/server/sources/openlibrary.ts';
import { tmdb } from '#lib/server/sources/tmdb.ts';
import type { LookupResult, SearchQuery, SourceClient } from '#lib/server/sources/types.ts';

/** Where new works of each medium are searched for. */
export const sourceForMedium: Record<Medium, Source> = {
	album: 'musicbrainz',
	book: 'openlibrary',
	show: 'tmdb'
};

const clients: Record<Source, SourceClient> = {
	musicbrainz,
	openlibrary,
	tmdb
};

export function searchWorks(query: SearchQuery) {
	return clients[sourceForMedium[query.medium]].search(query);
}

const lookupCache = new LRUCache<string, LookupResult, { source: Source; externalId: string }>({
	max: 1000,
	ttl: 60 * 60 * 1000,
	fetchMethod: (_key, _stale, { context }) => clients[context.source].lookup(context.externalId)
});

export async function lookupWork(
	source: Source,
	externalId: string
): Promise<WorkFields | undefined> {
	const work = await lookupCache.fetch(`${source}/${externalId}`, { context: { source, externalId } });
	// The work keeps the requested ID, even after a merge. See TODO for details
	return work && { ...work, externalId };
}
