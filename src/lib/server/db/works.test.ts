import { describe, expect, it, vi } from 'vitest';
import { db } from './client';
import { works } from './schema';
import { testWork, useTestDatabase } from './test-helpers';
import { findWorkId, insertWork } from './works';

vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
useTestDatabase();

describe('insertWork', () => {
	it('stores the work and returns its ID', () => {
		const id = insertWork(testWork());
		expect(db.select().from(works).all()).toEqual([expect.objectContaining({ ...testWork(), id })]);
	});

	it('throws if the work is already stored, keeping the original', () => {
		insertWork(testWork({ title: 'Original' }));

		expect(() => insertWork(testWork({ title: 'Changed' }))).toThrow();
		expect(db.select().from(works).all()).toEqual([expect.objectContaining({ title: 'Original' })]);
	});
});

describe('findWorkId', () => {
	it('finds a stored work by source and external ID', () => {
		insertWork(testWork({ externalId: 'a' }));
		insertWork(testWork({ externalId: 'b' }));

		const [b] = db.select().from(works).all().filter((w) => w.externalId === 'b');
		expect(findWorkId('musicbrainz', 'b')).toBe(b.id);
	});

	it('returns undefined when no such work is stored', () => {
		expect(findWorkId('musicbrainz', 'missing')).toBeUndefined();
	});

	it('does not match the same external ID from another source', () => {
		insertWork(testWork({ source: 'musicbrainz', externalId: '1' }));
		expect(findWorkId('tmdb', '1')).toBeUndefined();
	});
});
