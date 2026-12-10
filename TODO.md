# TODO

Planned and deferred work, roughly in priority order within each section.

## Features

- Keyword search in the library: a filter matching text against a work's title and credits, with a search box. Fits `filters.ts` as one more entry.
- A rating filter, e.g. "at least Liked". Also one more entry in `filters.ts`, with its own control.
- Order search results by popularity, e.g. ListenBrainz listen counts.
- Show a sharper cover on the work page (500px instead of 250px).
- Mix mediums in one library grid when sorting by date or rating, with each cover fit inside a same-sized box so rows stay even.

## Sources

- Movies from TMDB: add the `movie` medium, `movie/` IDs and a `director` credit (from the credits TMDB can include in the same request). Changing a CHECK rebuilds `works`, and `DROP TABLE works` cascades to `entries` (drizzle's `foreign_keys=OFF` is ignored inside its migration transaction), so keep the entries backup from `0001_drop_tmdb.sql` and test on a copy of the database first.
- Counts for the form chips, and settle whether each chip row's counts respect the other rows' choices (today medium counts ignore status, and status counts ignore form and country).
- Refreshing stored works from their sources. Works are only fetched when added, so new properties (like `form` and `country`) reach older works only by hand.
- Countries for albums, from the MusicBrainz artist's country (an extra request per lookup; a release's own country is where an edition was sold). Open Library has no reliable origin country for books.
- Let each source define the search parameters it supports (e.g. which credit its creator text matches), so the search form shows only those fields, labeled to match ("Artist", "Author"). Until then the form has a generic "Creator" field, which sources that can't filter by creator (like TMDB) ignore.
- Shorten an anime's byline. It falls back to all of TMDB's production companies, which include the production committee (e.g. "Production I.G, MAPPA, WIT STUDIO, Pony Canyon, Kodansha, …"). Ideas: show only the first few, recognize animation studios, or fill `creator` from TMDB's crew with original-work jobs ("Original Concept", "Comic Book") when `created_by` is empty: that finds Isayama for AoT but nobody for Frieren, and mixes "created the show" with "wrote the source".

## Robustness

- Show a friendlier page when a source is down, possibly falling back to stored data for tracked works.
- Treat MusicBrainz's 400 for unusual-but-valid-looking IDs (e.g. all zeros) as not found, instead of a 500.
- Follow Open Library redirects for merged works, instead of treating old IDs as not found.
- Choose a policy for works a source has merged into another. For now works keep the ID they were requested by, so stored IDs can go stale, and the same work can be tracked twice (search links to the new ID). Ideas: move stored works to the new ID, and when both IDs are tracked, ask on the work page which entry to keep. Open Library merges need its redirects followed first.
- Retry network errors like connection resets and timeouts in the fetcher, not just busy responses. Open Library had a short burst of them. Timeouts currently fail the page right away (the MusicBrainz decision's "retries on busy responses and timeouts" reads as if they're retried).
- Cap how long the fetcher honors `Retry-After` (e.g. 10s), returning the busy response beyond that, so a large value can't hang a page load.
- Test that the fetcher's 10s timeout cuts off a hanging request.
- Consider treating 502 and 504 as busy in the fetcher, if they show up in practice.
- Consider having `insertEntry`, `updateEntry` and `upsertWork` write only their own fields (an allowlist). A whole stored row passed in, e.g. `updateEntry(id, { ...entry, status })`, type-checks and would write its old `updatedAt` back, so the timestamp wouldn't change. Nothing does this today.

## Later

- Multi-user: a `user_id` on entries, and a closer look at cache size and rate limits.
- Browser tests for routes and pages (e.g. Playwright), once the UI grows.
- Decide whether entries get their own page, separate from the work page.
