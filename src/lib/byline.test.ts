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

	it('is empty without credits', () => {
		expect(byline('album', {})).toBe('');
		expect(byline('album', { artist: [] })).toBe('');
	});
});
