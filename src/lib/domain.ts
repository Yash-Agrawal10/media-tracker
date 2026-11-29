// The app's fixed vocabulary and the shapes of its data, shared by the
// database, sources, server and pages. Plain data only, so pages can import it.

export const appName = 'Media Tracker';

export const workTypes = ['album', 'book', 'anime'] as const;
export const sources = ['musicbrainz', 'openlibrary', 'tmdb'] as const;
export const statuses = ['planned', 'in_progress', 'finished', 'dropped'] as const;
export const ratings = ['loved', 'liked', 'fine', 'disliked'] as const;

export type WorkType = (typeof workTypes)[number];
export type Source = (typeof sources)[number];
export type Status = (typeof statuses)[number];
export type Rating = (typeof ratings)[number];

/**
 * The ID is the source's own, so it stays the same if the name changes.
 * No source field, it should always be somehow bundled with a source for now
*/
export type Creator = { id: string; name: string };

/** A work as sources describe it and the database stores it, without database IDs. */
export type Work = {
	type: WorkType;
	source: Source;
	externalId: string;
	title: string;
	creators: Creator[];
	year: number | null;
	coverUrl: string | null;
};

/** What the user records about a work, without database IDs. Null means not set. */
export type Entry = {
	status: Status;
	rating: Rating | null;
	/** Partial ISO date: "2024", "2024-03" or "2024-03-15". */
	date: string | null;
	notes: string | null;
};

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
