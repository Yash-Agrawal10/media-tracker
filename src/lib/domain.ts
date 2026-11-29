// The app's fixed vocabulary, shared by the database, server and pages.
// Plain data only, so pages can import it.

export const appName = 'Media Tracker';

export const workTypes = ['album', 'book', 'anime'] as const;
export const sources = ['musicbrainz', 'openlibrary', 'tmdb'] as const;
export const statuses = ['planned', 'in_progress', 'finished', 'dropped'] as const;
export const ratings = ['loved', 'liked', 'fine', 'disliked'] as const;

export type WorkType = (typeof workTypes)[number];
export type Source = (typeof sources)[number];
export type Status = (typeof statuses)[number];
export type Rating = (typeof ratings)[number];

// How each value is shown in the UI, separate from what's stored.
export const workTypeLabels: Record<WorkType, string> = {
	album: 'Album',
	book: 'Book',
	anime: 'Anime'
};
export const workTypePluralLabels: Record<WorkType, string> = {
	album: 'Albums',
	book: 'Books',
	anime: 'Anime'
};
/** What a work's creators are called, e.g. in the search form. */
export const creatorLabels: Record<WorkType, string> = {
	album: 'Artist',
	book: 'Author',
	anime: 'Studio'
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

/** Width divided by height of each type's covers: square albums, portrait books and posters. */
export const coverAspect: Record<WorkType, number> = {
	album: 1,
	book: 2 / 3,
	anime: 2 / 3
};
