import { sql, type SQL } from 'drizzle-orm';
import {
	check,
	integer,
	sqliteTable,
	text,
	uniqueIndex,
	type AnySQLiteColumn
} from 'drizzle-orm/sqlite-core';

export const workTypes = ['album', 'book', 'anime'] as const;
export const sources = ['musicbrainz', 'openlibrary', 'tmdb'] as const;
export const statuses = ['planned', 'in_progress', 'finished', 'dropped'] as const;
export const ratings = ['loved', 'liked', 'fine', 'disliked'] as const;

export type Creator = { id: string; name: string };

// Values are our own constants, so inlining them into SQL is safe.
function oneOf(column: AnySQLiteColumn, values: readonly string[]): SQL {
	return sql`${column} in (${sql.raw(values.map((v) => `'${v}'`).join(', '))})`;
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
		type: text('type', { enum: workTypes }).notNull(),
		source: text('source', { enum: sources }).notNull(),
		// In the source's own format. TMDB IDs include the kind ("tv/1429") since
		// TMDB numbers movies and shows separately.
		externalId: text('external_id').notNull(),
		title: text('title').notNull(),
		creators: text('creators', { mode: 'json' }).$type<Creator[]>().notNull(),
		year: integer('year'),
		coverUrl: text('cover_url'),
		...timestamps
	},
	(t) => [
		uniqueIndex('works_source_external_id').on(t.source, t.externalId),
		check('works_type', oneOf(t.type, workTypes)),
		check('works_source', oneOf(t.source, sources))
	]
);

export const entries = sqliteTable(
	'entries',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		workId: integer('work_id')
			.notNull()
			.unique()
			.references(() => works.id, { onDelete: 'cascade' }),
		status: text('status', { enum: statuses }).notNull(),
		// Partial ISO date: "2024", "2024-03", or "2024-03-15".
		date: text('date'),
		rating: text('rating', { enum: ratings }),
		notes: text('notes'),
		...timestamps
	},
	(t) => [
		check('entries_status', oneOf(t.status, statuses)),
		check('entries_rating', oneOf(t.rating, ratings)),
		check(
			'entries_date',
			sql`${t.date} glob '[0-9][0-9][0-9][0-9]'
				or ${t.date} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
				or ${t.date} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`
		)
	]
);
