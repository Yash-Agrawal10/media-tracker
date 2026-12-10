import { describe, expect, it } from 'vitest';
import { matches, readChoices, writeChoices, type Choices, type Filterable } from './filters';

describe('matches', () => {
	const entry: Filterable = {
		status: 'finished',
		work: { medium: 'show', properties: { form: 'animation', country: ['JP', 'US'] } }
	};
	const passes = (choices: Partial<Choices>) => matches(entry, choices);

	it('passes everything with nothing chosen', () => {
		expect(passes({})).toBe(true);
	});

	it('needs every chosen filter to pass', () => {
		expect(passes({ medium: 'show', status: 'finished' })).toBe(true);
		expect(passes({ medium: 'show', status: 'planned' })).toBe(false);
		expect(passes({ medium: 'album' })).toBe(false);
	});

	it('checks the form', () => {
		expect(passes({ form: 'animation' })).toBe(true);
		expect(passes({ form: 'live_action' })).toBe(false);
	});

	it('passes any of the countries', () => {
		expect(passes({ country: 'JP' })).toBe(true);
		expect(passes({ country: 'US' })).toBe(true);
		expect(passes({ country: 'KR' })).toBe(false);
	});

	it("fails a form or country for works that don't have one", () => {
		const book = { status: 'finished', work: { medium: 'book', properties: {} } } as const;
		expect(matches(book, { form: 'animation' })).toBe(false);
		expect(matches(book, { country: 'JP' })).toBe(false);
	});
});

describe('readChoices', () => {
	it('reads each filter from its key', () => {
		const params = new URLSearchParams('medium=show&status=finished&form=animation&country=JP');
		expect(readChoices(params)).toEqual({
			medium: 'show',
			status: 'finished',
			form: 'animation',
			country: 'JP'
		});
	});

	it('leaves out missing and bad values', () => {
		expect(readChoices(new URLSearchParams('medium=film&form=cartoon&country=Japan'))).toEqual({});
	});
});

describe('writeChoices', () => {
	it('writes the chosen filters in a fixed order', () => {
		const params = new URLSearchParams();
		writeChoices(params, { status: 'planned', medium: 'album' });
		expect(params.toString()).toBe('medium=album&status=planned');
	});
});
