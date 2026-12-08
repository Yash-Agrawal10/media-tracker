// Partial ISO dates, "2024", "2024-03" or "2024-03-15": a date known to the
// year, month or day. Plain data and functions, so pages can import them too.

/**
 * The shape of a partial date, capturing the year, month and day. A string
 * rather than a RegExp so a form can also use it as an input's `pattern`,
 * which browsers match against the whole value.
 */
export const partialDatePattern = String.raw`(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?`;

const wholeValue = new RegExp(`^${partialDatePattern}$`);

/**
 * Whether the text is a partial date that exists, not just one with the right
 * shape like "2024-02-30". The database's CHECK on dates matches this.
 */
export function isPartialDate(text: string): boolean {
	const match = wholeValue.exec(text);
	if (!match) return false;
	const [, year, month = '01', day = '01'] = match;
	// Date.UTC rolls invalid days over (2024-02-30 becomes March 1), so a changed
	// month or day means the input wasn't a real date.
	const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
	return parsed.getUTCMonth() === Number(month) - 1 && parsed.getUTCDate() === Number(day);
}

/** The year of a partial date, e.g. to show only the year a work came out. */
export function yearOf(date: string): string {
	return date.slice(0, 4);
}
