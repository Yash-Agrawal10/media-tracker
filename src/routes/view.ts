// How the library page is filtered and sorted. The view lives in the URL, so
// refreshing, going back and bookmarking all keep it.
import { countryName } from '#lib/country.ts';
import { mediums, ratings } from '#lib/domain.ts';
import type { Country, Medium, Rating } from '#lib/domain.ts';
import { isOneOf } from '#lib/type-guards.ts';
import type { Entry, Work } from '#lib/server/db/schema.ts';
import { matches, readChoices, writeChoices, type Choices, type Filterable } from './filters';

export const sorts = ['added', 'rating', 'title', 'finished', 'released'] as const;
export type Sort = (typeof sorts)[number];

export const sortLabels: Record<Sort, string> = {
	added: 'Recently added',
	rating: 'Rating',
	title: 'Title',
	finished: 'Finished',
	released: 'Released'
};

/** Each sort's usual direction, then its reverse. */
export const directionLabels: Record<Sort, [string, string]> = {
	added: ['Newest first', 'Oldest first'],
	rating: ['Best first', 'Worst first'],
	title: ['A–Z', 'Z–A'],
	finished: ['Newest first', 'Oldest first'],
	released: ['Newest first', 'Oldest first']
};

/** `reverse` flips the sort's usual direction. */
export type View = { choices: Partial<Choices>; sort: Sort; reverse: boolean };

/** The view with one choice set, or cleared when `choice` is undefined. */
export function withChoice<K extends keyof Choices>(
	view: View,
	key: K,
	choice: Choices[K] | undefined
): View {
	const choices = { ...view.choices };
	if (choice === undefined) delete choices[key];
	else choices[key] = choice;
	return { ...view, choices };
}

/**
 * The view with a medium chosen, or none. Form only applies to shows, so it's
 * cleared for anything else, where its row is hidden.
 */
export function withMedium(view: View, medium: Medium | undefined): View {
	const next = withChoice(view, 'medium', medium);
	return medium === 'show' ? next : withChoice(next, 'form', undefined);
}

/**
 * Unknown values fall back to the default, so a bad link still shows the library.
 * Only reads `params`, so the page's read-only URL works too.
 */
export function parseView(params: Pick<URLSearchParams, 'get'>): View {
	const sort = params.get('sort');
	return {
		choices: readChoices(params),
		sort: sort !== null && isOneOf(sorts, sort) ? sort : 'added',
		reverse: params.get('reverse') === 'true'
	};
}

/** Leaves out defaults, so the plain library stays at "/". */
export function viewHref(view: View): string {
	const params = new URLSearchParams();
	writeChoices(params, view.choices);
	if (view.sort !== 'added') params.set('sort', view.sort);
	if (view.reverse) params.set('reverse', 'true');
	const query = params.toString();
	return query ? `/?${query}` : '/';
}

// The fields each function below reads, so its tests can pass small objects.
type Arrangeable = Filterable &
	Pick<Entry, 'rating' | 'finished'> & { work: Pick<Work, 'title' | 'released'> };
type WithMedium = { work: Pick<Work, 'medium'> };

/** Missing values go last whichever the direction */
function missingLast<T>(a: T | null, b: T | null, compare: (a: T, b: T) => number): number {
	if (a === null || b === null) return Number(a === null) - Number(b === null);
	return compare(a, b);
}

const rank = (rating: Rating) => ratings.indexOf(rating);

/**
 * Partial ISO dates compare as text. A less precise date sorts as the earliest
 * in its period, e.g. "2024" before "2024-03".
 */
const newestFirst = (a: string, b: string) => b.localeCompare(a);

/** Each compares in its usual direction, flipped when `dir` is -1. */
const comparators: Record<Sort, (a: Arrangeable, b: Arrangeable, dir: number) => number> = {
	// Entries arrive newest first, so keeping their order is enough.
	added: () => 0,
	// Best first.
	rating: (a, b, dir) => missingLast(a.rating, b.rating, (x, y) => dir * (rank(x) - rank(y))),
	title: (a, b, dir) => dir * a.work.title.localeCompare(b.work.title),
	// When the entry was finished, newest first.
	finished: (a, b, dir) =>
		missingLast(a.finished, b.finished, (x, y) => dir * newestFirst(x, y)),
	// When the work came out, newest first.
	released: (a, b, dir) =>
		missingLast(a.work.released, b.work.released, (x, y) => dir * newestFirst(x, y))
};

/** The entries the view shows, in its order. Expects entries newest first. */
export function arrange<T extends Arrangeable>(entries: T[], view: View): T[] {
	const shown = entries.filter((e) => matches(e, view.choices));
	// Sorting is stable, so ties keep this order: newest first, or oldest first
	// when reversed. That also makes reversing "Recently added" work.
	if (view.reverse) shown.reverse();
	const dir = view.reverse ? -1 : 1;
	return shown.sort((a, b) => comparators[view.sort](a, b, dir));
}

/**
 * How many entries the view shows. A chip's count is this for the view it
 * links to, so it says what clicking it would show.
 */
export function countShown(entries: Filterable[], view: View): number {
	return entries.filter((e) => matches(e, view.choices)).length;
}

/**
 * The mediums in the library, in the usual order. Medium chips come from this,
 * not the current filters, so they don't come and go while filtering.
 */
export function mediumsIn(entries: WithMedium[]): Medium[] {
	return mediums.filter((medium) => entries.some((e) => e.work.medium === medium));
}

/**
 * The country menu's options: the library's countries, plus the chosen one
 * (e.g. from a link, before any work from there is added), sorted by name.
 */
export function countryOptions(entries: Filterable[], chosen: Country | undefined): Country[] {
	const countries = new Set(entries.flatMap((e) => e.work.properties.country ?? []));
	if (chosen) countries.add(chosen);
	return [...countries].sort((a, b) => countryName(a).localeCompare(countryName(b)));
}

/**
 * Splits entries into one section per medium, in the usual medium order, keeping
 * each section's entries in the given order. Mediums without entries are left out.
 */
export function groupByMedium<T extends WithMedium>(entries: T[]) {
	return mediums
		.map((medium) => ({ medium, entries: entries.filter((e) => e.work.medium === medium) }))
		.filter((section) => section.entries.length > 0);
}
