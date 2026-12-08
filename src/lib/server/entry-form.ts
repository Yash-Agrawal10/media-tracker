import { ratings, statuses } from '#lib/domain.ts';
import { isPartialDate } from '#lib/partial-date.ts';
import type { EntryFields } from '#lib/server/db/schema.ts';
import { isOneOf } from '#lib/type-guards.ts';
import { textField } from '#lib/server/form-data.ts';

export type ParseEntryFormResult = { ok: true; entry: EntryFields } | { ok: false; message: string };

/** Form values are untrusted strings, even with the browser's own checks. */
export function parseEntryForm(formData: FormData): ParseEntryFormResult {
	const status = textField(formData, 'status');
	const ratingText = textField(formData, 'rating');
	const finishedText = textField(formData, 'finished');
	const notesText = textField(formData, 'notes');
	// Our form always sends every field as text, so anything else is hand-crafted.
	if (
		status === undefined ||
		ratingText === undefined ||
		finishedText === undefined ||
		notesText === undefined
	) {
		return { ok: false, message: 'Malformed form submission.' };
	}

	// Empty optional fields mean "not set", which is null in the database.
	const rating = ratingText || null;
	// Hand-typed, so forgive stray spaces.
	const finished = finishedText.trim() || null;
	// Kept as typed, but whitespace alone counts as empty.
	const notes = notesText.trim() ? notesText : null;

	if (!isOneOf(statuses, status)) return { ok: false, message: 'Invalid status.' };
	if (rating !== null && !isOneOf(ratings, rating)) {
		return { ok: false, message: 'Invalid rating.' };
	}
	if (finished !== null && !isPartialDate(finished)) {
		return { ok: false, message: 'Date must be a real date like 2024, 2024-03 or 2024-03-15.' };
	}
	// The form hides the date unless the status is finished, but not before the
	// page has fully loaded.
	if (finished !== null && status !== 'finished') {
		return { ok: false, message: 'Only a finished entry can have a finished date.' };
	}

	return { ok: true, entry: { status, rating, finished, notes } };
}
