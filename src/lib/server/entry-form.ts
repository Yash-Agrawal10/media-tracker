import { partialDatePattern, ratings, statuses } from '#lib/domain.ts';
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
	if (date !== null && !isValidDate(date)) {
		return { ok: false, message: 'Date must be a real date like 2024, 2024-03 or 2024-03-15.' };
	}

	return { ok: true, entry: { status, rating, date, notes } };
}

const datePattern = new RegExp(`^${partialDatePattern}$`);

/**
 * Date.UTC rolls invalid days over (2024-02-30 becomes March 1), so a changed
 * month or day means the input wasn't a real date.
 */
function isValidDate(date: string): boolean {
	const match = datePattern.exec(date);
	if (!match) return false;
	const [, year, month = '01', day = '01'] = match;
	const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
	return parsed.getUTCMonth() === Number(month) - 1 && parsed.getUTCDate() === Number(day);
}
