import { defineEnvVars } from '@sveltejs/kit/env';

/** By default a variable only has to exist. This also rejects an empty value. */
function required(value: string | undefined): string {
	if (!value) throw new Error('Must be set and non-empty');
	return value;
}

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'Path to the SQLite database file.', schema: required },
	API_CONTACT: {
		description: 'Email sent to external APIs in the User-Agent, as they ask for a contact.',
		schema: required
	},
	TMDB_TOKEN: {
		description: "TMDB's API Read Access Token, from your TMDB account's API settings.",
		schema: required
	}
});
