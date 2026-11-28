# TODO

Planned and deferred work, roughly in priority order within each section.

## Features

- Order search results by popularity, e.g. ListenBrainz listen counts.
- Show a sharper cover on the work page (500px instead of 250px).
- Store full release dates where sources have them (MusicBrainz, TMDB), so the Released sort orders works within a year. Open Library only gives a year without per-edition lookups.
- Mix types in one library grid when sorting by date or rating, with each cover fit inside a same-sized box so rows stay even.

## Sources

- Anime from TMDB.

## Robustness

- Show a friendlier page when a source is down, possibly falling back to stored data for tracked works.
- Treat MusicBrainz's 400 for unusual-but-valid-looking IDs (e.g. all zeros) as not found, instead of a 500.
- Follow Open Library redirects for merged works, instead of treating old IDs as not found.
- Retry network errors like connection resets in the fetcher, not just busy responses. Open Library had a short burst of them.

## Later

- Multi-user: a `user_id` on entries, and a closer look at cache size and rate limits.
- Browser tests for routes and pages (e.g. Playwright), once the UI grows.
- Decide whether entries get their own page, separate from the work page.
