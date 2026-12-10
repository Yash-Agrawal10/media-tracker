# Decisions

Project decisions, newest last.

Each entry has a dated title, then **Context** (what prompted it), **Decision** (what we chose), and **Why** (why this over the alternatives).

## 2026-11-17: External APIs for metadata

**Context:** Each tracked work needs metadata (title, creator, year, etc.). Typing it in by hand defeats the purpose.
**Decision:** Fetch work metadata from external APIs (e.g. MusicBrainz, Open Library, AniList).
**Why:** Less manual entry and cleaner data for analysis. API flakiness is a problem to solve in code, not a reason to avoid APIs.

## 2026-11-17: Entry model

**Context:** Need to decide what a single "record" of consumption is.
**Decision:** One entry per work, kept separate from the work's metadata. An entry has a status (planned, in progress, finished, dropped), a single date (when finished), a rating tier, and free-form notes. All fields are optional. The entry shape is the same for every media type.
**Why:** Simple and matches how I think about media. One shared shape keeps code and cross-media analysis simple. A single date avoids fields that are awkward for some types (e.g. a start date for albums). Optional fields allow backfilling. Notes let patterns emerge before they become features. The date can later grow into per-consumption records.

## 2026-11-17: Rating as coarse tiers

**Context:** Numeric ratings feel inconsistent over time and across genres, but some things clearly deserve to stand out.
**Decision:** An optional rating tier per entry: loved, liked, fine, or disliked.
**Why:** Coarse tiers are easy to assign consistently. Later we plan to add comparisons between entries to order them within each tier, and derive a finer score (likely out of 10) from that order. Tiers are the first step of that plan, so nothing recorded now is wasted.

## 2026-11-17: Initial media types and their data

**Context:** Starting with three media types. Need a source and a set of stored fields for each.
**Decision:** Store only what's needed for display, plus the external ID:
- Albums: MusicBrainz release group (not individual editions). Title, artist(s), release year, cover.
- Books: Open Library work (not individual editions). Title, author(s), first publication year, cover.
- Anime: TMDB show (whole show, not per season). Title, studio, first air year, cover.
**Why:** The external ID lets us fetch anything else later, so genres, tracklists, series, page counts, etc. are skipped for now. Each source tracks the work at the level I think of it. TMDB was chosen over AniList for anime because it treats a show as one unit; the cost is missing romaji titles.

## 2026-11-17: Tech stack

**Context:** Need a web stack that is readable, type-safe, and can grow into a polished UI, phone use, and possibly other users.
**Decision:** SvelteKit with TypeScript, SQLite via Drizzle, running on Node.
**Why:**
- SvelteKit: good for a polished interactive UI, readable components, and a clear server/browser boundary. Chosen over plain server-rendered HTML (Hono + htmx), which is simpler but awkward for rich UI.
- Drizzle: type-safe queries without needing deep SQL knowledge. Chosen over plain SQL (no type checking) and ORMs like Prisma (hide too much).
- SQLite: a single file with no database server, easy backups, and easy to analyze directly. Postgres would suit many users, but that's speculative; Drizzle keeps a later switch contained.
- Node: the stable default. Bun's speed matters little since SvelteKit uses Vite in development.
- Phone access: deferred. A web app keeps all options open (hosting, private network, installing as a PWA). Keeping data and logic out of UI code keeps a future native app possible.

## 2026-11-23: Database driver and migrations

**Context:** Need a SQLite driver for Drizzle and a way to change the schema over time.
**Decision:** `better-sqlite3` as the driver. Schema changes go through `drizzle-kit generate`, which writes SQL migration files that get committed, then `drizzle-kit migrate` applies them. The database path comes from `DATABASE_URL`.
**Why:** `better-sqlite3` is mature and fully supported by Drizzle; Node's built-in `node:sqlite` is less proven with it. Migration files keep a readable record of every schema change, unlike `drizzle-kit push`. The env var lets a hosted deployment use a different path without code changes.

## 2026-11-23: Core schema

**Context:** Need tables for works and entries that fit all media types.
**Decision:** One `works` table shared by all types, with `type`, `source` and `external_id` (unique per source), plus title, creators, year and cover URL. One `entries` table with one entry per work. Creators are stored as JSON `[{ id, name }]`. Dates are partial ISO text (`2024`, `2024-03`, `2024-03-15`). Status is required, with no database default. Allowed values are enforced by CHECK constraints. Both tables have `created_at` and `updated_at`. Type-specific columns get added when each type is implemented.
**Why:** The types share one shape, so one table keeps queries simple. `source` makes each row self-describing if a type ever changes source. TMDB IDs include the kind (`tv/1429`) so movies and shows can't collide. Creator IDs give stable identities that names can't. Partial dates allow backfilling when only the year is known. Leaving out a database default keeps the choice of status visible in code. CHECK constraints keep the database valid on its own.

## 2026-11-23: Per-type fields in side tables

**Context:** Some media types will need fields the others don't (e.g. page count, episode count). Options were nullable columns on `works`, a JSON column, or a side table per type.
**Decision:** Per-type fields go in a side table per type (e.g. `book_details`, keyed by `work_id`), created only once a type needs its first such field. None for now: only store a field when it's used across many works (stats, filtering), and fetch the rest from the API.
**Why:** Nullable columns on `works` blur which fields belong to which type. JSON hides mistakes (typo'd keys return NULL, renames orphan data) and can't be constrained easily. Side tables keep each type's fields separate while staying typed and queryable, which matters most once analytics comes in.

## 2026-11-23: Works are browsable, entries added from the work page

**Context:** The first plan was add-driven: search, pick a result, fill in an entry. But the app should also be useful for looking up works you don't track.
**Decision:** Search results link to a work page per work, at `/works/<source>/<externalId>`. The work page is where an entry gets added. It always fetches the work from its source for now (later cached for an hour). A work is only stored once someone tracks it.
**Why:** Centering the work rather than the add flow fits browsing and later social features, with one shareable URL per work. Identifying works by source means the URL works whether or not the work is stored. Always fetching keeps one code path, and the page will eventually show data that isn't stored anyway. Viewing a page never writes to the database.

## 2026-11-24: MusicBrainz client

**Context:** Albums need real metadata from MusicBrainz, which allows about one request per second, often answers 503 when busy, and requires a contact in the User-Agent.
**Decision:** An album is a MusicBrainz release group with primary type Album or EP (singles maybe later). API clients share a small fetcher (`sources/http.ts`) for spacing, retries on busy responses and timeouts, but each passes its own limits and headers and interprets responses itself. The User-Agent contact comes from `MUSICBRAINZ_CONTACT` in `.env`.
**Why:** Release groups collapse editions and reissues into one album. Rate limits and status meanings differ per API, while the retry and spacing mechanics don't. Keeping the contact in `.env` keeps personal details out of the repo.

## 2026-11-24: Open Library client

**Context:** Books need metadata from Open Library. Its works API has author IDs but not names, and often no year, so a lookup would take one request per author.
**Decision:** A book is an Open Library work, identified by its work key (e.g. `OL893414W`). Search and lookup both use `search.json`, and lookup searches by key, which returns everything in one request but isn't documented. Works merged into another count as not found under their old IDs. The User-Agent contact, now shared by all clients, is `API_CONTACT` (renamed from `MUSICBRAINZ_CONTACT`).
**Why:** One request per lookup, with the same fields as search results. Merged works are rare, and our links come from search, which uses current IDs.

## 2026-11-24: UI direction

**Context:** The app worked but looked like unstyled HTML. Options ranged from a CSS framework to hand-written styles, and from a table to a cover grid for the library.
**Decision:** A clean, minimal style in plain CSS. Colors, spacing, type sizes and radii are variables in `app.css`, with dark values used when the system is in dark mode. Pages style their own layout using those variables. The library is a grid of covers.
**Why:** No framework keeps dependencies minimal and styles readable where they're used. Variables keep pages consistent and make dark mode one block of overrides. Covers carry the color, so the rest stays neutral.

## 2026-11-25: Library filtering and sorting

**Context:** The library needed filtering by type and status, and sorting.
**Decision:** The view lives in the URL (`/?type=book&status=finished&sort=rating`), with unknown values falling back to the default. Filters are plain links. The server loads every entry and nothing else. The page reads the view from the URL itself, and filters and sorts in code, not SQL.
**Why:** The URL keeps the view across refreshes, the back button and bookmarks, like search. A personal library is small enough to load whole (a few thousand entries at most), which also gives the filter counts for free. Since the server never sees the view, changing it doesn't reload the entries.

## 2026-11-29: Works are identified by the requested ID

**Context:** Sources can merge a work into another (MusicBrainz does this for duplicates), then answer the old ID with the new one. The work page found entries by the returned ID but its actions by the URL's, so saving a merged work failed.
**Decision:** A work is always identified by the ID it was requested by: the URL's, and the one it's stored under. Source lookups don't return an ID at all (`LookupResult`), so `lookupWork` must add the requested one. Handling merges is deferred (see TODO).
**Why:** One ID throughout keeps the page, its actions and the database in agreement, with no redirects or writes on view. A stored old MusicBrainz ID still works, since MusicBrainz still answers it (Open Library doesn't yet; see TODO). Following merges needs a policy for tracking the same work twice, which isn't worth choosing yet.

## 2026-11-29: Types of stored data come from the schema

**Context:** Work and entry types were written by hand in `domain.ts`, repeating the table columns, and query results had no named types. Each type needed a clear owner.
**Decision:** The schema owns the shapes of stored data, derived from the tables in `schema.ts`. Each table has a stored record type that is its whole row (`Work`, `Entry`), and a `Fields` type for its data before it's stored, leaving out what the database fills in (`WorkFields` from sources, `EntryFields` from the form). Queries select whole rows, so the data always matches the types. Query modules own the shapes they return, built from those (e.g. `EntryWithWork`), and declare them as return types. Other layers import these types with `import type`, which SvelteKit allows in page code since types are erased. `domain.ts` keeps only the vocabulary and labels.
**Why:** The schema is where what's stored is decided and enforced, so types derived from it can't drift from the database. This is the usual approach with Drizzle. Whole rows need no lists of columns to keep in sync, at the cost of sending timestamps to pages (about 50% more library data), which is fine at a personal library's size. If storage and what callers need ever diverge, the affected query returns its own shaped type, so only its callers change.

## 2026-11-29: What the database layer offers

**Context:** The database functions had grown one caller at a time: a status-only lookup, a lookup returning just an ID, a separate catalog step to store a work before adding an entry. Their shapes, names and error handling were inconsistent.
**Decision:** Reads return stored records, never projections or Maps, and callers organize them. Entries are always read with their work (`EntryWithWork`), through `listEntries`, `findEntries(source, externalIds)` in one query, and `findEntry` for one work. Entries are addressed by their work's source and external ID, for reads and writes alike, since that's how callers know works and there's one entry per work. Writes take `Fields` types and find the work's ID inside their own statement, so callers never look an entry up just to change it. A write handles every outcome a user can cause (a double submit, a stale or second tab) itself, in one statement, and reports it in its return value: `insertEntry` returns undefined for a work already tracked, and `updateEntry` and `deleteEntry` return whether the work had an entry. Writes throw only for what means a bug. Callers act on what a write reports, rather than checking first. Works are a local copy of their source's data, so `upsertWork` stores a work or refreshes the stored copy, returning its ID either way.
**Why:** One shape and one rule per kind of operation keeps the layer small and predictable. Batched reads keep query counts low for a possible later move to Postgres. Letting each statement decide its own conflicts keeps writes free of races, also once database calls become asynchronous with Postgres, where checking first would leave a gap between the check and the write. The upsert likewise replaced the check-wait-check-insert steps that storing a work needed before.

## 2026-12-07: Only sources with a client are in the vocabulary

**Context:** `tmdb` and `anime` were in the vocabulary before TMDB had a client, so the catalog kept a partial client map and filtered lists of supported types and sources, and routes checked against those.
**Decision:** A type and its source join `domain.ts` together with the source's client. Anime and TMDB are removed until then (see TODO). The decision on works and sources still describes how anime will be tracked.
**Why:** Every source in the vocabulary then has a client, so the client map is complete and routes check against the vocabulary itself. The alternatives (a client that throws, or a map to `null`) keep the filtered lists or move a known gap to runtime errors. A source that's ever retired needs a policy for its stored works anyway, so it isn't designed for now.

## 2026-12-07: Anime, shows and movies from TMDB, as whole shows

**Context:** Adding anime reopened its source. AniList, MAL and anime-offline-database track each season or cour as its own entry, while shows must be tracked whole. Shows and movies are also wanted.
**Decision:** Anime comes from TMDB as part of the `show` and `movie` mediums, one work per whole show. Being anime is a property of a work, not a medium of its own.
**Why:** TMDB's editors already group seasons into shows. With AniList we'd group them ourselves, following prequel and sequel links that have edge cases (AoT S1 has an OVA as a prequel, and Demon Slayer S1 has two sequels), and its terms forbid tracker services. One source covers anime, shows and movies. The costs: an API key, the TMDB logo and a "not endorsed" notice, at most 6 months of caching, and no ML training on TMDB content.

## 2026-12-07: The work data model

**Context:** Anime, shows and movies need medium-specific data (studios, episodes, an end date) and filtering on it. A column per field, or a fixed `creators` field, wouldn't fit all mediums.
**Decision:** A work has three layers:
- **Identity:** `medium` (how it's consumed: album, book, show, movie), `source` and `externalId`.
- **Core:** what every medium has with the same meaning: `title`, `coverUrl`, and `released` (a partial date). Kept lean.
- **Properties:** everything else. They're declared as one plain `Properties` type in `domain.ts`, each with its own value type (e.g. credits, a form, countries). Properties belong to mediums, not sources: sources only fill them in. Which mediums use each property gets recorded once code needs it (e.g. for filters). Credits are people or companies by role (`artist`, `author`, `studio`), with the source's ID and name, and a medium's `bylineProperties` say which credits show under a work's title.

The library's filters are worked out on the page from any layer (medium, properties, entry status), never stored (see "Library filters").
**Why:** One type lets TypeScript check that sources and pages agree. (A table of property kinds was tried first, for filtering generically by kind, but filters ended up written out one by one, so it only added indirection.) Keys per medium keep medium and source separate, so a second source for a medium needs no other changes. A lean core avoids fields that don't apply to some medium. "Tag" is saved for labels you add to entries yourself someday, and "type" for TypeScript.

## 2026-12-07: Properties are a JSON column

**Context:** Properties could be stored as a table per value type, or as JSON on `works`.
**Decision:** One `properties` JSON column on `works`, typed with a TypeScript type built from the registry.
**Why:** Properties are only read along with their work, and filtered and sorted in code. JSON comes with the row, keeps order and numbers as they are, and needs no extra queries. The database doesn't check its shape; TypeScript does at write time. Works are a copy of their source's data, so moving to tables later (e.g. for SQL analysis) is a straightforward migration.

## 2026-12-07: An entry's date is when it was finished

**Context:** The entry's `date` was meant as the finish date, but its name and the form didn't say so, and nothing stopped a date on a dropped entry.
**Decision:** The column is `finished`, and it can only be set when the status is finished, which a CHECK enforces. The form only shows the date while the status is finished, and the server rejects a date with any other status (e.g. sent before the page has fully loaded).
**Why:** A name that says what the date is avoids ambiguity, especially next to a work's `released`. Hiding the field keeps an impossible combination from being entered at all. A date typed before switching away from finished is dropped on save, but visibly, since the field disappears. The server's check covers the form before its JavaScript runs.

## 2026-12-07: TMDB client

**Context:** Shows, including anime, come from TMDB, which also has movies, needs an API token, and requires attribution.
**Decision:** One `tmdb` source serves shows, and later movies. IDs include the kind (`tv/1429`), so lookups know the endpoint, and searches choose it from the query's medium. Requests send `TMDB_TOKEN` from `.env`. Shows get two credits: `creator` (TMDB's `created_by`) and `company` (its production companies, in TMDB's order). A byline shows the first of its medium's byline credits that has names, so a show without creators, as anime usually is, shows its companies. TMDB's search results have no credits, so show cards in search have no byline. Posters come from TMDB's image host at 342px, with the host hard-coded. A footer on every page has TMDB's logo and notice. The search form's creator text is ignored for shows (see TODO).
**Why:** Splitting TMDB into a source per medium would tie sources to mediums, and make the same company two different credits on shows and movies. `company` says what TMDB's data is: it mixes the animation studio with the production committee and doesn't mark which is which, so calling it `studio` would claim more than it knows. The first-with-names byline fits live action (creators) and anime (companies) without per-medium special cases. Reading the image host from TMDB's configuration API would cost a request for a value that hasn't changed in years.

## 2026-12-10: Library filters

**Context:** The library filters by medium and status, and later needs more: anime or not, a minimum rating, keywords. A generic "facet" (a set of values to pick from) fit chips but not ratings or keywords.
**Decision:** Filters live in `src/routes/filters.ts`, in a table keyed by URL key. Each has a `parse` that turns its URL value into a typed choice (or rejects it), and a `test` that checks an entry against that choice. An entry shows when it passes every chosen filter. How a filter is picked (chips, a select, a text box) is up to the page. A chip's count is what clicking it would show: every other choice applies, plus its own. Which chips exist doesn't depend on the filters (e.g. medium chips come from the whole library), so they don't come and go while filtering.
**Why:** Any filter fits a check on an entry, whatever its UI. The URL holds the choices, since the view lives there. Counts that match what a click shows are the usual rule elsewhere, and one rule covers every row.

## 2026-12-10: Anime is animation from Japan

**Context:** The library should be able to show just anime. TMDB has no "anime" field, only genres and origin countries.
**Decision:** Two facts are properties: a show's `form` (`animation` when TMDB's genres include Animation, else `live_action`), and a work's `country` (where it's from, as ISO codes; TMDB's origin countries for shows, and no other source yet). Anime is the two combined, picked in the library as Animation and Japan, with no shortcut or stored value of its own. TMDB's other genres aren't stored.
**Why:** Facts the source gives stay true if our idea of anime changes, and combine into other views too (e.g. Korean live action). Filters already combine, so anime needs no special case.

## 2026-12-10: Refreshing works

**Context:** A work is a copy of its source's data, taken when it's added. New properties don't reach older works, sources fix their data, and TMDB allows caching for at most 6 months.
**Decision:** `npm run refresh` fetches every work in the library from its source again and stores it, leaving entries alone. A work its source fails on, or no longer has, keeps its copy and is listed as skipped. It runs by hand, one work at a time, and backs the database up first. The logic is `refreshLibrary` in `src/lib/server/refresh.ts`; `scripts/refresh.ts` loads it through Vite, so the app's `$app/env/private` and `#lib` imports work from the command line.
**Why:** Reusing the lookup and upsert that adding a work does means no new source or database code. By hand keeps it predictable, and the app has nothing that runs in the background. Removed works aren't refetched, since they aren't in the library.
