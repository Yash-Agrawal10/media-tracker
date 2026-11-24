import { error, fail, redirect } from '@sveltejs/kit';
import { isOneOf } from '#lib/type-guards.ts';
import { ensureWork, lookupWork, supportedSources } from '#lib/server/catalog.ts';
import { findEntryForWork, insertEntry } from '#lib/server/db/entries.ts';
import { parseEntryForm } from '#lib/server/entry-form.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	if (!isOneOf(supportedSources, params.source)) error(404, `Unsupported source "${params.source}"`);

	const work = await lookupWork(params.source, params.externalId);
	if (!work) error(404, 'Work not found');

	// Find by fetched external ID, not requested, since sources can redirect IDs.
	const entry = findEntryForWork(work.source, work.externalId);

	return { work, status: entry?.status ?? null };
};

export const actions: Actions = {
	default: async ({ params, request }) => {
		if (!isOneOf(supportedSources, params.source)) error(404, `Unsupported source "${params.source}"`);

		const parsed = parseEntryForm(await request.formData());
		if (!parsed.ok) return fail(400, { message: parsed.message });

		const work = await ensureWork(params.source, params.externalId);
		if (!work.ok) return fail(404, { message: 'Work not found.' });

		const inserted = insertEntry(work.id, parsed.entry);
		if (!inserted.ok) return fail(409, { message: 'Already in your library.' });

		redirect(303, '/');
	}
};
