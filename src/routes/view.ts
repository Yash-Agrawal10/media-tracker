// How the library page is filtered and sorted. The view lives in the URL, so
// refreshing, going back and bookmarking all keep it.
import { ratings, statuses, workTypes } from '#lib/domain.ts';
import type { Rating, Status, WorkType } from '#lib/domain.ts';
import { isOneOf } from '#lib/type-guards.ts';
import type { Entry, Work } from '#lib/server/db/schema.ts';

export const sorts = ['added', 'rating', 'title', 'date', 'released'] as const;
export type Sort = (typeof sorts)[number];

export const sortLabels: Record<Sort, string> = {
	added: 'Recently added',
	rating: 'Rating',
	title: 'Title',
	date: 'Date',
	released: 'Released'
};

/** Each sort's usual direction, then its reverse. */
export const directionLabels: Record<Sort, [string, string]> = {
	added: ['Newest first', 'Oldest first'],
	rating: ['Best first', 'Worst first'],
	title: ['A–Z', 'Z–A'],
	date: ['Newest first', 'Oldest first'],
	released: ['Newest first', 'Oldest first']
};

/** A null filter shows everything. `reverse` flips the sort's usual direction. */
export type View = { type: WorkType | null; status: Status | null; sort: Sort; reverse: boolean };

/**
 * Unknown values fall back to the default, so a bad link still shows the library.
 * Only reads `params`, so the page's read-only URL works too.
 */
export function parseView(params: Pick<URLSearchParams, 'get'>): View {
	const type = params.get('type');
	const status = params.get('status');
	const sort = params.get('sort');
	return {
		type: type !== null && isOneOf(workTypes, type) ? type : null,
		status: status !== null && isOneOf(statuses, status) ? status : null,
		sort: sort !== null && isOneOf(sorts, sort) ? sort : 'added',
		reverse: params.get('reverse') === 'true'
	};
}

/** Leaves out defaults, so the plain library stays at "/". */
export function viewHref(view: View): string {
	const params = new URLSearchParams();
	if (view.type) params.set('type', view.type);
	if (view.status) params.set('status', view.status);
	if (view.sort !== 'added') params.set('sort', view.sort);
	if (view.reverse) params.set('reverse', 'true');
	const query = params.toString();
	return query ? `/?${query}` : '/';
}

// The fields each function below reads, so its tests can pass small objects.
type Arrangeable = Pick<Entry, 'status' | 'rating' | 'date'> & {
	work: Pick<Work, 'type' | 'title' | 'year'>;
};
type Typed = { work: Pick<Work, 'type'> };

/** Missing values go last whichever the direction */
function missingLast<T>(a: T | null, b: T | null, compare: (a: T, b: T) => number): number {
	if (a === null || b === null) return Number(a === null) - Number(b === null);
	return compare(a, b);
}

const rank = (rating: Rating) => ratings.indexOf(rating);

/** Each compares in its usual direction, flipped when `dir` is -1. */
const comparators: Record<Sort, (a: Arrangeable, b: Arrangeable, dir: number) => number> = {
	// Entries arrive newest first, so keeping their order is enough.
	added: () => 0,
	// Best first.
	rating: (a, b, dir) => missingLast(a.rating, b.rating, (x, y) => dir * (rank(x) - rank(y))),
	title: (a, b, dir) => dir * a.work.title.localeCompare(b.work.title),
	// Newest first. Dates are ISO strings, so they compare as text.
	date: (a, b, dir) => missingLast(a.date, b.date, (x, y) => dir * y.localeCompare(x)),
	// The work's release year, newest first.
	released: (a, b, dir) => missingLast(a.work.year, b.work.year, (x, y) => dir * (y - x))
};

function matchesType(entry: Typed, view: View): boolean {
	return !view.type || entry.work.type === view.type;
}

/** The entries the view shows, in its order. Expects entries newest first. */
export function arrange<T extends Arrangeable>(entries: T[], view: View): T[] {
	const shown = entries.filter(
		(e) => matchesType(e, view) && (!view.status || e.status === view.status)
	);
	// Sorting is stable, so ties keep this order: newest first, or oldest first
	// when reversed. That also makes reversing "Recently added" work.
	if (view.reverse) shown.reverse();
	const dir = view.reverse ? -1 : 1;
	return shown.sort((a, b) => comparators[view.sort](a, b, dir));
}

/**
 * The numbers on the filter chips. Type counts cover the whole library, and
 * status counts cover the chosen type. Types not in the library are left out,
 * so there are no empty type chips.
 */
export function filterCounts(entries: (Typed & Pick<Entry, 'status'>)[], view: View) {
	const ofType = entries.filter((e) => matchesType(e, view));
	return {
		all: entries.length,
		types: workTypes
			.map((type) => ({ type, count: entries.filter((e) => e.work.type === type).length }))
			.filter(({ count }) => count > 0),
		anyStatus: ofType.length,
		statuses: statuses.map((status) => ({
			status,
			count: ofType.filter((e) => e.status === status).length
		}))
	};
}

/**
 * Splits entries into one section per type, in the usual type order, keeping
 * each section's entries in the given order. Types without entries are left out.
 */
export function groupByType<T extends Typed>(entries: T[]) {
	return workTypes
		.map((type) => ({ type, entries: entries.filter((e) => e.work.type === type) }))
		.filter((section) => section.entries.length > 0);
}
