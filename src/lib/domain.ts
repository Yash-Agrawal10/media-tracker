// The app's fixed vocabulary, shared by the database, server and pages.
// Plain data only, so pages can import it.

export const appName = 'Media Tracker';

export const mediums = ['album', 'book', 'show'] as const;
export const sources = ['musicbrainz', 'openlibrary', 'tmdb'] as const;
export const statuses = ['planned', 'in_progress', 'finished', 'dropped'] as const;
export const ratings = ['loved', 'liked', 'fine', 'disliked'] as const;

export type Medium = (typeof mediums)[number];
export type Source = (typeof sources)[number];
export type Status = (typeof statuses)[number];
export type Rating = (typeof ratings)[number];

/**
 * A person or company credited on a work. The ID is the source's own, so it
 * stays the same if the name changes. It has no source of its own, since it's
 * always read along with its work's.
 */
export type Credit = { id: string; name: string };

/**
 * A work's properties beyond its core fields, and the kind of value each holds.
 * Sources fill in the ones for their medium.
 */
export const propertyKinds = {
	artist: 'credit',
	author: 'credit',
	creator: 'credit',
	company: 'credit'
} as const;

export type Property = keyof typeof propertyKinds;

/** What each kind of property value is. */
type PropertyValues = { credit: Credit[] };

/** A work's properties as stored, built from `propertyKinds`. */
export type Properties = { [P in Property]?: PropertyValues[(typeof propertyKinds)[P]] };

/**
 * The credits a work's byline can show, e.g. under its title on a card. It
 * shows the first that has any names, so a show without creators (e.g. anime
 * on TMDB) shows its companies instead.
 */
export const bylineProperties: Record<Medium, Property[]> = {
	album: ['artist'],
	book: ['author'],
	show: ['creator', 'company']
};

// How each value is shown in the UI, separate from what's stored.
export const mediumLabels: Record<Medium, string> = {
	album: 'Album',
	book: 'Book',
	show: 'Show'
};
export const mediumPluralLabels: Record<Medium, string> = {
	album: 'Albums',
	book: 'Books',
	show: 'Shows'
};
export const propertyLabels: Record<Property, string> = {
	artist: 'Artist',
	author: 'Author',
	creator: 'Creator',
	company: 'Company'
};
export const statusLabels: Record<Status, string> = {
	planned: 'Planned',
	in_progress: 'In progress',
	finished: 'Finished',
	dropped: 'Dropped'
};
export const ratingLabels: Record<Rating, string> = {
	loved: 'Loved',
	liked: 'Liked',
	fine: 'Fine',
	disliked: 'Disliked'
};

/** Width divided by height of each medium's covers: square albums, portrait books and posters. */
export const coverAspect: Record<Medium, number> = {
	album: 1,
	book: 2 / 3,
	show: 2 / 3
};
