import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFetcher } from './http';

// Fake timers make sleeps instant: time only moves when a test advances it.
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	fetchMock.mockReset();
});

function response(status: number, headers: Record<string, string> = {}): Response {
	return new Response(null, { status, headers });
}

// Responds with each status in turn, then 200 once the list runs out.
function respondWith(...statuses: number[]): void {
	for (const status of statuses) fetchMock.mockResolvedValueOnce(response(status));
	fetchMock.mockResolvedValue(response(200));
}

async function advance(ms: number): Promise<void> {
	await vi.advanceTimersByTimeAsync(ms);
}

describe('createFetcher', () => {
	describe('responses', () => {
		it('sends the configured headers', async () => {
			respondWith();
			const get = createFetcher({ minIntervalMs: 0, maxRetries: 0, headers: { 'User-Agent': 'Test' } });

			const pending = get('https://example.com/a');
			await advance(0);

			expect(fetchMock).toHaveBeenCalledWith(
				'https://example.com/a',
				expect.objectContaining({ headers: { 'User-Agent': 'Test' } })
			);
			expect((await pending).status).toBe(200);
		});

		it.each([200, 404, 403, 500])('returns a %i response without retrying', async (status) => {
			respondWith(status);
			const get = createFetcher({ minIntervalMs: 0, maxRetries: 3, headers: {} });

			const pending = get('https://example.com/a');
			await advance(0);

			expect((await pending).status).toBe(status);
			expect(fetchMock).toHaveBeenCalledTimes(1);
		});
	});

	describe('retries', () => {
		it.each([503, 429])('retries a %i response after a second', async (status) => {
			respondWith(status);
			const get = createFetcher({ minIntervalMs: 0, maxRetries: 3, headers: {} });

			const pending = get('https://example.com/a');
			await advance(999);
			expect(fetchMock).toHaveBeenCalledTimes(1);

			await advance(1);
			expect(fetchMock).toHaveBeenCalledTimes(2);
			expect((await pending).status).toBe(200);
		});

		it('doubles the wait after each busy response', async () => {
			respondWith(503, 503, 503);
			const get = createFetcher({ minIntervalMs: 0, maxRetries: 3, headers: {} });

			const pending = get('https://example.com/a');
			await advance(0);
			expect(fetchMock).toHaveBeenCalledTimes(1);

			await advance(1000);
			expect(fetchMock).toHaveBeenCalledTimes(2);

			await advance(2000);
			expect(fetchMock).toHaveBeenCalledTimes(3);

			await advance(3999);
			expect(fetchMock).toHaveBeenCalledTimes(3);
			await advance(1);
			expect(fetchMock).toHaveBeenCalledTimes(4);

			expect((await pending).status).toBe(200);
		});

		it('waits as long as Retry-After asks instead', async () => {
			fetchMock.mockResolvedValueOnce(response(503, { 'Retry-After': '5' }));
			fetchMock.mockResolvedValue(response(200));
			const get = createFetcher({ minIntervalMs: 0, maxRetries: 3, headers: {} });

			const pending = get('https://example.com/a');
			await advance(4999);
			expect(fetchMock).toHaveBeenCalledTimes(1);

			await advance(1);
			expect(fetchMock).toHaveBeenCalledTimes(2);
			expect((await pending).status).toBe(200);
		});

		it('falls back to the normal wait when Retry-After is not a number of seconds', async () => {
			fetchMock.mockResolvedValueOnce(
				response(503, { 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' })
			);
			fetchMock.mockResolvedValue(response(200));
			const get = createFetcher({ minIntervalMs: 0, maxRetries: 3, headers: {} });

			const pending = get('https://example.com/a');
			await advance(1000);

			expect(fetchMock).toHaveBeenCalledTimes(2);
			expect((await pending).status).toBe(200);
		});

		it('returns the last busy response once retries run out', async () => {
			fetchMock.mockResolvedValue(response(503));
			const get = createFetcher({ minIntervalMs: 0, maxRetries: 2, headers: {} });

			const pending = get('https://example.com/a');
			await advance(10_000);

			expect((await pending).status).toBe(503);
			expect(fetchMock).toHaveBeenCalledTimes(3);
		});
	});

	describe('rate limiting', () => {
		it('spaces out simultaneous requests', async () => {
			respondWith();
			const get = createFetcher({ minIntervalMs: 1000, maxRetries: 0, headers: {} });

			const pending = [get('https://example.com/a'), get('https://example.com/b'), get('https://example.com/c')];

			await advance(0);
			expect(fetchMock).toHaveBeenCalledTimes(1);
			await advance(1000);
			expect(fetchMock).toHaveBeenCalledTimes(2);
			await advance(1000);
			expect(fetchMock).toHaveBeenCalledTimes(3);

			expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
				'https://example.com/a',
				'https://example.com/b',
				'https://example.com/c'
			]);
			await Promise.all(pending);
		});

		it("doesn't delay a request after a quiet period", async () => {
			respondWith();
			const get = createFetcher({ minIntervalMs: 1000, maxRetries: 0, headers: {} });

			await Promise.all([get('https://example.com/a'), advance(0)]);
			await advance(5000);

			const pending = get('https://example.com/b');
			await advance(0);
			expect(fetchMock).toHaveBeenCalledTimes(2);
			await pending;
		});

		it('keeps separate fetchers independent', async () => {
			respondWith();
			const slow = createFetcher({ minIntervalMs: 1000, maxRetries: 0, headers: {} });
			const other = createFetcher({ minIntervalMs: 1000, maxRetries: 0, headers: {} });

			const pending = [slow('https://slow.example/a'), slow('https://slow.example/b')];
			pending.push(other('https://other.example/a'));
			await advance(0);

			// The second slow request waits, but the other fetcher's request doesn't.
			expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
				'https://slow.example/a',
				'https://other.example/a'
			]);
			await advance(1000);
			await Promise.all(pending);
		});
	});
});
