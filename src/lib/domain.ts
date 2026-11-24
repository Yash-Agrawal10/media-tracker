// The app's fixed vocabulary, shared by the database, server and pages.
// Plain data only, so pages can import it.

export const workTypes = ['album', 'book', 'anime'] as const;
export const sources = ['musicbrainz', 'openlibrary', 'tmdb'] as const;
export const statuses = ['planned', 'in_progress', 'finished', 'dropped'] as const;
export const ratings = ['loved', 'liked', 'fine', 'disliked'] as const;

export type WorkType = (typeof workTypes)[number];
export type Source = (typeof sources)[number];
