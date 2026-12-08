import { describe, expect, it } from 'vitest';
import { byline } from './byline';

describe('byline', () => {
	it("joins the names of the medium's credits, in order", () => {
		const author = [
			{ id: 'a', name: 'Neil Gaiman' },
			{ id: 'b', name: 'Terry Pratchett' }
		];
		expect(byline('book', { author })).toBe('Neil Gaiman, Terry Pratchett');
	});

	it("ignores credits that aren't in the medium's byline", () => {
		expect(byline('album', { author: [{ id: 'a', name: 'Neil Gaiman' }] })).toBe('');
	});

	it('uses the first byline credit that has names', () => {
		const company = [{ id: '1', name: 'MAPPA' }];
		expect(byline('show', { creator: [{ id: '2', name: 'Vince Gilligan' }], company })).toBe(
			'Vince Gilligan'
		);
		expect(byline('show', { creator: [], company })).toBe('MAPPA');
		expect(byline('show', { company })).toBe('MAPPA');
	});

	it('is empty without credits', () => {
		expect(byline('album', {})).toBe('');
		expect(byline('album', { artist: [] })).toBe('');
	});
});
