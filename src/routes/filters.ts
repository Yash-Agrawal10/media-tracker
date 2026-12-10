// The library's filters. Each one reads its choice from the URL and checks
// entries against it, and an entry shows when it passes every chosen filter.
import { isCountry } from '#lib/country.ts';
import { forms, mediums, statuses } from '#lib/domain.ts';
import type { Country, Form, Medium, Status } from '#lib/domain.ts';
import { isOneOf } from '#lib/type-guards.ts';
import type { Entry, Work } from '#lib/server/db/schema.ts';

/** What each filter can be set to, by its URL key, e.g. `?medium=book`. */
export type Choices = { medium: Medium; status: Status; form: Form; country: Country };

/** The fields filters read, so tests can pass small objects. */
export type Filterable = Pick<Entry, 'status'> & { work: Pick<Work, 'medium' | 'properties'> };

/** A filter reads its choice from the URL and checks entries against it. */
type Filter<Choice> = {
	/** Null for a value that isn't a valid choice. */
	parse: (value: string) => Choice | null;
	test: (choice: Choice, entry: Filterable) => boolean;
};

const filters: { [K in keyof Choices]: Filter<Choices[K]> } = {
	medium: {
		parse: (value) => (isOneOf(mediums, value) ? value : null),
		test: (medium, entry) => entry.work.medium === medium
	},
	status: {
		parse: (value) => (isOneOf(statuses, value) ? value : null),
		test: (status, entry) => entry.status === status
	},
	form: {
		parse: (value) => (isOneOf(forms, value) ? value : null),
		test: (form, entry) => entry.work.properties.form === form
	},
	// Any of a work's countries, so co-productions show under each.
	country: {
		parse: (value) => (isCountry(value) ? value : null),
		test: (country, entry) => entry.work.properties.country?.includes(country) ?? false
	}
};

// Object.keys returns plain strings, but the table's type fixes its keys.
const keys = Object.keys(filters) as (keyof Choices)[];

// TypeScript can't tell that `choices[key]` and `filters[key]` belong together
// in a loop over keys, but can in a function generic over the key, hence these.

/** Whether an entry passes one filter. An unchosen filter passes everything. */
function passes<K extends keyof Choices>(key: K, choices: Partial<Choices>, entry: Filterable) {
	const choice = choices[key];
	return choice === undefined || filters[key].test(choice, entry);
}

/** Sets one choice from its URL value, unless the value is missing or bad. */
function readChoice<K extends keyof Choices>(
	key: K,
	choices: Partial<Choices>,
	value: string | null
) {
	const choice = value === null ? null : filters[key].parse(value);
	if (choice !== null) choices[key] = choice;
}

/** Whether an entry passes every chosen filter. */
export function matches(entry: Filterable, choices: Partial<Choices>): boolean {
	return keys.every((key) => passes(key, choices, entry));
}

/** The choices in a URL. Bad values are left out, so a bad link still works. */
export function readChoices(params: Pick<URLSearchParams, 'get'>): Partial<Choices> {
	const choices: Partial<Choices> = {};
	for (const key of keys) readChoice(key, choices, params.get(key));
	return choices;
}

/** Adds the choices to URL parameters, always in the same order. */
export function writeChoices(params: URLSearchParams, choices: Partial<Choices>) {
	for (const key of keys) {
		const choice = choices[key];
		if (choice !== undefined) params.set(key, choice);
	}
}
