import { sql, type SQL } from 'drizzle-orm';
import {
	check,
	integer,
	sqliteTable,
	text,
	uniqueIndex,
	type AnySQLiteColumn
} from 'drizzle-orm/sqlite-core';
import { mediums, ratings, sources, statuses, type Properties } from '#lib/domain.ts';

/**
 * A CHECK condition that the column is one of the values, e.g. `"status" in ('planned', ...)`.
 * Values are our own constants, so inlining them into SQL is safe.
 */
function oneOf(column: AnySQLiteColumn, values: readonly string[]): SQL {
	return sql`${column} in (${sql.raw(values.map((v) => `'${v}'`).join(', '))})`;
}

/**
 * A CHECK condition that the column holds a real partial date, matching
 * `isPartialDate`. SQLite's `date()` rolls invalid days over like `Date.UTC`
 * and gives NULL for an invalid month, so comparing with `is` (not `=`) fails
 * on both instead of passing as NULL.
 */
function partialDate(column: AnySQLiteColumn): SQL {
	return sql`${column} glob '[0-9][0-9][0-9][0-9]'
		or (${column} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
			and date(${column} || '-01') is ${column} || '-01')
		or (${column} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
			and date(${column}) is ${column})`;
}

const timestamps = {
	createdAt: text('created_at')
		.notNull()
		.$defaultFn(() => new Date().toISOString()),
	updatedAt: text('updated_at')
		.notNull()
		.$defaultFn(() => new Date().toISOString())
		.$onUpdate(() => new Date().toISOString())
};

// Note: a CHECK passes when its value is NULL, so optional columns need no extra case.

export const works = sqliteTable(
	'works',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		medium: text('medium', { enum: mediums }).notNull(),
		source: text('source', { enum: sources }).notNull(),
		// In the source's own format.
		externalId: text('external_id').notNull(),
		title: text('title').notNull(),
		// The database doesn't check its shape, so only write it through the `Properties` type.
		properties: text('properties', { mode: 'json' }).$type<Properties>().notNull(),
		// When the work first came out, as a partial date.
		released: text('released'),
		coverUrl: text('cover_url'),
		...timestamps
	},
	(t) => [
		uniqueIndex('works_source_external_id').on(t.source, t.externalId),
		check('works_medium', oneOf(t.medium, mediums)),
		check('works_source', oneOf(t.source, sources)),
		check('works_released', partialDate(t.released))
	]
);

/** A stored work: a whole row. */
export type Work = typeof works.$inferSelect;

/**
 * A work's own data, before it's stored: everything the database doesn't fill in.
 * Sources describe works in this shape.
 */
export type WorkFields = Omit<Work, 'id' | 'createdAt' | 'updatedAt'>;

export const entries = sqliteTable(
	'entries',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		workId: integer('work_id')
			.notNull()
			.unique()
			.references(() => works.id, { onDelete: 'cascade' }),
		status: text('status', { enum: statuses }).notNull(),
		// When the entry was finished, as a partial date. Only a finished entry has one.
		finished: text('finished'),
		rating: text('rating', { enum: ratings }),
		notes: text('notes'),
		...timestamps
	},
	(t) => [
		check('entries_status', oneOf(t.status, statuses)),
		check('entries_rating', oneOf(t.rating, ratings)),
		check('entries_finished', partialDate(t.finished)),
		check('entries_finished_status', sql`${t.status} = 'finished' or ${t.finished} is null`)
	]
);

/** A stored entry: a whole row. Null fields aren't set. */
export type Entry = typeof entries.$inferSelect;

/** What the user sets on an entry, e.g. from the form. */
export type EntryFields = Omit<Entry, 'id' | 'workId' | 'createdAt' | 'updatedAt'>;
