// HTTP mechanics shared by API clients. Each client passes its own limits and
// headers, and interprets the responses itself.

export type FetcherOptions = {
	/** Minimum time between the starts of two requests. */
	minIntervalMs: number;
	/** Retries after a "busy" response before giving up and returning it. */
	maxRetries: number;
	headers: Record<string, string>;
};

const timeoutMs = 10_000;

/** Each fetcher has its own rate limit, so one API never waits on another's. */
export function createFetcher({ minIntervalMs, maxRetries, headers }: FetcherOptions) {
	let nextSlot = 0;

	// Reserves the next free slot before waiting, so concurrent requests queue up
	// instead of all starting at once.
	async function waitForSlot(): Promise<void> {
		const now = Date.now();
		const slot = Math.max(now, nextSlot);
		nextSlot = slot + minIntervalMs;
		// Even a 0ms timer waits about 1ms, so only sleep when needed.
		if (slot > now) await sleep(slot - now);
	}

	return async function get(url: string): Promise<Response> {
		for (let attempt = 0; ; attempt++) {
			await waitForSlot();
			const response = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
			if (!isBusy(response.status) || attempt === maxRetries) return response;

			// Discard the unused body so the connection can be reused.
			await response.body?.cancel();
			await sleep(retryDelayMs(response, attempt));
		}
	};
}

/** 503 and 429 are the standard "try again later" statuses. */
function isBusy(status: number): boolean {
	return status === 503 || status === 429;
}

/** The server's Retry-After (in seconds) if given, else 1s, 2s, 4s, ... */
function retryDelayMs(response: Response, attempt: number): number {
	const retryAfter = Number(response.headers.get('Retry-After'));
	if (response.headers.has('Retry-After') && Number.isFinite(retryAfter) && retryAfter >= 0) {
		return retryAfter * 1000;
	}
	return 1000 * 2 ** attempt;
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}
