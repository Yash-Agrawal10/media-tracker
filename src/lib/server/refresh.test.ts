import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listEntries } from '#lib/server/db/entries.ts';
import { storeEntry, storeWork, testWork, useTestDatabase } from '#lib/server/db/test-helpers.ts';
import type { EntryFields } from '#lib/server/db/schema.ts';
import { refreshLibrary } from './refresh';

vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
// Tests decide what each source returns, so no real requests are made.
const { lookupWork } = vi.hoisted(() => ({ lookupWork: vi.fn() }));
vi.mock('#lib/server/catalog.ts', () => ({ lookupWork }));
useTestDatabase();

beforeEach(() => {
	lookupWork.mockReset();
});

const entry: EntryFields = { status: 'finished', rating: 'loved', finished: '2024', notes: 'Great' };

describe('refreshLibrary', () => {
	it('stores the fresh copy of each work, leaving its entry alone', async () => {
		storeEntry(entry, { title: 'Old title' });
		lookupWork.mockResolvedValueOnce(testWork({ title: 'New title' }));

		expect(await refreshLibrary()).toEqual({ refreshed: 1, skipped: [] });
		const [stored] = listEntries();
		expect(stored.work.title).toBe('New title');
		expect(stored).toMatchObject(entry);
	});

	it('looks each work up by its source and ID', async () => {
		storeEntry(entry, { source: 'tmdb', externalId: 'tv/1429', medium: 'show' });
		lookupWork.mockResolvedValueOnce(undefined);

		await refreshLibrary();
		expect(lookupWork).toHaveBeenCalledWith('tmdb', 'tv/1429');
	});

	it('keeps a work its source no longer has', async () => {
		storeEntry(entry, { title: 'Kept' });
		lookupWork.mockResolvedValueOnce(undefined);

		const report = await refreshLibrary();
		expect(report.refreshed).toBe(0);
		expect(report.skipped).toMatchObject([
			{ work: { title: 'Kept' }, reason: 'not found at its source' }
		]);
		expect(listEntries()[0].work.title).toBe('Kept');
	});

	it('keeps a work its source fails on, and carries on', async () => {
		storeEntry(entry, { externalId: 'a', title: 'A' });
		storeEntry(entry, { externalId: 'b', title: 'B' });
		lookupWork.mockImplementation(async (_source, externalId) => {
			if (externalId === 'a') throw new Error('MusicBrainz request failed with status 503');
			return testWork({ externalId, title: 'B2' });
		});

		const report = await refreshLibrary();
		expect(report.refreshed).toBe(1);
		expect(report.skipped).toMatchObject([
			{ work: { title: 'A' }, reason: 'MusicBrainz request failed with status 503' }
		]);
		expect(listEntries().map((e) => e.work.title).sort()).toEqual(['A', 'B2']);
	});

	it('skips works with no entry', async () => {
		storeWork({ title: 'Removed from the library' });

		expect(await refreshLibrary()).toEqual({ refreshed: 0, skipped: [] });
		expect(lookupWork).not.toHaveBeenCalled();
	});
});
