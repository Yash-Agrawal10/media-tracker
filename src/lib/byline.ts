import { bylineProperties, type Medium, type Properties } from '#lib/domain.ts';

/** The names under a work's title, e.g. "Neil Gaiman, Terry Pratchett". */
export function byline(medium: Medium, properties: Properties): string {
	return bylineProperties[medium]
		.flatMap((property) => properties[property] ?? [])
		.map((credit) => credit.name)
		.join(', ');
}
