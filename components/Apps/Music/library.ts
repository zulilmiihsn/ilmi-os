export interface DemoTrack {
	id: string;
	title: string;
	artist: string;
	/** Length of the track, seconds. */
	durationSec: number;
	/** Melody seed for the offline WebAudio fallback generator. */
	seed: number;
	/** Artwork gradient stops. */
	hue: [string, string];
	/** Album or collection name (defaults to "Demo Mix" for demo tracks). */
	album?: string;
	/** Real audio URL (iTunes preview or local object URL). */
	audioUrl?: string;
	/** HD album artwork URL. */
	artworkUrl?: string;
	/** Origin of the track. */
	source?: 'demo' | 'itunes' | 'local';
}

const ITUNES_HUES: [string, string][] = [
	['#fa2d48', '#ff6482'],
	['#5e5ce6', '#0a84ff'],
	['#ff9f0a', '#ff375f'],
	['#30d158', '#64d2ff'],
	['#bf5af2', '#5e5ce6'],
];

export const CATALOG_CACHE_TTL_MS = 15 * 60 * 1000;
export const CATALOG_CACHE_MAX_ENTRIES = 30;

export function normalizeCatalogQuery(term: string): string {
	return term.trim().toLowerCase().replace(/\s+/g, ' ');
}

export interface CatalogCache {
	get: (term: string, now?: number) => DemoTrack[] | null;
	set: (term: string, tracks: DemoTrack[], now?: number) => void;
	clear: () => void;
}

/** Bounded, TTL-expiring in-memory cache to protect against iTunes ~20 req/min limits. */
export function createCatalogCache(
	maxEntries = CATALOG_CACHE_MAX_ENTRIES,
	ttlMs = CATALOG_CACHE_TTL_MS
): CatalogCache {
	const store = new Map<string, { tracks: DemoTrack[]; expiresAt: number }>();

	return {
		get(term: string, now = Date.now()): DemoTrack[] | null {
			const key = normalizeCatalogQuery(term);
			if (!key) return null;
			const entry = store.get(key);
			if (!entry) return null;
			if (now >= entry.expiresAt) {
				store.delete(key);
				return null;
			}
			// Refresh recency for LRU eviction.
			store.delete(key);
			store.set(key, entry);
			return entry.tracks;
		},
		set(term: string, tracks: DemoTrack[], now = Date.now()): void {
			const key = normalizeCatalogQuery(term);
			if (!key || maxEntries <= 0) return;
			store.delete(key);
			if (store.size >= maxEntries) {
				const oldestKey = store.keys().next().value;
				if (oldestKey !== undefined) store.delete(oldestKey);
			}
			store.set(key, { tracks, expiresAt: now + ttlMs });
		},
		clear(): void {
			store.clear();
		},
	};
}

/** Validates an iTunes Search API JSON payload into playable tracks. Pure and testable. */
export function parseItunesResults(payload: unknown): DemoTrack[] {
	if (typeof payload !== 'object' || payload === null) return [];
	const results = (payload as { results?: unknown }).results;
	if (!Array.isArray(results)) return [];

	const tracks: DemoTrack[] = [];
	for (const entry of results) {
		if (typeof entry !== 'object' || entry === null) continue;
		const r = entry as Record<string, unknown>;
		const trackId = r.trackId;
		const title = typeof r.trackName === 'string' ? r.trackName.trim() : '';
		const artist = typeof r.artistName === 'string' ? r.artistName.trim() : '';
		const previewUrl = typeof r.previewUrl === 'string' ? r.previewUrl.trim() : '';
		if ((typeof trackId !== 'number' && typeof trackId !== 'string') || !title || !artist) continue;
		if (!/^https:\/\//i.test(previewUrl)) continue;

		const rawArt = typeof r.artworkUrl100 === 'string' ? r.artworkUrl100 : '';
		const artworkUrl = /^https:\/\//i.test(rawArt)
			? rawArt.replace(/100x100bb/i, '600x600bb')
			: undefined;
		const album =
			typeof r.collectionName === 'string' && r.collectionName.trim()
				? r.collectionName.trim()
				: 'Apple Music Preview';
		const durationMs =
			typeof r.trackTimeMillis === 'number' && r.trackTimeMillis > 0
				? Math.min(30, Math.round(r.trackTimeMillis / 1000))
				: 30;
		const seed = Math.abs(Number(trackId)) % 1000 || 17;
		// Hue index is bounded by ITUNES_HUES.length; fallback satisfies strict indexing.
		const hue = ITUNES_HUES[seed % ITUNES_HUES.length] ?? ['#fa2d48', '#ff6482'];

		tracks.push({
			id: `itunes-${trackId}`,
			title,
			artist,
			album,
			durationSec: durationMs,
			seed,
			hue,
			audioUrl: previewUrl,
			artworkUrl,
			source: 'itunes',
		});
	}
	return tracks;
}

export const DEMO_TRACKS: DemoTrack[] = [
	{
		id: 'glasswing',
		title: 'Glasswing',
		artist: 'Pagi Drive',
		durationSec: 24,
		seed: 11,
		hue: ['#5e5ce6', '#0a84ff'],
	},
	{
		id: 'kopi tubruk',
		title: 'Kopi Tubruk',
		artist: 'Samarinda Tapes',
		durationSec: 28,
		seed: 27,
		hue: ['#ff9f0a', '#ff375f'],
	},
	{
		id: 'amparan',
		title: 'Amparan',
		artist: 'Mahakam Drift',
		durationSec: 21,
		seed: 42,
		hue: ['#30d158', '#64d2ff'],
	},
	{
		id: 'senja-darat',
		title: 'Senja Darat',
		artist: 'Pagi Drive',
		durationSec: 32,
		seed: 63,
		hue: ['#ff375f', '#bf5af2'],
	},
	{
		id: 'hujan-batu',
		title: 'Hujan Batu',
		artist: 'Mahakam Drift',
		durationSec: 26,
		seed: 88,
		hue: ['#64d2ff', '#5e5ce6'],
	},
];

export const LIKED_KEY = 'ilmi_music_liked_v1';

export function isValidLiked(data: unknown): data is string[] {
	return Array.isArray(data) && data.every(x => typeof x === 'string');
}

export type LikedLoadStatus = 'ok' | 'absent' | 'invalid' | 'unavailable';

export interface LikedLoadResult {
	liked: string[];
	status: LikedLoadStatus;
}

/** Invalid payloads render as unliked without touching storage. */
export function loadLikedResult(): LikedLoadResult {
	if (typeof window === 'undefined') return { liked: [], status: 'unavailable' };
	let raw: string | null;
	try {
		raw = window.localStorage.getItem(LIKED_KEY);
	} catch (error) {
		console.warn('[Music] storage unavailable when loading likes', error);
		return { liked: [], status: 'unavailable' };
	}
	if (raw === null) return { liked: [], status: 'absent' };
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!isValidLiked(parsed)) {
			console.warn('[Music] stored likes failed validation, showing none');
			return { liked: [], status: 'invalid' };
		}
		return { liked: parsed, status: 'ok' };
	} catch (error) {
		console.warn('[Music] failed to load likes, showing none', error);
		return { liked: [], status: 'invalid' };
	}
}

/** Invalid payloads render as unliked without touching storage. */
export function loadLiked(): string[] {
	return loadLikedResult().liked;
}

/** Partition tracked local blob URLs into those safe to revoke vs still referenced. */
export function partitionLocalBlobUrls(
	trackedUrls: Iterable<string>,
	activeUrls: Iterable<string | undefined>
): { toRevoke: string[]; retained: string[] } {
	const activeSet = new Set<string>();
	for (const url of activeUrls) {
		if (url) activeSet.add(url);
	}
	const toRevoke: string[] = [];
	const retained: string[] = [];
	for (const url of trackedUrls) {
		if (activeSet.has(url)) {
			retained.push(url);
		} else {
			toRevoke.push(url);
		}
	}
	return { toRevoke, retained };
}

/** Returns true when the likes were actually persisted. */
export function saveLiked(ids: string[]): boolean {
	if (typeof window === 'undefined') return false;
	try {
		window.localStorage.setItem(LIKED_KEY, JSON.stringify(ids));
		return true;
	} catch (error) {
		console.warn('[Music] failed to save likes', error);
		return false;
	}
}

export function toggleLiked(ids: string[], id: string): string[] {
	return ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id];
}

export type RepeatMode = 'off' | 'all' | 'one';

/** Deterministic PRNG so shuffle is unit-testable. */
export function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Track order for a fresh play. Shuffled with a random seed live. */
export function buildQueue(
	tracks: DemoTrack[],
	startId: string,
	shuffle: boolean,
	rand = Math.random
): string[] {
	const ids = tracks.map(t => t.id);
	const rest = ids.filter(id => id !== startId);
	if (shuffle) {
		for (let i = rest.length - 1; i > 0; i--) {
			const j = Math.floor(rand() * (i + 1));
			const a = rest[i];
			const b = rest[j];
			if (a === undefined || b === undefined) continue;
			rest[i] = b;
			rest[j] = a;
		}
	}
	return [startId, ...rest];
}

/** Next index with wrap; null stops at the end unless repeat-all. Pure and testable. */
export function nextIndex(queue: string[], current: number, repeat: RepeatMode): number | null {
	if (queue.length === 0) return null;
	if (repeat === 'one') return current;
	const next = current + 1;
	if (next < queue.length) return next;
	return repeat === 'all' ? 0 : null;
}

/** Previous index; restarts the song when past 3s (like iOS). Pure and testable. */
export function prevIndex(
	queue: string[],
	current: number,
	positionSec: number,
	repeat: RepeatMode
): number | 'restart' {
	if (positionSec > 3 || current <= 0) return 'restart';
	if (repeat === 'one') return current;
	return current - 1;
}

/** m:ss, never NaN. */
export function formatPlayerTime(totalSec: number): string {
	const s = Number.isFinite(totalSec) ? Math.max(0, Math.floor(totalSec)) : 0;
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
