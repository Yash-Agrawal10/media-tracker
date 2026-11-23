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
