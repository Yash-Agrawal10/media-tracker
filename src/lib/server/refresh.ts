// Fetches the library's works from their sources again, since a work is a copy
// of its source's data taken when it was added. Run by `npm run refresh`.
import { lookupWork } from '#lib/server/catalog.ts';
import { listEntries } from '#lib/server/db/entries.ts';
import { upsertWork } from '#lib/server/db/works.ts';
import type { Work } from '#lib/server/db/schema.ts';

/** A work the refresh left as it was, and why. */
export type Skipped = { work: Work; reason: string };

/** What a refresh did, for the command to print. */
export type RefreshReport = { refreshed: number; skipped: Skipped[] };

/**
 * Fetches each work in the library again and stores the new copy, leaving
 * entries alone. A work its source fails on, or no longer has (e.g. merged),
 * keeps its old copy. One at a time, so each source's rate limit holds.
 */
export async function refreshLibrary(): Promise<RefreshReport> {
	let refreshed = 0;
	const skipped: Skipped[] = [];
	for (const { work } of listEntries()) {
		try {
			const fresh = await lookupWork(work.source, work.externalId);
			if (fresh) {
				upsertWork(fresh);
				refreshed++;
			} else {
				skipped.push({ work, reason: 'not found at its source' });
			}
		} catch (error) {
			skipped.push({ work, reason: error instanceof Error ? error.message : String(error) });
		}
	}
	return { refreshed, skipped };
}
