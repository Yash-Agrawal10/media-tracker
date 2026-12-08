// How the library page is filtered and sorted. The view lives in the URL, so
// refreshing, going back and bookmarking all keep it.
import { mediums, ratings, statuses } from '#lib/domain.ts';
import type { Medium, Rating, Status } from '#lib/domain.ts';
import { isOneOf } from '#lib/type-guards.ts';
import type { Entry, Work } from '#lib/server/db/schema.ts';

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

/** A null filter shows everything. `reverse` flips the sort's usual direction. */
export type View = { medium: Medium | null; status: Status | null; sort: Sort; reverse: boolean };

/**
 * Unknown values fall back to the default, so a bad link still shows the library.
 * Only reads `params`, so the page's read-only URL works too.
 */
export function parseView(params: Pick<URLSearchParams, 'get'>): View {
	const medium = params.get('medium');
	const status = params.get('status');
	const sort = params.get('sort');
	return {
		medium: medium !== null && isOneOf(mediums, medium) ? medium : null,
		status: status !== null && isOneOf(statuses, status) ? status : null,
		sort: sort !== null && isOneOf(sorts, sort) ? sort : 'added',
		reverse: params.get('reverse') === 'true'
	};
}

/** Leaves out defaults, so the plain library stays at "/". */
export function viewHref(view: View): string {
	const params = new URLSearchParams();
	if (view.medium) params.set('medium', view.medium);
	if (view.status) params.set('status', view.status);
	if (view.sort !== 'added') params.set('sort', view.sort);
	if (view.reverse) params.set('reverse', 'true');
	const query = params.toString();
	return query ? `/?${query}` : '/';
}

// The fields each function below reads, so its tests can pass small objects.
type Arrangeable = Pick<Entry, 'status' | 'rating' | 'finished'> & {
	work: Pick<Work, 'medium' | 'title' | 'released'>;
};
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

function matchesMedium(entry: WithMedium, view: View): boolean {
	return !view.medium || entry.work.medium === view.medium;
}

/** The entries the view shows, in its order. Expects entries newest first. */
export function arrange<T extends Arrangeable>(entries: T[], view: View): T[] {
	const shown = entries.filter(
		(e) => matchesMedium(e, view) && (!view.status || e.status === view.status)
	);
	// Sorting is stable, so ties keep this order: newest first, or oldest first
	// when reversed. That also makes reversing "Recently added" work.
	if (view.reverse) shown.reverse();
	const dir = view.reverse ? -1 : 1;
	return shown.sort((a, b) => comparators[view.sort](a, b, dir));
}

/**
 * The numbers on the filter chips. Medium counts cover the whole library, and
 * status counts cover the chosen medium. Mediums not in the library are left out,
 * so there are no empty medium chips.
 */
export function filterCounts(entries: (WithMedium & Pick<Entry, 'status'>)[], view: View) {
	const ofMedium = entries.filter((e) => matchesMedium(e, view));
	return {
		all: entries.length,
		mediums: mediums
			.map((medium) => ({ medium, count: entries.filter((e) => e.work.medium === medium).length }))
			.filter(({ count }) => count > 0),
		anyStatus: ofMedium.length,
		statuses: statuses.map((status) => ({
			status,
			count: ofMedium.filter((e) => e.status === status).length
		}))
	};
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
