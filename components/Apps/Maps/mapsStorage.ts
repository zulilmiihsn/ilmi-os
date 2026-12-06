import type { MapPlace } from './mapMath';

export type SavedPlace = MapPlace;

export interface MapsPlacesData {
	saved: SavedPlace[];
	recents: SavedPlace[];
}

export interface MapsPlacesLoadResult {
	data: MapsPlacesData;
	corrupted: boolean;
}

export const MAPS_PLACES_KEY = 'ilmi:maps-places:v1';
export const MAX_SAVED_PLACES = 30;
export const MAX_RECENT_PLACES = 20;

function isValidCoordinate(lat: number, lon: number): boolean {
	return (
		Number.isFinite(lat) &&
		Number.isFinite(lon) &&
		lat >= -90 &&
		lat <= 90 &&
		lon >= -180 &&
		lon <= 180
	);
}

/** Validates a single stored place with strict finite coordinate bounds. */
export function decodeSavedPlace(record: unknown): SavedPlace | null {
	if (typeof record !== 'object' || record === null || Array.isArray(record)) return null;
	const item = record as Record<string, unknown>;
	if (typeof item.id !== 'string' || item.id.trim().length === 0) return null;
	if (typeof item.name !== 'string' || item.name.trim().length === 0) return null;
	if (typeof item.subtitle !== 'string') return null;
	if (typeof item.category !== 'string') return null;
	if (typeof item.lat !== 'number' || typeof item.lon !== 'number') return null;
	if (!isValidCoordinate(item.lat, item.lon)) return null;
	return {
		id: item.id.trim(),
		name: item.name.trim(),
		subtitle: item.subtitle,
		category: item.category,
		lat: item.lat,
		lon: item.lon,
	};
}

/** Validates a stored `{ saved, recents }` payload. Empty arrays are valid; anything malformed is null. */
export function decodeMapsPlaces(payload: unknown): MapsPlacesData | null {
	if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return null;
	const obj = payload as Record<string, unknown>;
	if (!Array.isArray(obj.saved) || !Array.isArray(obj.recents)) return null;

	const saved: SavedPlace[] = [];
	for (const entry of obj.saved) {
		const place = decodeSavedPlace(entry);
		if (!place) return null;
		saved.push(place);
	}

	const recents: SavedPlace[] = [];
	for (const entry of obj.recents) {
		const place = decodeSavedPlace(entry);
		if (!place) return null;
		recents.push(place);
	}

	return {
		saved: saved.slice(0, MAX_SAVED_PLACES),
		recents: recents.slice(0, MAX_RECENT_PLACES),
	};
}

/**
 * Loads persisted saved and recent places.
 * - Absent or unavailable storage: `{ data: { saved: [], recents: [] }, corrupted: false }`
 * - Valid-empty `{ saved: [], recents: [] }`: `{ data: { saved: [], recents: [] }, corrupted: false }`
 * - Invalid/corrupted payload: `{ data: { saved: [], recents: [] }, corrupted: true }` (stored value left untouched)
 */
export function loadMapsPlacesResult(): MapsPlacesLoadResult {
	if (typeof window === 'undefined') {
		return { data: { saved: [], recents: [] }, corrupted: false };
	}
	let raw: string | null;
	try {
		raw = window.localStorage.getItem(MAPS_PLACES_KEY);
	} catch (error) {
		console.warn('[Maps] failed to access storage for places', error);
		return { data: { saved: [], recents: [] }, corrupted: false };
	}
	if (raw === null) {
		return { data: { saved: [], recents: [] }, corrupted: false };
	}
	try {
		const parsed: unknown = JSON.parse(raw);
		const decoded = decodeMapsPlaces(parsed);
		if (decoded === null) {
			console.warn('[Maps] stored places failed validation, using empty lists');
			return { data: { saved: [], recents: [] }, corrupted: true };
		}
		return { data: decoded, corrupted: false };
	} catch (error) {
		console.warn('[Maps] failed to parse stored places, using empty lists', error);
		return { data: { saved: [], recents: [] }, corrupted: true };
	}
}

/** Persists saved and recent places with caps enforced. Returns true on success. */
export function saveMapsPlaces(data: MapsPlacesData): boolean {
	if (typeof window === 'undefined') return false;
	const payload: MapsPlacesData = {
		saved: data.saved.slice(0, MAX_SAVED_PLACES),
		recents: data.recents.slice(0, MAX_RECENT_PLACES),
	};
	try {
		window.localStorage.setItem(MAPS_PLACES_KEY, JSON.stringify(payload));
		return true;
	} catch (error) {
		console.warn('[Maps] failed to save places', error);
		return false;
	}
}

export function isPlaceSaved(saved: SavedPlace[], placeId: string): boolean {
	return saved.some(p => p.id === placeId);
}

/** Toggles a place in saved favorites, newest first and capped. Pure and testable. */
export function toggleSavedPlace(saved: SavedPlace[], place: SavedPlace): SavedPlace[] {
	if (saved.some(p => p.id === place.id)) {
		return saved.filter(p => p.id !== place.id);
	}
	return [place, ...saved].slice(0, MAX_SAVED_PLACES);
}

/** Records a place in recents, deduped to front and capped. Pure and testable. */
export function recordRecentPlace(recents: SavedPlace[], place: SavedPlace): SavedPlace[] {
	return [place, ...recents.filter(p => p.id !== place.id)].slice(0, MAX_RECENT_PLACES);
}
