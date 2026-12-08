import { eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { db } from './client';
import { entries, works } from './schema';
import { storeWork, testWork, useTestDatabase } from './test-helpers';

vi.mock('$app/env/private', () => ({ DATABASE_URL: ':memory:' }));
useTestDatabase();

// These check the database's own rules, the last line of defense if app code
// ever lets bad data through. Inserts go straight to the table, skipping our
// functions, and `as never` bypasses TypeScript to send values it would reject.

function insertEntry(values: Partial<typeof entries.$inferInsert> = {}) {
	const workId = values.workId ?? storeWork();
	return db.insert(entries).values({ workId, status: 'planned', ...values }).run();
}

describe('works', () => {
	it('rejects an unknown medium', () => {
		expect(() => db.insert(works).values(testWork({ medium: 'movie' as never })).run()).toThrow(
			/CHECK constraint failed: works_medium/
		);
	});

	it('rejects an unknown source', () => {
		expect(() => db.insert(works).values(testWork({ source: 'spotify' as never })).run()).toThrow(
			/CHECK constraint failed: works_source/
		);
	});

	it.each(['2000', '2000-10', '2000-10-02'])('accepts the release date %s', (released) => {
		expect(() => db.insert(works).values(testWork({ released })).run()).not.toThrow();
	});

	it.each(['00', '2000-13', '2000-02-30', ''])('rejects the release date %j', (released) => {
		expect(() => db.insert(works).values(testWork({ released })).run()).toThrow(
			/CHECK constraint failed: works_released/
		);
	});

	it('rejects the same external ID twice from one source', () => {
		db.insert(works).values(testWork()).run();
		expect(() => db.insert(works).values(testWork()).run()).toThrow(/UNIQUE constraint failed/);
	});

	it('allows the same external ID from different sources', () => {
		db.insert(works).values(testWork({ source: 'musicbrainz', externalId: '1' })).run();
		db.insert(works).values(testWork({ source: 'openlibrary', externalId: '1' })).run();
		expect(db.select().from(works).all()).toHaveLength(2);
	});

	it('round-trips properties as JSON', () => {
		const properties = { artist: [{ id: 'a', name: 'Jay-Z' }, { id: 'b', name: 'Kanye West' }] };
		const id = storeWork({ properties });
		expect(db.select().from(works).where(eq(works.id, id)).get()?.properties).toEqual(properties);
	});
});

describe('entries', () => {
	it('rejects an unknown status', () => {
		expect(() => insertEntry({ status: 'done' as never })).toThrow(
			/CHECK constraint failed: entries_status/
		);
	});

	it('rejects an unknown rating', () => {
		expect(() => insertEntry({ rating: 'great' as never })).toThrow(
			/CHECK constraint failed: entries_rating/
		);
	});

	it('allows no rating, finished date or notes', () => {
		expect(() => insertEntry({ rating: null, finished: null, notes: null })).not.toThrow();
	});

	it.each(['2024', '2024-03', '2024-03-15', '2024-02-29'])('accepts the finished date %s', (finished) => {
		expect(() => insertEntry({ status: 'finished', finished })).not.toThrow();
	});

	it.each([
		'2024-3',
		'24',
		'march',
		'2024-03-15T10:00',
		'2024/03/15',
		'',
		'2024-13',
		'2024-00',
		'2024-02-30',
		'2023-02-29',
		'2024-01-00'
	])(
		'rejects the finished date %j',
		(finished) => {
			expect(() => insertEntry({ status: 'finished', finished })).toThrow(
				/CHECK constraint failed: entries_finished/
			);
		}
	);

	it.each(['planned', 'in_progress', 'dropped'] as const)(
		'rejects a finished date when %s',
		(status) => {
			expect(() => insertEntry({ status, finished: '2024' })).toThrow(
				/CHECK constraint failed: entries_finished_status/
			);
		}
	);

	it('allows only one entry per work', () => {
		const workId = storeWork();
		insertEntry({ workId });
		expect(() => insertEntry({ workId })).toThrow(/UNIQUE constraint failed: entries.work_id/);
	});

	it('rejects an entry for a work that does not exist', () => {
		expect(() => insertEntry({ workId: 9999 })).toThrow(/FOREIGN KEY constraint failed/);
	});

	it('is deleted along with its work', () => {
		const workId = storeWork();
		insertEntry({ workId });

		db.delete(works).where(eq(works.id, workId)).run();
		expect(db.select().from(entries).all()).toEqual([]);
	});
});
