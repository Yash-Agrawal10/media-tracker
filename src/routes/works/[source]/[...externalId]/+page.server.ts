import { error } from '@sveltejs/kit';
import { isOneOf } from '#lib/is-one-of.ts';
import { lookupWork, supportedSources } from '#lib/server/catalog.ts';
import { findEntryForWork } from '#lib/server/db/entries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	if (!isOneOf(supportedSources, params.source)) error(404, `Unsupported source "${params.source}"`);

	const work = await lookupWork(params.source, params.externalId);
	if (!work) error(404, 'Work not found');

	// Find by fetched external ID, not requested, since sources can redirect IDs.
	const entry = findEntryForWork(work.source, work.externalId);

	return { work, status: entry?.status ?? null };
};
