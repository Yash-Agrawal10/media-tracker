import { error } from '@sveltejs/kit';
import { workTypes } from '#lib/domain.ts';
import { isOneOf } from '#lib/type-guards.ts';
import { searchWorks, sourceForType } from '#lib/server/catalog.ts';
import { findEntries } from '#lib/server/db/entries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const typeParam = url.searchParams.get('type');
	// The default only preselects the dropdown. It never triggers a search.
	const type = typeParam ?? workTypes[0];
	if (!isOneOf(workTypes, type)) error(400, `Unknown type "${type}"`);

	const title = url.searchParams.get('title')?.trim() ?? '';
	const creator = url.searchParams.get('creator')?.trim() ?? '';

	// Without an explicit type and title there's no search yet (null), as opposed
	// to a search with no results ([]).
	const found =
		typeParam && title ? await searchWorks(type, { title, creator: creator || undefined }) : null;

	const tracked = findEntries(sourceForType[type], found?.map((r) => r.externalId) ?? []);
	const results =
		found?.map((result) => ({
			...result,
			entry: tracked.find((e) => e.work.externalId === result.externalId) ?? null
		})) ?? null;

	return { query: { type, title, creator }, results };
};
