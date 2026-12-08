import { isHttpError } from '@sveltejs/kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { findEntry } from '#lib/server/db/entries.ts';
import { storeEntry, storeWork, testWork, useTestDatabase } from '#lib/server/db/test-helpers.ts';
import type { SourceClient } from '#lib/server/sources/types.ts';
import { actions, load } from './+page.server';

// MusicBrainz is replaced by a fake whose answers each test sets.
const albums = vi.hoisted(() => ({
	search: vi.fn<SourceClient['search']>(),
	lookup: vi.fn<SourceClient['lookup']>()
}));
vi.mock('#lib/server/sources/musicbrainz.ts', () => ({ musicbrainz: albums }));
vi.mock('#lib/server/sources/openlibrary.ts', () => ({ openlibrary: {} }));
vi.mock('#lib/server/sources/tmdb.ts', () => ({ tmdb: {} }));
vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
useTestDatabase();

beforeEach(() => {
	albums.lookup.mockReset();
});

const planned = { status: 'planned', rating: null, finished: null, notes: null } as const;

// Only params are read, so the rest of the event is left out.
async function loadPage(source: string, externalId: string) {
	return load({ params: { source, externalId } } as Parameters<typeof load>[0]);
}

// Posts the entry form to an action, as the page does.
async function post(action: 'add' | 'update', externalId: string, fields: Record<string, string>) {
	const body = new FormData();
	for (const [name, value] of Object.entries({ ...formFields, ...fields })) body.set(name, value);
	const request = new Request('http://localhost/', { method: 'POST', body });
	const event = { params: { source: 'musicbrainz', externalId }, request };
	return actions[action](event as Parameters<(typeof actions)[typeof action]>[0]);
}

const formFields = { status: 'planned', rating: '', finished: '', notes: '' };

// The lookup cache lives for the whole file, so each test uses its own IDs.

describe('load', () => {
	it('returns the work and its entry', async () => {
		const work = testWork({ externalId: 'load-1' });
		albums.lookup.mockResolvedValue(work);
		storeEntry(planned, work);

		const data = await loadPage('musicbrainz', 'load-1');
		expect(data).toMatchObject({ work, entry: { status: 'planned' } });
	});

	it('returns no entry for an untracked work', async () => {
		albums.lookup.mockResolvedValue(testWork({ externalId: 'load-2' }));

		expect(await loadPage('musicbrainz', 'load-2')).toMatchObject({ entry: null });
	});

	// E.g. after the source merged it into another.
	it('finds the entry by the URL’s ID when the source answers with another', async () => {
		storeEntry(planned, { externalId: 'load-3-old' });
		albums.lookup.mockResolvedValue(testWork({ externalId: 'load-3-new' }));

		expect(await loadPage('musicbrainz', 'load-3-old')).toMatchObject({
			work: { externalId: 'load-3-old' },
			entry: { status: 'planned' }
		});
	});

	it('is a 404 when the source has no such work', async () => {
		albums.lookup.mockResolvedValue(undefined);

		const thrown = await loadPage('musicbrainz', 'load-4').catch((e: unknown) => e);
		expect(isHttpError(thrown) && thrown.status).toBe(404);
	});

	it('is a 404 for an unknown source', async () => {
		const thrown = await loadPage('spotify', '1').catch((e: unknown) => e);
		expect(isHttpError(thrown) && thrown.status).toBe(404);
	});
});

describe('add', () => {
	it('stores the work from its source and adds the entry', async () => {
		albums.lookup.mockResolvedValue(testWork({ externalId: 'add-1', title: 'Kid A' }));

		expect(await post('add', 'add-1', {})).toEqual({ notice: 'Added to your library.' });
		expect(findEntry('musicbrainz', 'add-1')).toMatchObject({
			status: 'planned',
			work: { externalId: 'add-1', title: 'Kid A' }
		});
	});

	it('refreshes a work that was stored before, e.g. tracked and then removed', async () => {
		storeWork({ externalId: 'add-2', title: 'Old title' });
		albums.lookup.mockResolvedValue(testWork({ externalId: 'add-2', title: 'New title' }));

		await post('add', 'add-2', {});
		expect(findEntry('musicbrainz', 'add-2')?.work.title).toBe('New title');
	});

	it('is a 404 when the source has no such work, storing nothing', async () => {
		albums.lookup.mockResolvedValue(undefined);

		expect(await post('add', 'add-3', {})).toMatchObject({ status: 404 });
		expect(findEntry('musicbrainz', 'add-3')).toBeUndefined();
	});
});

// The bug this guards against: the page found the entry by one ID and the
// actions by another, so saving failed after a source merged the work.
describe('actions, when the source answers with another ID', () => {
	beforeEach(() => {
		albums.lookup.mockResolvedValue(testWork({ externalId: 'action-new' }));
	});

	it('adds the entry under the URL’s ID', async () => {
		expect(await post('add', 'action-old', {})).toEqual({ notice: 'Added to your library.' });
		expect(findEntry('musicbrainz', 'action-old')?.work.externalId).toBe('action-old');
	});

	it('refuses to add a work that is already tracked', async () => {
		storeEntry(planned, { externalId: 'action-old' });

		expect(await post('add', 'action-old', {})).toMatchObject({
			status: 409,
			data: { message: 'Already in your library.' }
		});
	});

	it('updates the entry the page showed', async () => {
		storeEntry(planned, { externalId: 'action-old' });

		expect(await post('update', 'action-old', { status: 'finished' })).toEqual({ notice: 'Saved.' });
		expect(findEntry('musicbrainz', 'action-old')?.status).toBe('finished');
	});
});
