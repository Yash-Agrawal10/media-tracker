import { describe, expect, it } from 'vitest';
import { parseEntryForm } from './entry-form';

// A submission like the real form's, where every field is present.
function submit(fields: Partial<Record<string, string>> = {}): FormData {
	const formData = new FormData();
	const values = { status: 'planned', rating: '', finished: '', notes: '', ...fields };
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
			parsedEntry({ status: 'finished', rating: 'loved', finished: '2024-03-15', notes: 'Great' })
		).toEqual({ status: 'finished', rating: 'loved', finished: '2024-03-15', notes: 'Great' });
	});

	it('stores empty optional fields as null', () => {
		expect(parsedEntry({})).toEqual({ status: 'planned', rating: null, finished: null, notes: null });
	});

	describe('malformed submissions', () => {
		it.each(['status', 'rating', 'finished', 'notes'])('rejects a missing %s field', (name) => {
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

	describe('finished date', () => {
		const finishedOn = (finished: string) => parsedEntry({ status: 'finished', finished });

		it.each(['2024', '2024-03', '2024-03-15', '2024-02-29', '2023-12-31'])(
			'accepts %s',
			(date) => {
				expect(finishedOn(date).finished).toBe(date);
			}
		);

		it('trims stray spaces, since dates are typed by hand', () => {
			expect(finishedOn(' 2024-03 ').finished).toBe('2024-03');
		});

		it('treats whitespace alone as no date', () => {
			expect(finishedOn('   ').finished).toBeNull();
		});

		// Which dates are real is tested with `isPartialDate`.
		it.each(['2024-3', '2024-02-30'])('rejects %s with a message', (date) => {
			expect(errorFor(submit({ status: 'finished', finished: date }))).toMatch(
				/^Date must be a real date/
			);
		});

		it.each(['planned', 'in_progress', 'dropped'])('rejects a date when %s', (status) => {
			expect(errorFor(submit({ status, finished: '2024' }))).toBe(
				'Only a finished entry can have a finished date.'
			);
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
