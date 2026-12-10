import { describe, expect, it } from 'vitest';
import { matches, readChoices, writeChoices, type Choices } from './filters';

describe('matches', () => {
	const entry = { status: 'finished', work: { medium: 'book' } } as const;
	const passes = (choices: Partial<Choices>) => matches(entry, choices);

	it('passes everything with nothing chosen', () => {
		expect(passes({})).toBe(true);
	});

	it('needs every chosen filter to pass', () => {
		expect(passes({ medium: 'book', status: 'finished' })).toBe(true);
		expect(passes({ medium: 'book', status: 'planned' })).toBe(false);
		expect(passes({ medium: 'album' })).toBe(false);
	});
});

describe('readChoices', () => {
	it('reads each filter from its key', () => {
		expect(readChoices(new URLSearchParams('medium=book&status=finished'))).toEqual({
			medium: 'book',
			status: 'finished'
		});
	});

	it('leaves out missing and bad values', () => {
		expect(readChoices(new URLSearchParams('medium=film'))).toEqual({});
	});
});

describe('writeChoices', () => {
	it('writes the chosen filters in a fixed order', () => {
		const params = new URLSearchParams();
		writeChoices(params, { status: 'planned', medium: 'album' });
		expect(params.toString()).toBe('medium=album&status=planned');
	});
});
