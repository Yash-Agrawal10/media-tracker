import { error, fail } from '@sveltejs/kit';
import type { Source } from '#lib/domain.ts';
import { isOneOf } from '#lib/type-guards.ts';
import { lookupWork, supportedSources } from '#lib/server/catalog.ts';
import { deleteEntry, findEntry, insertEntry, updateEntry } from '#lib/server/db/entries.ts';
import { upsertWork } from '#lib/server/db/works.ts';
import { parseEntryForm } from '#lib/server/entry-form.ts';
import type { Actions, PageServerLoad } from './$types';

function requireSource(source: string): Source {
	if (!isOneOf(supportedSources, source)) error(404, `Unsupported source "${source}"`);
	return source;
}

export const load: PageServerLoad = async ({ params }) => {
	const source = requireSource(params.source);
	const work = await lookupWork(source, params.externalId);
	if (!work) error(404, 'Work not found');

	const entry = findEntry(source, params.externalId) ?? null;
	return { work, entry };
};

/** Every action addresses the entry by the URL's work, never by an ID in the form. */
export const actions: Actions = {
	add: async ({ params, request }) => {
		const source = requireSource(params.source);

		const parsed = parseEntryForm(await request.formData());
		if (!parsed.ok) return fail(400, { message: parsed.message });

		const work = await lookupWork(source, params.externalId);
		if (!work) return fail(404, { message: 'Work not found.' });

		upsertWork(work);
		if (insertEntry(source, params.externalId, parsed.entry) === undefined) {
			return fail(409, { message: 'Already in your library.' });
		}

		return { notice: 'Added to your library.' };
	},

	update: async ({ params, request }) => {
		const source = requireSource(params.source);

		const parsed = parseEntryForm(await request.formData());
		if (!parsed.ok) return fail(400, { message: parsed.message });

		if (!updateEntry(source, params.externalId, parsed.entry)) {
			return fail(404, { message: 'Not in your library.' });
		}
		return { notice: 'Saved.' };
	},

	delete: async ({ params }) => {
		if (!deleteEntry(requireSource(params.source), params.externalId)) {
			return fail(404, { message: 'Not in your library.' });
		}
		return { notice: 'Removed from your library.' };
	}
};
