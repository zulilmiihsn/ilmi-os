import { describe, it, expect, afterEach } from 'vitest';
import {
	LIKED_KEY,
	SAVED_TRACKS_KEY,
	buildQueue,
	createCatalogCache,
	formatPlayerTime,
	isValidLiked,
	loadLikedResult,
	loadSavedTracksResult,
	nextIndex,
	parseItunesResults,
	partitionLocalBlobUrls,
	prevIndex,
	resolveFavoriteTracks,
	saveSavedTracks,
	toggleLiked,
	type DemoTrack,
} from './library';

const SAMPLE_TRACKS: DemoTrack[] = [
	{
		id: 'itunes-1',
		title: 'Hati-Hati di Jalan',
		artist: 'Tulus',
		album: 'Manusia',
		durationSec: 30,
		seed: 1,
		hue: ['#fa2d48', '#ff6482'],
		audioUrl: 'https://audio-ssl.itunes.apple.com/preview-1.m4a',
		artworkUrl: 'https://is1-ssl.mzstatic.com/art-1.jpg',
		source: 'itunes',
	},
	{
		id: 'itunes-2',
		title: 'Evaluasi',
		artist: 'Hindia',
		album: 'Menari dengan Bayangan',
		durationSec: 30,
		seed: 2,
		hue: ['#5e5ce6', '#0a84ff'],
		audioUrl: 'https://audio-ssl.itunes.apple.com/preview-2.m4a',
		source: 'itunes',
	},
	{
		id: 'itunes-3',
		title: 'Yellow',
		artist: 'Coldplay',
		album: 'Parachutes',
		durationSec: 30,
		seed: 3,
		hue: ['#ff9f0a', '#ff375f'],
		audioUrl: 'https://audio-ssl.itunes.apple.com/preview-3.m4a',
		source: 'itunes',
	},
];

describe('music queue', () => {
	it('starts playback on the picked track in order', () => {
		expect(buildQueue(SAMPLE_TRACKS, 'itunes-2', false)).toEqual([
			'itunes-2',
			'itunes-1',
			'itunes-3',
		]);
	});

	it('shuffles deterministically with a seeded rand', () => {
		const a = buildQueue(SAMPLE_TRACKS, 'itunes-1', true, () => 0.1);
		const b = buildQueue(SAMPLE_TRACKS, 'itunes-1', true, () => 0.1);
		expect(a).toEqual(b);
		expect(a[0]).toBe('itunes-1');
		expect([...a].sort()).toEqual([...SAMPLE_TRACKS.map(t => t.id)].sort());
	});

	it('advances, wraps, and stops per repeat mode', () => {
		const q = ['a', 'b', 'c'];
		expect(nextIndex(q, 0, 'off')).toBe(1);
		expect(nextIndex(q, 2, 'off')).toBeNull();
		expect(nextIndex(q, 2, 'all')).toBe(0);
		expect(nextIndex(q, 1, 'one')).toBe(1);
		expect(nextIndex([], 0, 'all')).toBeNull();
	});

	it('restarts past 3s like iOS, else steps back', () => {
		expect(prevIndex(['a', 'b'], 1, 10, 'off')).toBe('restart');
		expect(prevIndex(['a', 'b'], 1, 2, 'off')).toBe(0);
		expect(prevIndex(['a', 'b'], 0, 0, 'off')).toBe('restart');
		expect(prevIndex(['a', 'b'], 1, 0, 'one')).toBe(1);
	});

	it('toggles and validates likes', () => {
		expect(toggleLiked([], 'x')).toEqual(['x']);
		expect(toggleLiked(['x'], 'x')).toEqual([]);
		expect(isValidLiked(['x'])).toBe(true);
		expect(isValidLiked([1])).toBe(false);
	});

	it('formats player times', () => {
		expect(formatPlayerTime(65)).toBe('1:05');
		expect(formatPlayerTime(NaN)).toBe('0:00');
	});

	it('parses iTunes search payloads and upgrades artwork to 600px', () => {
		const tracks = parseItunesResults({
			results: [
				{
					trackId: 99,
					trackName: 'Hati-Hati di Jalan',
					artistName: 'Tulus',
					collectionName: 'Manusia',
					previewUrl: 'https://audio-ssl.itunes.apple.com/preview.m4a',
					artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/100x100bb.jpg',
					trackTimeMillis: 242000,
				},
				{ trackId: 100, trackName: 'No Preview', artistName: 'X', previewUrl: 'http://insecure' },
			],
		});
		expect(tracks).toHaveLength(1);
		expect(tracks[0]).toMatchObject({
			id: 'itunes-99',
			title: 'Hati-Hati di Jalan',
			artist: 'Tulus',
			album: 'Manusia',
			durationSec: 30,
			source: 'itunes',
			artworkUrl: 'https://is1-ssl.mzstatic.com/image/thumb/600x600bb.jpg',
		});
		expect(parseItunesResults(null)).toEqual([]);
	});

	it('caches catalog search queries with normalization, TTL expiry, and LRU eviction', () => {
		const cache = createCatalogCache(2, 1000);
		const trackA = SAMPLE_TRACKS.slice(0, 1);
		const trackB = SAMPLE_TRACKS.slice(1, 2);
		const trackC = SAMPLE_TRACKS.slice(2, 3);

		cache.set('  Tulus  ', trackA, 100);
		expect(cache.get('tulus', 500)).toEqual(trackA);
		expect(cache.get('tulus', 1100)).toBeNull();

		cache.set('alpha', trackA, 2000);
		cache.set('beta', trackB, 2000);
		// Touch alpha so beta becomes least-recently-used.
		expect(cache.get('alpha', 2100)).toEqual(trackA);
		cache.set('gamma', trackC, 2200);
		expect(cache.get('beta', 2300)).toBeNull();
		expect(cache.get('alpha', 2300)).toEqual(trackA);
		expect(cache.get('gamma', 2300)).toEqual(trackC);
	});

	it('partitions local blob URLs so active background tracks stay alive', () => {
		const result = partitionLocalBlobUrls(
			['blob:active', 'blob:old-1', 'blob:old-2'],
			['blob:active', undefined]
		);
		expect(result.retained).toEqual(['blob:active']);
		expect(result.toRevoke).toEqual(['blob:old-1', 'blob:old-2']);
	});
});

describe('music liked storage status', () => {
	const holder = globalThis as unknown as {
		window?: unknown;
		localStorage?: Storage;
	};
	const origWindow = holder.window;
	const origStorage = holder.localStorage;

	afterEach(() => {
		if (origWindow === undefined) delete holder.window;
		else holder.window = origWindow;
		if (origStorage === undefined) delete holder.localStorage;
		else holder.localStorage = origStorage;
	});

	it('distinguishes absent, ok, and invalid liked payloads without overwriting', () => {
		const map = new Map<string, string>();
		holder.localStorage = {
			getItem: (k: string) => map.get(k) ?? null,
			setItem: (k: string, v: string) => {
				map.set(k, v);
			},
			removeItem: (k: string) => {
				map.delete(k);
			},
			clear: () => map.clear(),
			key: (i: number) => Array.from(map.keys())[i] ?? null,
			get length() {
				return map.size;
			},
		} as Storage;
		holder.window = holder;

		expect(loadLikedResult()).toEqual({ liked: [], status: 'absent' });

		map.set(LIKED_KEY, '{corrupt');
		expect(loadLikedResult()).toEqual({ liked: [], status: 'invalid' });
		expect(map.get(LIKED_KEY)).toBe('{corrupt');

		map.set(LIKED_KEY, JSON.stringify({ not: 'an-array' }));
		expect(loadLikedResult()).toEqual({ liked: [], status: 'invalid' });

		map.set(LIKED_KEY, JSON.stringify(['itunes-1']));
		expect(loadLikedResult()).toEqual({ liked: ['itunes-1'], status: 'ok' });
	});

	it('persists and validates saved Apple Music favorite track metadata without overwriting invalid storage', () => {
		const map = new Map<string, string>();
		holder.localStorage = {
			getItem: (k: string) => map.get(k) ?? null,
			setItem: (k: string, v: string) => {
				map.set(k, v);
			},
			removeItem: (k: string) => {
				map.delete(k);
			},
			clear: () => map.clear(),
			key: (i: number) => Array.from(map.keys())[i] ?? null,
			get length() {
				return map.size;
			},
		} as Storage;
		holder.window = holder;

		expect(loadSavedTracksResult()).toEqual({ tracks: [], status: 'absent' });

		map.set(SAVED_TRACKS_KEY, '{broken');
		expect(loadSavedTracksResult()).toEqual({ tracks: [], status: 'invalid' });
		expect(map.get(SAVED_TRACKS_KEY)).toBe('{broken');

		const localTrack: DemoTrack = {
			id: 'local-1',
			title: 'Local Audio',
			artist: 'Local File',
			durationSec: 60,
			seed: 7,
			hue: ['#fa2d48', '#ff6482'],
			audioUrl: 'blob:http://localhost/1',
			source: 'local',
		};
		const itunesTrack = SAMPLE_TRACKS[0];
		expect(itunesTrack).toBeDefined();
		if (itunesTrack) {
			expect(saveSavedTracks([itunesTrack, localTrack])).toBe(true);
			const loaded = loadSavedTracksResult();
			expect(loaded.status).toBe('ok');
			expect(loaded.tracks).toEqual([itunesTrack]);
			expect(resolveFavoriteTracks(['itunes-1', 'local-1', 'itunes-1'], [loaded.tracks, [localTrack]])).toEqual([
				itunesTrack,
				localTrack,
			]);
		}
	});
});
