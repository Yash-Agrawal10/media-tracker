import { error } from '@sveltejs/kit';
import { mediums } from '#lib/domain.ts';
import { isOneOf } from '#lib/type-guards.ts';
import { searchWorks, sourceForMedium } from '#lib/server/catalog.ts';
import { findEntries } from '#lib/server/db/entries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const mediumParam = url.searchParams.get('medium');
	// The default only preselects the dropdown. It never triggers a search.
	const medium = mediumParam ?? mediums[0];
	if (!isOneOf(mediums, medium)) error(400, `Unknown medium "${medium}"`);

	const title = url.searchParams.get('title')?.trim() ?? '';
	const creator = url.searchParams.get('creator')?.trim() ?? '';

	// Without an explicit medium and title there's no search yet (null), as opposed
	// to a search with no results ([]).
	const found =
		mediumParam && title
			? await searchWorks({ medium, title, creator: creator || undefined })
			: null;

	const tracked = findEntries(sourceForMedium[medium], found?.map((r) => r.externalId) ?? []);
	const results =
		found?.map((result) => ({
			...result,
			entry: tracked.find((e) => e.work.externalId === result.externalId) ?? null
		})) ?? null;

	return { query: { medium, title, creator }, results };
};
