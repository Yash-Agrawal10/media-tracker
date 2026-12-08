// The app's fixed vocabulary, shared by the database, server and pages.
// Plain data only, so pages can import it.

export const appName = 'Media Tracker';

export const mediums = ['album', 'book'] as const;
export const sources = ['musicbrainz', 'openlibrary'] as const;
export const statuses = ['planned', 'in_progress', 'finished', 'dropped'] as const;
export const ratings = ['loved', 'liked', 'fine', 'disliked'] as const;

export type Medium = (typeof mediums)[number];
export type Source = (typeof sources)[number];
export type Status = (typeof statuses)[number];
export type Rating = (typeof ratings)[number];

// How each value is shown in the UI, separate from what's stored.
export const mediumLabels: Record<Medium, string> = {
	album: 'Album',
	book: 'Book'
};
export const mediumPluralLabels: Record<Medium, string> = {
	album: 'Albums',
	book: 'Books'
};
/** What a work's creators are called, e.g. in the search form. */
export const creatorLabels: Record<Medium, string> = {
	album: 'Artist',
	book: 'Author'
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

/** Width divided by height of each medium's covers: square albums and portrait books. */
export const coverAspect: Record<Medium, number> = {
	album: 1,
	book: 2 / 3
};
