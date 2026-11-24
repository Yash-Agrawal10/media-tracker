import { error } from '@sveltejs/kit';
import { searchWorks, supportedTypes, type WorkType } from '#lib/server/catalog.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const typeParam = url.searchParams.get('type');
	// The default only preselects the dropdown. It never triggers a search.
	const type = typeParam ?? supportedTypes[0];
	if (!isSupportedType(type)) error(400, `Unsupported type "${type}"`);

	const title = url.searchParams.get('title')?.trim() ?? '';
	const creator = url.searchParams.get('creator')?.trim() ?? '';

	// Without an explicit type and title there's no search yet (null), as opposed
	// to a search with no results ([]).
	const results =
		typeParam && title ? await searchWorks(type, { title, creator: creator || undefined }) : null;

	return { types: supportedTypes, query: { type, title, creator }, results };
};

function isSupportedType(type: string): type is WorkType {
	return (supportedTypes as string[]).includes(type);
}
