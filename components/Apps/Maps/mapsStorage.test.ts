import { describe, it, expect, afterEach, vi } from 'vitest';
import {
	MAPS_PLACES_KEY,
	MAX_RECENT_PLACES,
	MAX_SAVED_PLACES,
	decodeMapsPlaces,
	decodeSavedPlace,
	isPlaceSaved,
	loadMapsPlacesResult,
	recordRecentPlace,
	saveMapsPlaces,
	toggleSavedPlace,
	type SavedPlace,
} from './mapsStorage';

const MONAS: SavedPlace = {
	id: 'monas',
	name: 'Monas',
	subtitle: 'Central Jakarta, Indonesia',
	category: 'Landmark',
	lat: -6.175392,
	lon: 106.827153,
};

const SHIBUYA: SavedPlace = {
	id: 'shibuya',
	name: 'Shibuya Crossing',
	subtitle: 'Tokyo, Japan',
	category: 'Landmark',
	lat: 35.659494,
	lon: 139.700553,
};

describe('mapsStorage validation and pure helpers', () => {
	it('accepts valid places and rejects out-of-bounds or non-finite coordinates', () => {
		expect(decodeSavedPlace(MONAS)).toEqual(MONAS);
		expect(decodeSavedPlace({ ...MONAS, lat: 90, lon: -180 })).not.toBeNull();
		expect(decodeSavedPlace({ ...MONAS, lat: -90, lon: 180 })).not.toBeNull();

		expect(decodeSavedPlace({ ...MONAS, lat: 90.001 })).toBeNull();
		expect(decodeSavedPlace({ ...MONAS, lat: -90.1 })).toBeNull();
		expect(decodeSavedPlace({ ...MONAS, lon: 180.1 })).toBeNull();
		expect(decodeSavedPlace({ ...MONAS, lon: -180.1 })).toBeNull();
		expect(decodeSavedPlace({ ...MONAS, lat: Number.NaN })).toBeNull();
		expect(decodeSavedPlace({ ...MONAS, lon: Number.POSITIVE_INFINITY })).toBeNull();
		expect(decodeSavedPlace({ ...MONAS, id: '   ' })).toBeNull();
		expect(decodeSavedPlace({ ...MONAS, name: '' })).toBeNull();
		expect(decodeSavedPlace(null)).toBeNull();
	});

	it('decodes valid payloads including valid-empty and rejects malformed structures', () => {
		expect(decodeMapsPlaces({ saved: [], recents: [] })).toEqual({ saved: [], recents: [] });
		expect(decodeMapsPlaces({ saved: [MONAS], recents: [SHIBUYA] })).toEqual({
			saved: [MONAS],
			recents: [SHIBUYA],
		});
		expect(decodeMapsPlaces([])).toBeNull();
		expect(decodeMapsPlaces({ saved: [] })).toBeNull();
		expect(decodeMapsPlaces({ saved: [{ ...MONAS, lat: 999 }], recents: [] })).toBeNull();
		expect(decodeMapsPlaces({ saved: [], recents: ['not-a-place'] })).toBeNull();
	});

	it('toggles saved places and enforces cap', () => {
		const added = toggleSavedPlace([], MONAS);
		expect(added).toEqual([MONAS]);
		expect(isPlaceSaved(added, MONAS.id)).toBe(true);
		expect(toggleSavedPlace(added, MONAS)).toEqual([]);

		const full: SavedPlace[] = Array.from({ length: MAX_SAVED_PLACES }, (_, i) => ({
			...MONAS,
			id: `p-${i}`,
			name: `Place ${i}`,
		}));
		const next = toggleSavedPlace(full, SHIBUYA);
		expect(next).toHaveLength(MAX_SAVED_PLACES);
		expect(next[0]?.id).toBe(SHIBUYA.id);
	});

	it('records recents deduped to front and enforces cap', () => {
		const r1 = recordRecentPlace([], MONAS);
		const r2 = recordRecentPlace(r1, SHIBUYA);
		const r3 = recordRecentPlace(r2, MONAS);
		expect(r3.map(p => p.id)).toEqual([MONAS.id, SHIBUYA.id]);

		const full: SavedPlace[] = Array.from({ length: MAX_RECENT_PLACES + 5 }, (_, i) => ({
			...MONAS,
			id: `r-${i}`,
			name: `Recent ${i}`,
		}));
		const capped = recordRecentPlace(full, SHIBUYA);
		expect(capped).toHaveLength(MAX_RECENT_PLACES);
		expect(capped[0]?.id).toBe(SHIBUYA.id);
	});
});

describe('mapsStorage persistence & corruption detection', () => {
	const holder = globalThis as unknown as { window?: unknown; localStorage?: Storage };
	const origWindow = holder.window;
	const origStorage = holder.localStorage;

	afterEach(() => {
		vi.restoreAllMocks();
		holder.window = origWindow;
		holder.localStorage = origStorage;
	});

	function installStorage(initial?: Record<string, string>) {
		const map = new Map<string, string>(Object.entries(initial ?? {}));
		const storage = {
			getItem: (k: string) => (map.has(k) ? (map.get(k) ?? null) : null),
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
		} as unknown as Storage;
		holder.localStorage = storage;
		holder.window = { localStorage: storage };
		return map;
	}

	it('distinguishes absent, valid-empty, saved data, and corrupted payloads without overwriting corrupt data', () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});

		installStorage();
		expect(loadMapsPlacesResult()).toEqual({
			data: { saved: [], recents: [] },
			corrupted: false,
		});

		installStorage({ [MAPS_PLACES_KEY]: JSON.stringify({ saved: [], recents: [] }) });
		expect(loadMapsPlacesResult()).toEqual({
			data: { saved: [], recents: [] },
			corrupted: false,
		});

		installStorage();
		expect(saveMapsPlaces({ saved: [MONAS], recents: [SHIBUYA] })).toBe(true);
		expect(loadMapsPlacesResult()).toEqual({
			data: { saved: [MONAS], recents: [SHIBUYA] },
			corrupted: false,
		});

		const corruptJson = installStorage({ [MAPS_PLACES_KEY]: '{broken' });
		expect(loadMapsPlacesResult()).toEqual({
			data: { saved: [], recents: [] },
			corrupted: true,
		});
		expect(corruptJson.get(MAPS_PLACES_KEY)).toBe('{broken');

		const invalidCoord = JSON.stringify({ saved: [{ ...MONAS, lat: 200 }], recents: [] });
		const corruptCoords = installStorage({ [MAPS_PLACES_KEY]: invalidCoord });
		expect(loadMapsPlacesResult()).toEqual({
			data: { saved: [], recents: [] },
			corrupted: true,
		});
		expect(corruptCoords.get(MAPS_PLACES_KEY)).toBe(invalidCoord);
	});

	it('reports unavailable or quota-exceeded storage without throwing', () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});

		holder.window = undefined;
		expect(loadMapsPlacesResult()).toEqual({
			data: { saved: [], recents: [] },
			corrupted: false,
		});
		expect(saveMapsPlaces({ saved: [MONAS], recents: [] })).toBe(false);

		installStorage();
		vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation(() => {
			throw new DOMException('Quota exceeded', 'QuotaExceededError');
		});
		expect(saveMapsPlaces({ saved: [MONAS], recents: [] })).toBe(false);
	});
});
