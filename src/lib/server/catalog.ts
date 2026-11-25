import { LRUCache } from 'lru-cache';
import { sources, workTypes, type Source, type WorkType } from '#lib/domain.ts';
import { findWorkId, insertWork, type WorkInput } from '#lib/server/db/works.ts';
import { musicbrainz } from '#lib/server/sources/musicbrainz.ts';
import { openlibrary } from '#lib/server/sources/openlibrary.ts';
import type { SearchQuery, SourceClient } from '#lib/server/sources/types.ts';

// Where new works of each type are searched for.
export const sourceForType: Record<WorkType, Source> = {
	album: 'musicbrainz',
	book: 'openlibrary',
	anime: 'tmdb'
};

// Sources without a client yet are missing.
// Eventually partial will be removed.
const clients: Partial<Record<Source, SourceClient>> = {
	musicbrainz,
	openlibrary
};

// Types that can be searched, i.e. whose source has a client.
export const supportedTypes = workTypes.filter((type) => clients[sourceForType[type]]);

// Sources whose works can be looked up, i.e. that have a client.
export const supportedSources = sources.filter((source) => clients[source]);

function clientFor(source: Source): SourceClient {
	const client = clients[source];
	if (!client) throw new Error(`No client for source "${source}"`);
	return client;
}

export function searchWorks(type: WorkType, query: SearchQuery) {
	return clientFor(sourceForType[type]).search(query);
}

const lookupCache = new LRUCache<string, WorkInput, { source: Source; externalId: string }>({
	max: 1000,
	ttl: 60 * 60 * 1000,
	fetchMethod: (_key, _stale, { context }) => clientFor(context.source).lookup(context.externalId)
});

// Not-found results aren't cached, so they're retried next time.
export function lookupWork(source: Source, externalId: string) {
	return lookupCache.fetch(`${source}/${externalId}`, { context: { source, externalId } });
}

export type EnsureWorkResult = { ok: true; id: number } | { ok: false; reason: 'not_found' };

export async function ensureWork(source: Source, externalId: string): Promise<EnsureWorkResult> {
	const existingId = findWorkId(source, externalId);
	if (existingId !== undefined) return { ok: true, id: existingId };

	const work = await lookupWork(source, externalId);
	if (!work) return { ok: false, reason: 'not_found' };

	insertWork(work);
	// Find by fetched external ID, not requested, since sources can redirect IDs.
	const id = findWorkId(work.source, work.externalId);
	if (id === undefined) throw new Error(`Work ${work.source}/${work.externalId} missing after insert`);
	return { ok: true, id };
}
