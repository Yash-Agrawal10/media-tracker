import { error } from '@sveltejs/kit';
import { isOneOf } from '#lib/type-guards.ts';
import { searchWorks, sourceForType, supportedTypes } from '#lib/server/catalog.ts';
import { findStatuses } from '#lib/server/db/entries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const typeParam = url.searchParams.get('type');
	// The default only preselects the dropdown. It never triggers a search.
	const type = typeParam ?? supportedTypes[0];
	if (!isOneOf(supportedTypes, type)) error(400, `Unsupported type "${type}"`);

	const title = url.searchParams.get('title')?.trim() ?? '';
	const creator = url.searchParams.get('creator')?.trim() ?? '';

	// Without an explicit type and title there's no search yet (null), as opposed
	// to a search with no results ([]).
	const found =
		typeParam && title ? await searchWorks(type, { title, creator: creator || undefined }) : null;

	// Marks results already in the library with their status.
	const statuses = findStatuses(sourceForType[type], found?.map((r) => r.externalId) ?? []);
	const results = found?.map((r) => ({ ...r, status: statuses.get(r.externalId) ?? null })) ?? null;

	return { types: supportedTypes, query: { type, title, creator }, results };
};
