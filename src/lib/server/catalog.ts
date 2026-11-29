import { LRUCache } from 'lru-cache';
import { sources, workTypes, type Source, type WorkType } from '#lib/domain.ts';
import type { WorkFields } from '#lib/server/db/schema.ts';
import { findWorkId, insertWork } from '#lib/server/db/works.ts';
import { musicbrainz } from '#lib/server/sources/musicbrainz.ts';
import { openlibrary } from '#lib/server/sources/openlibrary.ts';
import type { SearchQuery, SourceClient } from '#lib/server/sources/types.ts';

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

const lookupCache = new LRUCache<string, WorkFields, { source: Source; externalId: string }>({
	max: 1000,
	ttl: 60 * 60 * 1000,
	fetchMethod: (_key, _stale, { context }) => clientFor(context.source).lookup(context.externalId)
});

export async function lookupWork(source: Source, externalId: string) {
	const work = await lookupCache.fetch(`${source}/${externalId}`, { context: { source, externalId } });
	// Use requested ID instead of returned ID on merges. See TODO for details
	return work && { ...work, externalId };
}

export type EnsureWorkResult = { ok: true; id: number } | { ok: false; reason: 'not_found' };

export async function ensureWork(source: Source, externalId: string): Promise<EnsureWorkResult> {
	const existingId = findWorkId(source, externalId);
	if (existingId !== undefined) return { ok: true, id: existingId };

	const work = await lookupWork(source, externalId);
	if (!work) return { ok: false, reason: 'not_found' };

	const storedId = findWorkId(source, externalId);
	if (storedId !== undefined) return { ok: true, id: storedId };
	return { ok: true, id: insertWork(work) };
}
