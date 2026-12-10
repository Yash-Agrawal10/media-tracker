import type { Country } from '#lib/domain.ts';

/** Whether a value looks like a two-letter country code, e.g. "JP". */
export function isCountry(value: string): value is Country {
	return /^[A-Z]{2}$/.test(value);
}

// English, so the server and the browser render the same names.
const names = new Intl.DisplayNames(['en'], { type: 'region' });

/** A country's name, e.g. "Japan" for "JP". Unknown codes stay as they are. */
export function countryName(country: Country): string {
	return names.of(country) ?? country;
}
