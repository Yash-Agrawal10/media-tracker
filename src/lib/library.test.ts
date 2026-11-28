import { describe, expect, it } from 'vitest';
import { arrange, parseView, viewHref, type View } from './library';

const everything: View = { type: null, status: null, sort: 'added', reverse: false };

describe('parseView', () => {
	it('defaults to everything, recently added', () => {
		expect(parseView(new URLSearchParams())).toEqual(everything);
	});

	it('reads each parameter', () => {
		expect(
			parseView(new URLSearchParams('type=book&status=finished&sort=rating&reverse=true'))
		).toEqual({ type: 'book', status: 'finished', sort: 'rating', reverse: true });
	});

	it('falls back to the default for unknown values', () => {
		const params = new URLSearchParams('type=film&status=done&sort=random&reverse=yes');
		expect(parseView(params)).toEqual(everything);
	});
});

describe('viewHref', () => {
	it('is the plain library for the default view', () => {
		expect(viewHref(everything)).toBe('/');
	});

	it('includes only what differs from the default', () => {
		expect(viewHref({ ...everything, status: 'planned' })).toBe('/?status=planned');
		expect(viewHref({ type: 'album', status: 'dropped', sort: 'title', reverse: true })).toBe(
			'/?type=album&status=dropped&sort=title&reverse=true'
		);
	});

	it('round-trips through parseView', () => {
		const view: View = { type: 'book', status: 'in_progress', sort: 'date', reverse: true };
		expect(parseView(new URL(viewHref(view), 'http://x').searchParams)).toEqual(view);
	});
});

describe('arrange', () => {
	// Newest first, as the library lists them.
	const entries = [
		{ title: 'Blonde', type: 'album', status: 'finished', rating: 'liked', date: '2024-03', year: 2016 },
		{ title: 'Jade City', type: 'book', status: 'in_progress', rating: null, date: null, year: 2017 },
		{ title: 'Kid A', type: 'album', status: 'finished', rating: 'loved', date: '2023', year: 2000 },
		{ title: 'Amnesiac', type: 'album', status: 'planned', rating: 'liked', date: '2024-11-02', year: null }
	] as const;
	const titles = (view: Partial<View>) =>
		arrange([...entries], { ...everything, ...view }).map((e) => e.title);

	it('keeps everything, newest first, by default', () => {
		expect(titles({})).toEqual(['Blonde', 'Jade City', 'Kid A', 'Amnesiac']);
	});

	it('filters by type and status, together or alone', () => {
		expect(titles({ type: 'album' })).toEqual(['Blonde', 'Kid A', 'Amnesiac']);
		expect(titles({ status: 'finished' })).toEqual(['Blonde', 'Kid A']);
		expect(titles({ type: 'book', status: 'finished' })).toEqual([]);
	});

	it('sorts by rating, best first, ties newest first, unrated last', () => {
		expect(titles({ sort: 'rating' })).toEqual(['Kid A', 'Blonde', 'Amnesiac', 'Jade City']);
	});

	it('sorts by title', () => {
		expect(titles({ sort: 'title' })).toEqual(['Amnesiac', 'Blonde', 'Jade City', 'Kid A']);
	});

	it('sorts by date, newest first, undated last', () => {
		expect(titles({ sort: 'date' })).toEqual(['Amnesiac', 'Blonde', 'Kid A', 'Jade City']);
	});

	it('sorts by release year, newest first, unknown last', () => {
		expect(titles({ sort: 'released' })).toEqual(['Jade City', 'Blonde', 'Kid A', 'Amnesiac']);
	});

	describe('reversed', () => {
		it('puts the oldest first', () => {
			expect(titles({ reverse: true })).toEqual(['Amnesiac', 'Kid A', 'Jade City', 'Blonde']);
		});

		it('sorts by rating, worst first, ties oldest first, unrated still last', () => {
			expect(titles({ sort: 'rating', reverse: true })).toEqual([
				'Amnesiac',
				'Blonde',
				'Kid A',
				'Jade City'
			]);
		});

		it('sorts by title, Z to A', () => {
			expect(titles({ sort: 'title', reverse: true })).toEqual([
				'Kid A',
				'Jade City',
				'Blonde',
				'Amnesiac'
			]);
		});

		it('sorts by release year, oldest first, unknown still last', () => {
			expect(titles({ sort: 'released', reverse: true })).toEqual([
				'Kid A',
				'Blonde',
				'Jade City',
				'Amnesiac'
			]);
		});

		it('sorts by date, oldest first, undated still last', () => {
			expect(titles({ sort: 'date', reverse: true })).toEqual([
				'Kid A',
				'Blonde',
				'Amnesiac',
				'Jade City'
			]);
		});
	});

	it('leaves the given list alone', () => {
		const list = [...entries];
		arrange(list, { ...everything, sort: 'title' });
		expect(list.map((e) => e.title)).toEqual(['Blonde', 'Jade City', 'Kid A', 'Amnesiac']);
	});
});
