import { describe, expect, it } from 'vitest';
import { partialDatePattern } from '#lib/domain.ts';
import { parseEntryForm } from './entry-form';

// A submission like the real form's, where every field is present.
function submit(fields: Partial<Record<string, string>> = {}): FormData {
	const formData = new FormData();
	const values = { status: 'planned', rating: '', date: '', notes: '', ...fields };
	for (const [name, value] of Object.entries(values)) {
		if (value !== undefined) formData.set(name, value);
	}
	return formData;
}

function parsedEntry(fields: Partial<Record<string, string>>) {
	const result = parseEntryForm(submit(fields));
	if (!result.ok) throw new Error(`Expected a valid form, got: ${result.message}`);
	return result.entry;
}

function errorFor(formData: FormData): string {
	const result = parseEntryForm(formData);
	if (result.ok) throw new Error('Expected the form to be rejected');
	return result.message;
}

describe('parseEntryForm', () => {
	it('parses a fully filled form', () => {
		expect(
			parsedEntry({ status: 'finished', rating: 'loved', date: '2024-03-15', notes: 'Great' })
		).toEqual({ status: 'finished', rating: 'loved', date: '2024-03-15', notes: 'Great' });
	});

	it('stores empty optional fields as null', () => {
		expect(parsedEntry({})).toEqual({ status: 'planned', rating: null, date: null, notes: null });
	});

	describe('malformed submissions', () => {
		it.each(['status', 'rating', 'date', 'notes'])('rejects a missing %s field', (name) => {
			expect(errorFor(submit({ [name]: undefined }))).toBe('Malformed form submission.');
		});

		it('rejects a file in place of text', () => {
			const formData = submit();
			formData.set('notes', new File(['data'], 'notes.txt'));
			expect(errorFor(formData)).toBe('Malformed form submission.');
		});
	});

	describe('status', () => {
		it.each(['planned', 'in_progress', 'finished', 'dropped'])('accepts %s', (status) => {
			expect(parsedEntry({ status }).status).toBe(status);
		});

		it.each(['', 'done', 'Planned', ' planned'])('rejects %j', (status) => {
			expect(errorFor(submit({ status }))).toBe('Invalid status.');
		});
	});

	describe('rating', () => {
		it.each(['loved', 'liked', 'fine', 'disliked'])('accepts %s', (rating) => {
			expect(parsedEntry({ rating }).rating).toBe(rating);
		});

		it.each(['great', 'Loved', ' loved'])('rejects %j', (rating) => {
			expect(errorFor(submit({ rating }))).toBe('Invalid rating.');
		});
	});

	describe('date', () => {
		it.each(['2024', '2024-03', '2024-03-15', '2024-02-29', '2023-12-31'])(
			'accepts %s',
			(date) => {
				expect(parsedEntry({ date }).date).toBe(date);
			}
		);

		it('trims stray spaces, since dates are typed by hand', () => {
			expect(parsedEntry({ date: ' 2024-03 ' }).date).toBe('2024-03');
		});

		it('treats whitespace alone as no date', () => {
			expect(parsedEntry({ date: '   ' }).date).toBeNull();
		});

		it.each([
			['2024-3', 'single-digit month'],
			['24', 'two-digit year'],
			['2024/03/15', 'wrong separator'],
			['2024-03-15T10:00', 'time included'],
			['2024-13', 'month 13'],
			['2024-00', 'month 0'],
			['2024-02-30', 'February 30'],
			['2023-02-29', 'February 29 outside a leap year'],
			['2024-04-31', 'April 31'],
			['2024-01-00', 'day 0'],
			['march', 'not a date']
		])('rejects %s (%s)', (date) => {
			expect(errorFor(submit({ date }))).toMatch(/^Date must be a real date/);
		});

		// The form shares the parser's pattern. Browsers match it against the whole
		// value with the v flag, and only check the shape: real dates are the
		// parser's job, so e.g. 2024-13 passes the browser but not the parser.
		describe('in the browser', () => {
			const browserAccepts = (date: string) =>
				new RegExp(`^(?:${partialDatePattern})$`, 'v').test(date);

			it.each(['2024', '2024-03', '2024-03-15', '2024-13'])('accepts the shape of %s', (date) => {
				expect(browserAccepts(date)).toBe(true);
			});

			it.each(['2024-3', '24', '2024/03/15', '2024-03-15T10:00', 'march'])('rejects %s', (date) => {
				expect(browserAccepts(date)).toBe(false);
			});
		});
	});

	describe('notes', () => {
		it('keeps notes exactly as typed', () => {
			const notes = '  line one\n\n  line two  ';
			expect(parsedEntry({ notes }).notes).toBe(notes);
		});

		it('treats whitespace alone as no notes', () => {
			expect(parsedEntry({ notes: ' \n\t ' }).notes).toBeNull();
		});
	});
});
