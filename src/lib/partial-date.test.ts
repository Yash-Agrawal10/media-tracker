import { describe, expect, it } from 'vitest';
import { isPartialDate, partialDatePattern } from './partial-date';

describe('isPartialDate', () => {
	it.each(['2024', '2024-03', '2024-03-15', '2024-02-29', '2023-12-31'])('accepts %s', (text) => {
		expect(isPartialDate(text)).toBe(true);
	});

	it.each([
		['2024-3', 'single-digit month'],
		['24', 'two-digit year'],
		['2024/03/15', 'wrong separator'],
		['2024-03-15T10:00', 'time included'],
		[' 2024', 'surrounding space'],
		['', 'empty'],
		['2024-13', 'month 13'],
		['2024-00', 'month 0'],
		['2024-02-30', 'February 30'],
		['2023-02-29', 'February 29 outside a leap year'],
		['2024-04-31', 'April 31'],
		['2024-01-00', 'day 0'],
		['march', 'not a date']
	])('rejects %j (%s)', (text) => {
		expect(isPartialDate(text)).toBe(false);
	});
});

// Browsers match an input's pattern against the whole value with the v flag,
// and only check the shape: real dates are `isPartialDate`'s job, so e.g.
// 2024-13 passes the browser but not `isPartialDate`.
describe('partialDatePattern in the browser', () => {
	const browserAccepts = (text: string) =>
		new RegExp(`^(?:${partialDatePattern})$`, 'v').test(text);

	it.each(['2024', '2024-03', '2024-03-15', '2024-13'])('accepts the shape of %s', (text) => {
		expect(browserAccepts(text)).toBe(true);
	});

	it.each(['2024-3', '24', '2024/03/15', '2024-03-15T10:00', 'march'])('rejects %s', (text) => {
		expect(browserAccepts(text)).toBe(false);
	});
});
