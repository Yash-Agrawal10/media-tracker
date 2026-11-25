# TODO

Planned and deferred work, roughly in priority order within each section.

## Features

- Mark results already in the library on the search page, with their status.
- Sort and filter the library (by status and type; by date added, date or rating).
- Order search results by popularity, e.g. ListenBrainz listen counts.
- Show a sharper cover on the work page (500px instead of 250px).

## Sources

- Books from Open Library.
- Anime from TMDB.
- Make `Cover` support non-square covers (book covers and posters are portrait).

## Robustness

- Show a friendlier page when a source is down, possibly falling back to stored data for tracked works.
- Treat MusicBrainz's 400 for unusual-but-valid-looking IDs (e.g. all zeros) as not found, instead of a 500.

## Later

- Multi-user: a `user_id` on entries, and a closer look at cache size and rate limits.
- Browser tests for routes and pages (e.g. Playwright), once the UI grows.
- Decide whether entries get their own page, separate from the work page.
