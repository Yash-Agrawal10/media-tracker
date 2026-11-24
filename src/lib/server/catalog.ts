import { findWorkId, insertWork, type Source } from '#lib/server/db/works.ts';
import { workTypes } from '#lib/server/db/schema.ts';
import { fake } from '#lib/server/sources/fake.ts';
import type { SearchQuery, SourceClient } from '#lib/server/sources/types.ts';

export type WorkType = (typeof workTypes)[number];

// Where new works of each type are searched for.
const sourceForType: Record<WorkType, Source> = {
	album: 'musicbrainz',
	book: 'openlibrary',
	anime: 'tmdb'
};

// Sources without a client yet are missing.
// Eventually partial will be removed.
const clients: Partial<Record<Source, SourceClient>> = {
	// TODO: Switch to real API instead of fake testing client.
	musicbrainz: fake
};

// Types that can be searched, i.e. whose source has a client.
export const supportedTypes = workTypes.filter((type) => clients[sourceForType[type]]);

function clientFor(source: Source): SourceClient {
	const client = clients[source];
	if (!client) throw new Error(`No client for source "${source}"`);
	return client;
}

// The two checks below are for untrusted strings, e.g. from a URL.

export function isSupportedType(type: string): type is WorkType {
	return (supportedTypes as string[]).includes(type);
}

export function isSupportedSource(source: string): source is Source {
	// Object.hasOwn skips inherited keys like "toString".
	return Object.hasOwn(clients, source);
}

export function searchWorks(type: WorkType, query: SearchQuery) {
	return clientFor(sourceForType[type]).search(query);
}

export function lookupWork(source: Source, externalId: string) {
	return clientFor(source).lookup(externalId);
}

export type EnsureWorkResult = { ok: true; id: number } | { ok: false; reason: 'not_found' };

export async function ensureWork(source: Source, externalId: string): Promise<EnsureWorkResult> {
	const existingId = findWorkId(source, externalId);
	if (existingId !== undefined) return { ok: true, id: existingId };

	const work = await clientFor(source).lookup(externalId);
	if (!work) return { ok: false, reason: 'not_found' };

	insertWork(work);
	// Find by fetched external ID, not requested, since sources can redirect IDs.
	const id = findWorkId(work.source, work.externalId);
	if (id === undefined) throw new Error(`Work ${work.source}/${work.externalId} missing after insert`);
	return { ok: true, id };
}
