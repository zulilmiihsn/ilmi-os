/**
 * Pure weather domain helpers, Open-Meteo API clients, deterministic offline fallback,
 * WMO weather-code mapping, and resilient localStorage persistence.
 *
 * Follows AGENTS.md §2 data-integrity rules:
 * - Distinguishes absent (seeds defaults), valid-empty ([]), corrupted (read-only write-lock),
 *   and unavailable storage.
 * - Zero React dependencies so all logic is directly unit-testable in Node.
 */

import {
	DEFAULT_CITIES,
	cloneDefaultCities,
	computeTempBarGeometry,
	formatTemp,
	getFeelsLikeNote,
	getHumidityNote,
	getSkyGradient,
	getUvLevel,
	getWindLabel,
	isPlainObject,
	isValidCoordinates,
	mapWmoCode,
	searchOfflineCatalog,
	type CityWeather,
	type DailyForecastItem,
	type GeocodingResult,
	type HourlyForecastItem,
	type LoadSavedCitiesResult,
	type SavedCity,
	type TempUnit,
	type WeatherCitiesLoadStatus,
	type WeatherConditionKind,
	type WeatherIconKind,
	type WmoWeatherInfo,
} from './weatherCatalog';
import {
	formatLocalTime,
	generateFallbackWeather,
	isAbortError,
	parseGeocodingResponse,
	parseOpenMeteoForecast,
} from './weatherForecast';

export {
	DEFAULT_CITIES,
	cloneDefaultCities,
	computeTempBarGeometry,
	formatLocalTime,
	formatTemp,
	generateFallbackWeather,
	getFeelsLikeNote,
	getHumidityNote,
	getSkyGradient,
	getUvLevel,
	getWindLabel,
	isAbortError,
	isValidCoordinates,
	mapWmoCode,
	parseGeocodingResponse,
	parseOpenMeteoForecast,
	searchOfflineCatalog,
	type CityWeather,
	type DailyForecastItem,
	type GeocodingResult,
	type HourlyForecastItem,
	type LoadSavedCitiesResult,
	type SavedCity,
	type TempUnit,
	type WeatherCitiesLoadStatus,
	type WeatherConditionKind,
	type WeatherIconKind,
	type WmoWeatherInfo,
};

export const WEATHER_CITIES_KEY = 'ilmi:weather-cities:v1';
export const WEATHER_UNIT_KEY = 'ilmi:weather-unit:v1';
export const MAX_SAVED_CITIES = 12;

export function loadTempUnit(): TempUnit {
	if (typeof window === 'undefined') return 'C';
	try {
		return window.localStorage.getItem(WEATHER_UNIT_KEY) === 'F' ? 'F' : 'C';
	} catch {
		return 'C';
	}
}

export function saveTempUnit(unit: TempUnit): boolean {
	if (typeof window === 'undefined') return false;
	try {
		window.localStorage.setItem(WEATHER_UNIT_KEY, unit);
		return true;
	} catch {
		return false;
	}
}

/** Reverse-geocode GPS coordinates to a readable city label via keyless BigDataCloud API. */
export async function resolveLocationName(
	lat: number,
	lng: number,
	signal?: AbortSignal
): Promise<{ name: string; region: string; country: string }> {
	const fallback = { name: 'My Location', region: '', country: '' };
	if (!isValidCoordinates(lat, lng)) return fallback;
	const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&localityLanguage=en`;
	try {
		const res = await fetch(url, { signal });
		if (!res.ok) return fallback;
		const data: unknown = await res.json();
		if (!isPlainObject(data)) return fallback;
		const city = typeof data.city === 'string' ? data.city.trim() : '';
		const locality = typeof data.locality === 'string' ? data.locality.trim() : '';
		const region =
			typeof data.principalSubdivision === 'string' ? data.principalSubdivision.trim() : '';
		const country = typeof data.countryName === 'string' ? data.countryName.trim() : '';
		return {
			name: city || locality || region || 'My Location',
			region,
			country,
		};
	} catch (error) {
		if (isAbortError(error)) throw error;
		return fallback;
	}
}

function getStorage(): Storage | null {
	if (typeof window === 'undefined') return null;
	try {
		const storage = window.localStorage;
		if (!storage) return null;
		return storage;
	} catch {
		return null;
	}
}

/** Validates a single persisted city record with strict coordinate bounds. */
export function decodeSavedCity(record: unknown): SavedCity | null {
	if (!isPlainObject(record)) return null;
	if (typeof record.id !== 'string' || record.id.trim().length === 0) return null;
	if (typeof record.name !== 'string' || record.name.trim().length === 0) return null;
	if (typeof record.lat !== 'number' || typeof record.lng !== 'number') return null;
	if (!isValidCoordinates(record.lat, record.lng)) return null;

	if (typeof record.country !== 'undefined' && typeof record.country !== 'string') return null;
	if (typeof record.region !== 'undefined' && typeof record.region !== 'string') return null;
	if (typeof record.timezone !== 'undefined' && typeof record.timezone !== 'string') return null;

	const city: SavedCity = {
		id: record.id.trim(),
		name: record.name.trim(),
		lat: record.lat,
		lng: record.lng,
	};
	if (typeof record.country === 'string' && record.country.trim().length > 0) {
		city.country = record.country.trim();
	}
	if (typeof record.region === 'string' && record.region.trim().length > 0) {
		city.region = record.region.trim();
	}
	if (typeof record.timezone === 'string' && record.timezone.trim().length > 0) {
		city.timezone = record.timezone.trim();
	}
	return city;
}

/**
 * Validates a persisted city list payload.
 * Empty array `[]` is valid (never reseeded); any malformed item rejects the payload.
 */
export function decodeSavedCities(payload: unknown): SavedCity[] | null {
	if (!Array.isArray(payload)) return null;
	const seen = new Set<string>();
	const cities: SavedCity[] = [];
	for (const entry of payload) {
		const decoded = decodeSavedCity(entry);
		if (!decoded) return null;
		if (seen.has(decoded.id)) continue;
		seen.add(decoded.id);
		cities.push(decoded);
		if (cities.length >= MAX_SAVED_CITIES) break;
	}
	return cities;
}

/**
 * Loads persisted weather cities from localStorage.
 * - Absent: seeds DEFAULT_CITIES (`status: 'absent'`, `corrupted: false`)
 * - Valid (including `[]`): returns stored cities (`status: 'valid'`, `corrupted: false`)
 * - Corrupted JSON or invalid schema: returns DEFAULT_CITIES (`status: 'corrupted'`, `corrupted: true`)
 *   and leaves the stored payload untouched.
 * - Unavailable storage: returns DEFAULT_CITIES (`status: 'unavailable'`, `corrupted: false`)
 */
export function loadSavedCitiesResult(): LoadSavedCitiesResult {
	const storage = getStorage();
	if (!storage) {
		return { status: 'unavailable', cities: cloneDefaultCities(), corrupted: false };
	}

	let raw: string | null;
	try {
		raw = storage.getItem(WEATHER_CITIES_KEY);
	} catch (error) {
		console.warn('[Weather] storage unavailable while reading cities', error);
		return { status: 'unavailable', cities: cloneDefaultCities(), corrupted: false };
	}

	if (raw === null) {
		return { status: 'absent', cities: cloneDefaultCities(), corrupted: false };
	}

	try {
		const parsed: unknown = JSON.parse(raw);
		const decoded = decodeSavedCities(parsed);
		if (decoded === null) {
			console.warn('[Weather] stored cities failed validation, entering read-only fallback');
			return { status: 'corrupted', cities: cloneDefaultCities(), corrupted: true };
		}
		return { status: 'valid', cities: decoded, corrupted: false };
	} catch (error) {
		console.warn('[Weather] corrupted cities payload, entering read-only fallback', error);
		return { status: 'corrupted', cities: cloneDefaultCities(), corrupted: true };
	}
}

/**
 * Persists saved cities to localStorage.
 * Enforces corrupted-storage write lock: refuses to overwrite invalid stored data.
 * Returns `true` only when the payload was actually persisted.
 */
export function saveSavedCities(cities: readonly SavedCity[]): boolean {
	const inspected = loadSavedCitiesResult();
	if (inspected.status === 'corrupted') {
		console.warn('[Weather] refusing to overwrite corrupted stored cities');
		return false;
	}
	if (inspected.status === 'unavailable') {
		return false;
	}

	const sanitized = decodeSavedCities(cities);
	if (sanitized === null) {
		console.warn('[Weather] refusing to persist invalid cities list');
		return false;
	}

	const storage = getStorage();
	if (!storage) return false;

	try {
		storage.setItem(WEATHER_CITIES_KEY, JSON.stringify(sanitized));
		return true;
	} catch (error) {
		console.warn('[Weather] failed to persist cities', error);
		return false;
	}
}

/**
 * Fetches live current, hourly (12h), and daily (7d) weather from Open-Meteo (zero API key).
 * Gracefully falls back to deterministic offline weather on network/parse failures.
 * Re-throws AbortError so cancelled requests do not overwrite state.
 */
export async function fetchCityWeather(
	city: SavedCity,
	signal?: AbortSignal
): Promise<CityWeather> {
	const params = new URLSearchParams({
		latitude: city.lat.toFixed(4),
		longitude: city.lng.toFixed(4),
		current:
			'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m',
		hourly: 'temperature_2m,weather_code,is_day,precipitation_probability,uv_index',
		daily:
			'weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max',
		timezone: 'auto',
		forecast_days: '7',
	});

	const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;

	try {
		const response = await fetch(url, { signal });
		if (!response.ok) {
			return generateFallbackWeather(city);
		}
		const payload: unknown = await response.json();
		const parsed = parseOpenMeteoForecast(city, payload);
		return parsed ?? generateFallbackWeather(city);
	} catch (error) {
		if (isAbortError(error)) {
			throw error;
		}
		return generateFallbackWeather(city);
	}
}

/**
 * Searches cities via keyless Open-Meteo Geocoding API.
 * Falls back to matching built-in offline catalog when offline.
 */
export async function searchCities(
	query: string,
	signal?: AbortSignal
): Promise<{ results: GeocodingResult[]; offline: boolean }> {
	const trimmed = query.trim();
	if (trimmed.length < 2) {
		return { results: [], offline: false };
	}

	const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=en&format=json`;
	try {
		const response = await fetch(url, { signal });
		if (!response.ok) {
			return { results: searchOfflineCatalog(trimmed), offline: true };
		}
		const payload: unknown = await response.json();
		return { results: parseGeocodingResponse(payload), offline: false };
	} catch (error) {
		if (isAbortError(error)) {
			throw error;
		}
		return { results: searchOfflineCatalog(trimmed), offline: true };
	}
}
