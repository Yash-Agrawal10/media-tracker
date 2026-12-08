import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from './client';
import { works } from './schema';
import { testWork, useTestDatabase } from './test-helpers';
import { upsertWork } from './works';

vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
useTestDatabase();

afterEach(() => {
	vi.useRealTimers();
});

describe('upsertWork', () => {
	it('stores a new work and returns its ID', () => {
		const id = upsertWork(testWork());
		expect(db.select().from(works).all()).toEqual([expect.objectContaining({ ...testWork(), id })]);
	});

	it('refreshes a stored work, keeping its ID and when it was first stored', () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
		const id = upsertWork(testWork({ title: 'Original' }));
		vi.setSystemTime(new Date('2026-01-02T00:00:00.000Z'));

		expect(upsertWork(testWork({ title: 'Renamed' }))).toBe(id);
		expect(db.select().from(works).all()).toEqual([
			expect.objectContaining({
				id,
				title: 'Renamed',
				createdAt: '2026-01-01T00:00:00.000Z',
				updatedAt: '2026-01-02T00:00:00.000Z'
			})
		]);
	});

	it('keeps works with the same external ID from different sources apart', () => {
		const album = upsertWork(testWork({ source: 'musicbrainz', externalId: '1' }));
		const book = upsertWork(testWork({ medium: 'book', source: 'openlibrary', externalId: '1' }));
		expect(book).not.toBe(album);
		expect(db.select().from(works).all()).toHaveLength(2);
	});
});
