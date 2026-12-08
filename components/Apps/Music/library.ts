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

export const DEFAULT_LIBRARY_TRACKS: DemoTrack[] = [
	{
		id: 'itunes-914556579',
		title: 'Night Changes',
		artist: 'One Direction',
		album: 'FOUR (The Ultimate Edition)',
		durationSec: 30,
		seed: 579,
		hue: ['#2c3e50', '#4ca1af'],
		audioUrl:
			'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/f6/ae/38/f6ae3840-e2c4-ff25-2546-cebe08431326/mzaf_15724118202843096992.plus.aac.p.m4a',
		artworkUrl:
			'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/14/e4/98/14e49846-57a9-dc8d-6fa3-5e03ccf3606c/dj.ljogvxod.jpg/600x600bb.jpg',
		source: 'itunes',
	},
	{
		id: 'itunes-695318302',
		title: 'Story of My Life',
		artist: 'One Direction',
		album: 'Midnight Memories (Deluxe Edition)',
		durationSec: 30,
		seed: 302,
		hue: ['#8e2de2', '#4a00e0'],
		audioUrl:
			'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/90/74/8c/90748caf-15d6-3434-4ebc-9ee2baa5b23e/mzaf_15186977162537594006.plus.aac.p.m4a',
		artworkUrl:
			'https://is1-ssl.mzstatic.com/image/thumb/Features125/v4/66/75/88/6675882c-3685-2b6b-f9de-c6d3e06602b5/dj.fuklqvvg.jpg/600x600bb.jpg',
		source: 'itunes',
	},
	{
		id: 'itunes-482734113',
		title: 'What Makes You Beautiful',
		artist: 'One Direction',
		album: 'Up All Night (Deluxe Version)',
		durationSec: 30,
		seed: 113,
		hue: ['#fa2d48', '#ff6482'],
		audioUrl:
			'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/c4/a6/fa/c4a6fa2b-710c-4eee-c32d-583ae013d99d/mzaf_9620667473679053888.plus.aac.p.m4a',
		artworkUrl:
			'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/c3/d4/76/c3d4765f-006e-c9ac-6b83-50ae04894eff/dj.dqbxwvpe.jpg/600x600bb.jpg',
		source: 'itunes',
	},
	{
		id: 'itunes-695318306',
		title: 'You & I',
		artist: 'One Direction',
		album: 'Midnight Memories (Deluxe Edition)',
		durationSec: 30,
		seed: 306,
		hue: ['#1e3c72', '#2a5298'],
		audioUrl:
			'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/c2/e8/e0/c2e8e031-0855-c419-39d5-408f0c0069b1/mzaf_1784843304112430882.plus.aac.p.m4a',
		artworkUrl:
			'https://is1-ssl.mzstatic.com/image/thumb/Features125/v4/66/75/88/6675882c-3685-2b6b-f9de-c6d3e06602b5/dj.fuklqvvg.jpg/600x600bb.jpg',
		source: 'itunes',
	},
	{
		id: 'itunes-1040171616',
		title: 'Drag Me Down',
		artist: 'One Direction',
		album: 'Made In The A.M. (Deluxe Edition)',
		durationSec: 30,
		seed: 616,
		hue: ['#373b44', '#4286f4'],
		audioUrl:
			'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/be/1a/ae/be1aaef9-4493-ad7a-3dfa-d84f0d095dc6/mzaf_15552895106210973679.plus.aac.p.m4a',
		artworkUrl:
			'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/45/ac/db/45acdb3d-1a85-52e3-43d5-195f8f58067d/mzm.qyfviqnb.jpg/600x600bb.jpg',
		source: 'itunes',
	},
	{
		id: 'itunes-1040171617',
		title: 'Perfect',
		artist: 'One Direction',
		album: 'Made In The A.M. (Deluxe Edition)',
		durationSec: 30,
		seed: 617,
		hue: ['#ff9f0a', '#ff375f'],
		audioUrl:
			'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/f4/03/d0/f403d010-8a00-91bf-b319-b331d49d1094/mzaf_12207467144119246085.plus.aac.p.m4a',
		artworkUrl:
			'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/45/ac/db/45acdb3d-1a85-52e3-43d5-195f8f58067d/mzm.qyfviqnb.jpg/600x600bb.jpg',
		source: 'itunes',
	},
];

export const LIKED_KEY = 'ilmi_music_liked_v1';
export const SAVED_TRACKS_KEY = 'ilmi_music_saved_tracks_v1';

export function isValidLiked(data: unknown): data is string[] {
	return Array.isArray(data) && data.every(x => typeof x === 'string');
}

export function isValidSavedTrack(value: unknown): value is DemoTrack {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
	const r = value as Record<string, unknown>;
	if (
		typeof r.id !== 'string' ||
		r.id.trim().length === 0 ||
		typeof r.title !== 'string' ||
		r.title.trim().length === 0 ||
		typeof r.artist !== 'string' ||
		r.artist.trim().length === 0 ||
		typeof r.durationSec !== 'number' ||
		!Number.isFinite(r.durationSec) ||
		r.durationSec <= 0 ||
		typeof r.seed !== 'number' ||
		!Number.isFinite(r.seed) ||
		!Array.isArray(r.hue) ||
		r.hue.length !== 2 ||
		typeof r.hue[0] !== 'string' ||
		typeof r.hue[1] !== 'string'
	) {
		return false;
	}
	if (r.album !== undefined && typeof r.album !== 'string') return false;
	if (
		r.audioUrl !== undefined &&
		(typeof r.audioUrl !== 'string' || !/^https:\/\//i.test(r.audioUrl))
	) {
		return false;
	}
	if (
		r.artworkUrl !== undefined &&
		(typeof r.artworkUrl !== 'string' || !/^https:\/\//i.test(r.artworkUrl))
	) {
		return false;
	}
	if (r.source !== undefined && r.source !== 'itunes' && r.source !== 'demo') return false;
	return true;
}

export function isValidSavedTracks(data: unknown): data is DemoTrack[] {
	return Array.isArray(data) && data.every(isValidSavedTrack);
}

export interface SavedTracksLoadResult {
	tracks: DemoTrack[];
	status: LikedLoadStatus;
}

/** Invalid payloads render empty without overwriting stored data. */
export function loadSavedTracksResult(): SavedTracksLoadResult {
	if (typeof window === 'undefined') return { tracks: [], status: 'unavailable' };
	let raw: string | null;
	try {
		raw = window.localStorage.getItem(SAVED_TRACKS_KEY);
	} catch (error) {
		console.warn('[Music] storage unavailable when loading saved tracks', error);
		return { tracks: [], status: 'unavailable' };
	}
	if (raw === null) return { tracks: [], status: 'absent' };
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!isValidSavedTracks(parsed)) {
			console.warn('[Music] stored saved tracks failed validation, showing none');
			return { tracks: [], status: 'invalid' };
		}
		return { tracks: parsed, status: 'ok' };
	} catch (error) {
		console.warn('[Music] failed to load saved tracks, showing none', error);
		return { tracks: [], status: 'invalid' };
	}
}

/** Persist non-local favorite track metadata so Apple Music favorites survive reload. */
export function saveSavedTracks(tracks: DemoTrack[]): boolean {
	if (typeof window === 'undefined') return false;
	const persistable = tracks.filter(t => t.source !== 'local' && isValidSavedTrack(t));
	try {
		window.localStorage.setItem(SAVED_TRACKS_KEY, JSON.stringify(persistable));
		return true;
	} catch (error) {
		console.warn('[Music] failed to save favorite tracks', error);
		return false;
	}
}

/** Resolve liked IDs into unique DemoTrack items across saved, local, and live search pools. */
export function resolveFavoriteTracks(
	likedIds: ReadonlyArray<string>,
	pools: ReadonlyArray<ReadonlyArray<DemoTrack>>
): DemoTrack[] {
	const byId = new Map<string, DemoTrack>();
	for (const pool of pools) {
		for (const track of pool) {
			if (!byId.has(track.id)) byId.set(track.id, track);
		}
	}
	const out: DemoTrack[] = [];
	const seen = new Set<string>();
	for (const id of likedIds) {
		if (seen.has(id)) continue;
		const track = byId.get(id);
		if (track) {
			seen.add(id);
			out.push(track);
		}
	}
	return out;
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
	_queue: string[],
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
