import { error, fail } from '@sveltejs/kit';
import type { Source } from '#lib/domain.ts';
import { isOneOf } from '#lib/type-guards.ts';
import { ensureWork, lookupWork, supportedSources } from '#lib/server/catalog.ts';
import {
	deleteEntry,
	findEntryForWork,
	insertEntry,
	updateEntry
} from '#lib/server/db/entries.ts';
import { parseEntryForm } from '#lib/server/entry-form.ts';
import type { Actions, PageServerLoad } from './$types';

function requireSource(source: string): Source {
	if (!isOneOf(supportedSources, source)) error(404, `Unsupported source "${source}"`);
	return source;
}

export const load: PageServerLoad = async ({ params }) => {
	const work = await lookupWork(requireSource(params.source), params.externalId);
	if (!work) error(404, 'Work not found');

	// Find by fetched external ID, not requested, since sources can redirect IDs.
	const entry = findEntryForWork(work.source, work.externalId) ?? null;

	return { work, entry };
};

// Update and delete find the entry from the URL, never from an ID in the form.
export const actions: Actions = {
	add: async ({ params, request }) => {
		const source = requireSource(params.source);

		const parsed = parseEntryForm(await request.formData());
		if (!parsed.ok) return fail(400, { message: parsed.message });

		const work = await ensureWork(source, params.externalId);
		if (!work.ok) return fail(404, { message: 'Work not found.' });

		const inserted = insertEntry(work.id, parsed.entry);
		if (!inserted.ok) return fail(409, { message: 'Already in your library.' });

		return { notice: 'Added to your library.' };
	},

	update: async ({ params, request }) => {
		const source = requireSource(params.source);

		const parsed = parseEntryForm(await request.formData());
		if (!parsed.ok) return fail(400, { message: parsed.message });

		const entry = findEntryForWork(source, params.externalId);
		if (!entry) return fail(404, { message: 'Not in your library.' });

		updateEntry(entry.id, parsed.entry);
		return { notice: 'Saved.' };
	},

	delete: async ({ params }) => {
		const entry = findEntryForWork(requireSource(params.source), params.externalId);
		if (!entry) return fail(404, { message: 'Not in your library.' });

		deleteEntry(entry.id);
		return { notice: 'Removed from your library.' };
	}
};
