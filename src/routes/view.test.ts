import { describe, expect, it } from 'vitest';
import {
	arrange,
	filterCounts,
	groupByMedium,
	parseView,
	countryOptions,
	viewHref,
	withChoice,
	withMedium,
	type View
} from './view';

const everything: View = { choices: {}, sort: 'added', reverse: false };

describe('parseView', () => {
	it('defaults to everything, recently added', () => {
		expect(parseView(new URLSearchParams())).toEqual(everything);
	});

	it('reads each parameter', () => {
		expect(
			parseView(new URLSearchParams('medium=book&status=finished&sort=rating&reverse=true'))
		).toEqual({ choices: { medium: 'book', status: 'finished' }, sort: 'rating', reverse: true });
	});

	it('falls back to the default for unknown values', () => {
		const params = new URLSearchParams('medium=film&status=done&sort=random&reverse=yes');
		expect(parseView(params)).toEqual(everything);
	});
});

describe('viewHref', () => {
	it('is the plain library for the default view', () => {
		expect(viewHref(everything)).toBe('/');
	});

	it('includes only what differs from the default', () => {
		expect(viewHref({ ...everything, choices: { status: 'planned' } })).toBe('/?status=planned');
		expect(
			viewHref({ choices: { medium: 'album', status: 'dropped' }, sort: 'title', reverse: true })
		).toBe('/?medium=album&status=dropped&sort=title&reverse=true');
	});

	it('round-trips through parseView', () => {
		const view: View = {
			choices: { medium: 'book', status: 'in_progress' },
			sort: 'finished',
			reverse: true
		};
		expect(parseView(new URL(viewHref(view), 'http://x').searchParams)).toEqual(view);
	});
});

describe('withChoice', () => {
	it('sets and clears one choice, keeping the rest', () => {
		const view = withChoice(everything, 'medium', 'book');
		expect(withChoice(view, 'status', 'planned').choices).toEqual({
			medium: 'book',
			status: 'planned'
		});
		expect(withChoice(view, 'medium', undefined).choices).toEqual({});
	});
});

describe('withMedium', () => {
	const animation: View = {
		...everything,
		choices: { medium: 'show', form: 'animation', country: 'JP' }
	};

	it('keeps the form for shows', () => {
		expect(withMedium(animation, 'show').choices).toEqual(animation.choices);
	});

	it('clears the form for anything else, keeping the country', () => {
		expect(withMedium(animation, 'book').choices).toEqual({ medium: 'book', country: 'JP' });
		expect(withMedium(animation, undefined).choices).toEqual({ country: 'JP' });
	});
});

describe('countryOptions', () => {
	const withCountries = (country?: string[]) => ({
		status: 'finished' as const,
		work: { medium: 'show' as const, properties: { country } }
	});

	it('lists each country in the library once, by name', () => {
		const entries = [withCountries(['US']), withCountries(['JP', 'US']), withCountries()];
		// Japan, United States.
		expect(countryOptions(entries, undefined)).toEqual(['JP', 'US']);
	});

	it('includes the chosen country even when no entry has it', () => {
		expect(countryOptions([withCountries(['US'])], 'FR')).toEqual(['FR', 'US']);
	});
});

describe('arrange', () => {
	// Newest first, as the library lists them.
	const entries = [
		{ status: 'finished', rating: 'liked', finished: '2024-03', work: { title: 'Blonde', medium: 'album', released: '2016-08-20', properties: {} } },
		{ status: 'in_progress', rating: null, finished: null, work: { title: 'Jade City', medium: 'book', released: '2017', properties: {} } },
		{ status: 'finished', rating: 'loved', finished: '2023', work: { title: 'Kid A', medium: 'album', released: '2000-10-02', properties: {} } },
		{ status: 'finished', rating: 'liked', finished: '2024-11-02', work: { title: 'Amnesiac', medium: 'album', released: null, properties: {} } }
	] as const;
	const titles = (view: Partial<View>) =>
		arrange([...entries], { ...everything, ...view }).map((e) => e.work.title);

	it('keeps everything, newest first, by default', () => {
		expect(titles({})).toEqual(['Blonde', 'Jade City', 'Kid A', 'Amnesiac']);
	});

	it('filters by medium and status, together or alone', () => {
		expect(titles({ choices: { medium: 'album' } })).toEqual(['Blonde', 'Kid A', 'Amnesiac']);
		expect(titles({ choices: { status: 'finished' } })).toEqual(['Blonde', 'Kid A', 'Amnesiac']);
		expect(titles({ choices: { medium: 'book', status: 'finished' } })).toEqual([]);
	});

	it('sorts by rating, best first, ties newest first, unrated last', () => {
		expect(titles({ sort: 'rating' })).toEqual(['Kid A', 'Blonde', 'Amnesiac', 'Jade City']);
	});

	it('sorts by title', () => {
		expect(titles({ sort: 'title' })).toEqual(['Amnesiac', 'Blonde', 'Jade City', 'Kid A']);
	});

	it('sorts by finished date, newest first, undated last', () => {
		expect(titles({ sort: 'finished' })).toEqual(['Amnesiac', 'Blonde', 'Kid A', 'Jade City']);
	});

	it('sorts by release date, newest first, unknown last', () => {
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

		it('sorts by release date, oldest first, unknown still last', () => {
			expect(titles({ sort: 'released', reverse: true })).toEqual([
				'Kid A',
				'Blonde',
				'Jade City',
				'Amnesiac'
			]);
		});

		it('sorts by finished date, oldest first, undated still last', () => {
			expect(titles({ sort: 'finished', reverse: true })).toEqual([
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
		expect(list.map((e) => e.work.title)).toEqual(['Blonde', 'Jade City', 'Kid A', 'Amnesiac']);
	});
});

describe('filterCounts', () => {
	const entries = [
		{ status: 'finished', work: { medium: 'album', properties: {} } },
		{ status: 'planned', work: { medium: 'album', properties: {} } },
		{ status: 'finished', work: { medium: 'book', properties: {} } }
	] as const;
	const counts = (view: Partial<View>) => filterCounts([...entries], { ...everything, ...view });

	it('counts everything, each medium in the library, and each status', () => {
		expect(counts({})).toEqual({
			all: 3,
			mediums: [
				{ medium: 'album', count: 2 },
				{ medium: 'book', count: 1 }
			],
			anyStatus: 3,
			statuses: [
				{ status: 'planned', count: 1 },
				{ status: 'in_progress', count: 0 },
				{ status: 'finished', count: 2 },
				{ status: 'dropped', count: 0 }
			]
		});
	});

	it('counts statuses within the chosen medium only', () => {
		const { anyStatus, statuses } = counts({ choices: { medium: 'book' } });
		expect(anyStatus).toBe(1);
		expect(statuses.find((s) => s.status === 'finished')?.count).toBe(1);
	});

	it('counts mediums across every status, whichever status is chosen', () => {
		expect(counts({ choices: { status: 'planned' } }).mediums).toEqual(counts({}).mediums);
	});
});

describe('groupByMedium', () => {
	it('makes a section per medium in the usual order, keeping entry order', () => {
		const entries = [
			{ title: 'Dune', work: { medium: 'book' } },
			{ title: 'Kid A', work: { medium: 'album' } },
			{ title: 'Blonde', work: { medium: 'album' } }
		] as const;
		expect(groupByMedium([...entries])).toEqual([
			{ medium: 'album', entries: [entries[1], entries[2]] },
			{ medium: 'book', entries: [entries[0]] }
		]);
	});

	it('leaves out mediums without entries', () => {
		expect(groupByMedium([])).toEqual([]);
	});
});
