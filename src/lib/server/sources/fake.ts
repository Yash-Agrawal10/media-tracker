import type { WorkInput } from '#lib/server/db/works.ts';
import type { Candidate, SourceClient } from './types';

// Temporary stand-in for MusicBrainz so the add page can be built first.
const albums: WorkInput[] = [
	album('fake-1', 'Discovery', 'Daft Punk', 2001),
	album('fake-2', 'In Rainbows', 'Radiohead', 2007),
	album('fake-3', 'Kid A', 'Radiohead', 2000),
	album('fake-4', 'To Pimp a Butterfly', 'Kendrick Lamar', 2015)
];

function album(externalId: string, title: string, artist: string, year: number): WorkInput {
	const creators = [{ id: `fake-${artist}`, name: artist }];
	return { type: 'album', source: 'musicbrainz', externalId, title, creators, year, coverUrl: null };
}

function toCandidate(work: WorkInput): Candidate {
	return {
		source: work.source,
		externalId: work.externalId,
		title: work.title,
		creators: work.creators.map((c) => c.name),
		year: work.year ?? null,
		coverUrl: work.coverUrl ?? null
	};
}

function contains(text: string, part: string): boolean {
	return text.toLowerCase().includes(part.toLowerCase());
}

export const fake: SourceClient = {
	async search({ title, creator }) {
		return albums
			.filter((a) => contains(a.title, title))
			.filter((a) => !creator || a.creators.some((c) => contains(c.name, creator)))
			.map(toCandidate);
	},
	async lookup(externalId) {
		return albums.find((a) => a.externalId === externalId);
	}
};
