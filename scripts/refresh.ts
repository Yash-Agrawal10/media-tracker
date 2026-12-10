// `npm run refresh`: fetches every work in the library from its source again.
// The app's modules are loaded through Vite, as in the app itself, so their
// `$app/env/private` and `#lib` imports work outside it.
import { createServer } from 'vite';

const vite = await createServer({
	server: { middlewareMode: true, hmr: false },
	appType: 'custom',
	logLevel: 'warn'
});

try {
	const { db } = (await vite.ssrLoadModule(
		'/src/lib/server/db/client.ts'
	)) as typeof import('../src/lib/server/db/client.ts');
	const { refreshLibrary } = (await vite.ssrLoadModule(
		'/src/lib/server/refresh.ts'
	)) as typeof import('../src/lib/server/refresh.ts');

	// Overwrites the copies of source data only, but backs up first, like migrations.
	const backup = db.$client.name.replace(/\.db$/, '.before-refresh.db');
	await db.$client.backup(backup);
	console.log(`Backed up the database to ${backup}. Refreshing…`);

	const { refreshed, skipped } = await refreshLibrary();
	console.log(`Refreshed ${refreshed} of ${refreshed + skipped.length} works.`);
	for (const { work, reason } of skipped) {
		console.log(`Skipped "${work.title}" (${work.source} ${work.externalId}): ${reason}`);
	}
} finally {
	await vite.close();
}
