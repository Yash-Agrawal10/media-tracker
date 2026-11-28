import { parseView } from '#lib/library.ts';
import { listEntries } from '#lib/server/db/entries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	return { entries: listEntries(), view: parseView(url.searchParams) };
};
