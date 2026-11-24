import { defineEnvVars } from '@sveltejs/kit/env';

// By default a variable only has to exist. This also rejects an empty value.
function required(value: string | undefined): string {
	if (!value) throw new Error('Must be set and non-empty');
	return value;
}

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'Path to the SQLite database file.', schema: required },
	MUSICBRAINZ_CONTACT: {
		description: 'Email or URL sent to MusicBrainz in the User-Agent, as their API requires.',
		schema: required
	}
});
