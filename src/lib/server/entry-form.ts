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
	const dateText = textField(formData, 'date');
	const notesText = textField(formData, 'notes');
	// Our form always sends every field as text, so anything else is hand-crafted.
	if (
		status === undefined ||
		ratingText === undefined ||
		dateText === undefined ||
		notesText === undefined
	) {
		return { ok: false, message: 'Malformed form submission.' };
	}

	// Empty optional fields mean "not set", which is null in the database.
	const rating = ratingText || null;
	// Hand-typed, so forgive stray spaces.
	const date = dateText.trim() || null;
	// Kept as typed, but whitespace alone counts as empty.
	const notes = notesText.trim() ? notesText : null;

	if (!isOneOf(statuses, status)) return { ok: false, message: 'Invalid status.' };
	if (rating !== null && !isOneOf(ratings, rating)) {
		return { ok: false, message: 'Invalid rating.' };
	}
	if (date !== null && !isPartialDate(date)) {
		return { ok: false, message: 'Date must be a real date like 2024, 2024-03 or 2024-03-15.' };
	}

	return { ok: true, entry: { status, rating, date, notes } };
}
