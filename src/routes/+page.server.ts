import { listEntriesWithWorks } from '#lib/server/db/entries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	return { entries: listEntriesWithWorks() };
};
