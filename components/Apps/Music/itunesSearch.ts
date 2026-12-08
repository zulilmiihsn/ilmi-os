import { parseItunesResults, type DemoTrack } from './library';

export type ItunesSearchResult =
	| { status: 'ok'; tracks: DemoTrack[] }
	| { status: 'rate_limited' }
	| { status: 'aborted' }
	| { status: 'error' };

const ITUNES_SEARCH_BASE = 'https://itunes.apple.com/search';
const JSONP_TIMEOUT_MS = 8000;

let jsonpCounter = 0;

function isAbortError(err: unknown): boolean {
	return (
		(err instanceof DOMException && err.name === 'AbortError') ||
		(err instanceof Error && err.name === 'AbortError')
	);
}

/**
 * Fallback JSONP transport for Apple's iTunes Search API.
 * Used only if standard `fetch` fails (e.g. APAC Akamai CORS drop or strict privacy shield).
 */
export function fetchItunesJsonp(term: string, signal?: AbortSignal): Promise<unknown> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(new DOMException('Aborted', 'AbortError'));
			return;
		}
		if (typeof window === 'undefined' || typeof document === 'undefined' || !document.head) {
			reject(new Error('JSONP unavailable'));
			return;
		}

		jsonpCounter += 1;
		const callbackName = `__ilmiItunesCb_${Date.now()}_${jsonpCounter}`;
		const script = document.createElement('script');
		let settled = false;

		const cleanup = () => {
			if (timerId !== null) {
				clearTimeout(timerId);
				timerId = null;
			}
			signal?.removeEventListener('abort', onAbort);
			Reflect.deleteProperty(window, callbackName);
			script.remove();
		};

		const finishResolve = (payload: unknown) => {
			if (settled) return;
			settled = true;
			cleanup();
			resolve(payload);
		};

		const finishReject = (error: unknown) => {
			if (settled) return;
			settled = true;
			cleanup();
			reject(error);
		};

		const onAbort = () => {
			finishReject(new DOMException('Aborted', 'AbortError'));
		};

		let timerId: ReturnType<typeof setTimeout> | null = setTimeout(() => {
			finishReject(new Error('iTunes search timed out'));
		}, JSONP_TIMEOUT_MS);

		Reflect.set(window, callbackName, (payload: unknown) => {
			finishResolve(payload);
		});

		script.async = true;
		script.referrerPolicy = 'no-referrer';
		script.src = `${ITUNES_SEARCH_BASE}?term=${encodeURIComponent(term)}&media=music&entity=song&limit=12&callback=${encodeURIComponent(callbackName)}`;
		script.onerror = () => finishReject(new Error('iTunes JSONP failed'));

		signal?.addEventListener('abort', onAbort, { once: true });
		document.head.appendChild(script);
	});
}

/**
 * Queries Apple Music / iTunes catalog via `fetch`, automatically falling back
 * to Apple's native JSONP callback when cross-origin `fetch` is blocked.
 */
export async function searchItunesCatalog(
	term: string,
	signal?: AbortSignal,
	options?: {
		fetchImpl?: typeof fetch;
		jsonpImpl?: (query: string, abortSignal?: AbortSignal) => Promise<unknown>;
	}
): Promise<ItunesSearchResult> {
	const doFetch = options?.fetchImpl ?? fetch;
	const doJsonp = options?.jsonpImpl ?? fetchItunesJsonp;
	const url = `${ITUNES_SEARCH_BASE}?term=${encodeURIComponent(term)}&media=music&entity=song&limit=12`;

	try {
		const res = await doFetch(url, { signal });
		if (res.status === 429 || res.status === 403) {
			return { status: 'rate_limited' };
		}
		if (!res.ok) {
			throw new Error(`HTTP ${res.status}`);
		}
		const json: unknown = await res.json();
		if (signal?.aborted) return { status: 'aborted' };
		return { status: 'ok', tracks: parseItunesResults(json) };
	} catch (err) {
		if (signal?.aborted || isAbortError(err)) {
			return { status: 'aborted' };
		}
		// Cross-origin fetch failed (CORS / Akamai edge drop) — fall back to JSONP
		try {
			const json = await doJsonp(term, signal);
			if (signal?.aborted) return { status: 'aborted' };
			return { status: 'ok', tracks: parseItunesResults(json) };
		} catch (jsonpErr) {
			if (signal?.aborted || isAbortError(jsonpErr)) {
				return { status: 'aborted' };
			}
			return { status: 'error' };
		}
	}
}
