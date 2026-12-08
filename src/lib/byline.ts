import { bylineProperties, type Medium, type Properties } from '#lib/domain.ts';

/**
 * The names under a work's title, e.g. "Neil Gaiman, Terry Pratchett": those of
 * the first of the medium's byline credits that has any.
 */
export function byline(medium: Medium, properties: Properties): string {
	for (const property of bylineProperties[medium]) {
		const credits = properties[property];
		if (credits && credits.length > 0) return credits.map((credit) => credit.name).join(', ');
	}
	return '';
}
