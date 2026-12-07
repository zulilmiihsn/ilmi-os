/**
 * Pure weather domain helpers, Open-Meteo API clients, deterministic offline fallback,
 * WMO weather-code mapping, and resilient localStorage persistence.
 *
 * Follows AGENTS.md §2 data-integrity rules:
 * - Distinguishes absent (seeds defaults), valid-empty ([]), corrupted (read-only write-lock),
 *   and unavailable storage.
 * - Zero React dependencies so all logic is directly unit-testable in Node.
 */

export const WEATHER_CITIES_KEY = 'ilmi:weather-cities:v1';
export const WEATHER_UNIT_KEY = 'ilmi:weather-unit:v1';
export const MAX_SAVED_CITIES = 12;

export type TempUnit = 'C' | 'F';

export function formatTemp(tempC: number, unit: TempUnit): number {
	if (unit === 'F') {
		return Math.round((tempC * 9) / 5 + 32);
	}
	return Math.round(tempC);
}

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

export interface SavedCity {
	id: string;
	name: string;
	lat: number;
	lng: number;
	country?: string;
	region?: string;
	timezone?: string;
}

export type WeatherCitiesLoadStatus = 'absent' | 'valid' | 'corrupted' | 'unavailable';

export interface LoadSavedCitiesResult {
	status: WeatherCitiesLoadStatus;
	cities: SavedCity[];
	corrupted: boolean;
}

export type WeatherConditionKind =
	| 'clear'
	| 'partly-cloudy'
	| 'cloudy'
	| 'fog'
	| 'rain'
	| 'snow'
	| 'storm';

export type WeatherIconKind =
	| 'sun'
	| 'moon'
	| 'cloud'
	| 'cloud-rain'
	| 'cloud-snow'
	| 'cloud-lightning';

export interface WmoWeatherInfo {
	code: number;
	label: string;
	condition: WeatherConditionKind;
	icon: WeatherIconKind;
}

export interface HourlyForecastItem {
	timeIso: string;
	hourLabel: string;
	tempC: number;
	weatherCode: number;
	isDay: boolean;
	precipProbability: number;
}

export interface DailyForecastItem {
	dateIso: string;
	dayLabel: string;
	weatherCode: number;
	minTempC: number;
	maxTempC: number;
	precipProbability: number;
}

export interface CityWeather {
	cityId: string;
	tempC: number;
	feelsLikeC: number;
	highC: number;
	lowC: number;
	humidity: number;
	windKmh: number;
	uvIndex: number;
	weatherCode: number;
	isDay: boolean;
	timezone: string;
	localTimeLabel: string;
	hourly: HourlyForecastItem[];
	daily: DailyForecastItem[];
	source: 'live' | 'offline';
	fetchedAt: number;
}

export interface GeocodingResult {
	id: string;
	name: string;
	country: string;
	region: string;
	lat: number;
	lng: number;
	timezone: string;
}

export const DEFAULT_CITIES: readonly SavedCity[] = [
	{
		id: 'jakarta',
		name: 'Jakarta',
		country: 'Indonesia',
		region: 'Jakarta',
		lat: -6.2088,
		lng: 106.8456,
		timezone: 'Asia/Jakarta',
	},
	{
		id: 'samarinda',
		name: 'Samarinda',
		country: 'Indonesia',
		region: 'East Kalimantan',
		lat: -0.5022,
		lng: 117.1536,
		timezone: 'Asia/Makassar',
	},
	{
		id: 'tokyo',
		name: 'Tokyo',
		country: 'Japan',
		region: 'Tokyo',
		lat: 35.6762,
		lng: 139.6503,
		timezone: 'Asia/Tokyo',
	},
	{
		id: 'cupertino',
		name: 'Cupertino',
		country: 'United States',
		region: 'California',
		lat: 37.323,
		lng: -122.0322,
		timezone: 'America/Los_Angeles',
	},
];

const OFFLINE_CITY_CATALOG: readonly GeocodingResult[] = [
	{
		id: 'jakarta',
		name: 'Jakarta',
		country: 'Indonesia',
		region: 'Jakarta',
		lat: -6.2088,
		lng: 106.8456,
		timezone: 'Asia/Jakarta',
	},
	{
		id: 'samarinda',
		name: 'Samarinda',
		country: 'Indonesia',
		region: 'East Kalimantan',
		lat: -0.5022,
		lng: 117.1536,
		timezone: 'Asia/Makassar',
	},
	{
		id: 'tokyo',
		name: 'Tokyo',
		country: 'Japan',
		region: 'Tokyo',
		lat: 35.6762,
		lng: 139.6503,
		timezone: 'Asia/Tokyo',
	},
	{
		id: 'cupertino',
		name: 'Cupertino',
		country: 'United States',
		region: 'California',
		lat: 37.323,
		lng: -122.0322,
		timezone: 'America/Los_Angeles',
	},
	{
		id: 'singapore',
		name: 'Singapore',
		country: 'Singapore',
		region: 'Central Singapore',
		lat: 1.3521,
		lng: 103.8198,
		timezone: 'Asia/Singapore',
	},
	{
		id: 'london',
		name: 'London',
		country: 'United Kingdom',
		region: 'England',
		lat: 51.5072,
		lng: -0.1276,
		timezone: 'Europe/London',
	},
	{
		id: 'new-york',
		name: 'New York',
		country: 'United States',
		region: 'New York',
		lat: 40.7128,
		lng: -74.006,
		timezone: 'America/New_York',
	},
	{
		id: 'paris',
		name: 'Paris',
		country: 'France',
		region: 'Ile-de-France',
		lat: 48.8566,
		lng: 2.3522,
		timezone: 'Europe/Paris',
	},
	{
		id: 'sydney',
		name: 'Sydney',
		country: 'Australia',
		region: 'New South Wales',
		lat: -33.8688,
		lng: 151.2093,
		timezone: 'Australia/Sydney',
	},
	{
		id: 'seoul',
		name: 'Seoul',
		country: 'South Korea',
		region: 'Seoul',
		lat: 37.5665,
		lng: 126.978,
		timezone: 'Asia/Seoul',
	},
	{
		id: 'bali-denpasar',
		name: 'Denpasar',
		country: 'Indonesia',
		region: 'Bali',
		lat: -8.6705,
		lng: 115.2126,
		timezone: 'Asia/Makassar',
	},
	{
		id: 'san-francisco',
		name: 'San Francisco',
		country: 'United States',
		region: 'California',
		lat: 37.7749,
		lng: -122.4194,
		timezone: 'America/Los_Angeles',
	},
];

export function cloneDefaultCities(): SavedCity[] {
	return DEFAULT_CITIES.map(city => ({ ...city }));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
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

export function isValidCoordinates(lat: number, lng: number): boolean {
	return (
		typeof lat === 'number' &&
		typeof lng === 'number' &&
		Number.isFinite(lat) &&
		Number.isFinite(lng) &&
		lat >= -90 &&
		lat <= 90 &&
		lng >= -180 &&
		lng <= 180
	);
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

/** Maps a WMO weather interpretation code (0-99) to Apple Weather label, condition, and icon. */
export function mapWmoCode(code: number, isDay = true): WmoWeatherInfo {
	const normalized = Number.isFinite(code) ? Math.round(code) : -1;
	const clearIcon: WeatherIconKind = isDay ? 'sun' : 'moon';

	switch (normalized) {
		case 0:
			return { code: 0, label: 'Clear', condition: 'clear', icon: clearIcon };
		case 1:
			return { code: 1, label: 'Mostly Clear', condition: 'clear', icon: clearIcon };
		case 2:
			return { code: 2, label: 'Partly Cloudy', condition: 'partly-cloudy', icon: 'cloud' };
		case 3:
			return { code: 3, label: 'Overcast', condition: 'cloudy', icon: 'cloud' };
		case 45:
		case 48:
			return { code: normalized, label: 'Foggy', condition: 'fog', icon: 'cloud' };
		case 51:
		case 53:
		case 55:
			return { code: normalized, label: 'Drizzle', condition: 'rain', icon: 'cloud-rain' };
		case 56:
		case 57:
			return {
				code: normalized,
				label: 'Freezing Drizzle',
				condition: 'rain',
				icon: 'cloud-rain',
			};
		case 61:
			return { code: 61, label: 'Light Rain', condition: 'rain', icon: 'cloud-rain' };
		case 63:
			return { code: 63, label: 'Rain', condition: 'rain', icon: 'cloud-rain' };
		case 65:
			return { code: 65, label: 'Heavy Rain', condition: 'rain', icon: 'cloud-rain' };
		case 66:
		case 67:
			return {
				code: normalized,
				label: 'Freezing Rain',
				condition: 'rain',
				icon: 'cloud-rain',
			};
		case 71:
			return { code: 71, label: 'Light Snow', condition: 'snow', icon: 'cloud-snow' };
		case 73:
			return { code: 73, label: 'Snow', condition: 'snow', icon: 'cloud-snow' };
		case 75:
			return { code: 75, label: 'Heavy Snow', condition: 'snow', icon: 'cloud-snow' };
		case 77:
			return { code: 77, label: 'Snow Grains', condition: 'snow', icon: 'cloud-snow' };
		case 80:
		case 81:
		case 82:
			return {
				code: normalized,
				label: 'Rain Showers',
				condition: 'rain',
				icon: 'cloud-rain',
			};
		case 85:
		case 86:
			return {
				code: normalized,
				label: 'Snow Showers',
				condition: 'snow',
				icon: 'cloud-snow',
			};
		case 95:
			return {
				code: 95,
				label: 'Thunderstorm',
				condition: 'storm',
				icon: 'cloud-lightning',
			};
		case 96:
		case 99:
			return {
				code: normalized,
				label: 'Severe Storm',
				condition: 'storm',
				icon: 'cloud-lightning',
			};
		default:
			return { code: 3, label: 'Cloudy', condition: 'cloudy', icon: 'cloud' };
	}
}

/**
 * Returns realistic Apple Weather sky gradients for each condition and time of day.
 * Deliberately avoids neon glow or pure #000000 black.
 */
export function getSkyGradient(condition: WeatherConditionKind, isDay: boolean): string {
	switch (condition) {
		case 'clear':
			return isDay
				? 'bg-gradient-to-b from-[#1e5fa8] via-[#347bc5] to-[#5da0dc]'
				: 'bg-gradient-to-b from-[#0d1930] via-[#152847] to-[#1e375d]';
		case 'partly-cloudy':
			return isDay
				? 'bg-gradient-to-b from-[#2b5e96] via-[#4679aa] to-[#6f9bc0]'
				: 'bg-gradient-to-b from-[#141f35] via-[#1e2d47] to-[#2b3e5b]';
		case 'cloudy':
		case 'fog':
			return isDay
				? 'bg-gradient-to-b from-[#4a5c70] via-[#5e7186] to-[#798b9e]'
				: 'bg-gradient-to-b from-[#1c2430] via-[#263140] to-[#344152]';
		case 'rain':
			return isDay
				? 'bg-gradient-to-b from-[#2f4158] via-[#3e526b] to-[#536880]'
				: 'bg-gradient-to-b from-[#17202d] via-[#202d3e] to-[#2c3c50]';
		case 'snow':
			return isDay
				? 'bg-gradient-to-b from-[#4e6985] via-[#68829d] to-[#87a0b8]'
				: 'bg-gradient-to-b from-[#1b2739] via-[#25354c] to-[#334761]';
		case 'storm':
			return 'bg-gradient-to-b from-[#1b2029] via-[#252c38] to-[#343d4c]';
	}
}

export function formatLocalTime(
	timezone: string | undefined,
	lng: number,
	date: Date = new Date()
): string {
	if (timezone) {
		try {
			return new Intl.DateTimeFormat('en-US', {
				timeZone: timezone,
				hour: '2-digit',
				minute: '2-digit',
				hour12: false,
			}).format(date);
		} catch {
			// Fall through to longitude-estimated UTC offset when timezone string is invalid.
		}
	}
	const offsetHours = Math.round(lng / 15);
	const shifted = new Date(date.getTime() + offsetHours * 3_600_000);
	const hh = String(shifted.getUTCHours()).padStart(2, '0');
	const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
	return `${hh}:${mm}`;
}

function getLocalHour(timezone: string | undefined, lng: number, date: Date): number {
	if (timezone) {
		try {
			const parts = new Intl.DateTimeFormat('en-US', {
				timeZone: timezone,
				hour: '2-digit',
				hour12: false,
			}).formatToParts(date);
			const hourPart = parts.find(part => part.type === 'hour');
			if (hourPart) {
				const parsed = Number.parseInt(hourPart.value, 10);
				if (Number.isFinite(parsed)) return parsed % 24;
			}
		} catch {
			// Fall back to longitude estimate.
		}
	}
	const offsetHours = Math.round(lng / 15);
	const shifted = new Date(date.getTime() + offsetHours * 3_600_000);
	return shifted.getUTCHours();
}

function formatDayLabel(dateIso: string, index: number): string {
	if (index === 0) return 'Today';
	const parts = dateIso.split('-');
	const year = Number(parts[0]);
	const month = Number(parts[1]);
	const day = Number(parts[2]);
	if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
		return `Day ${index + 1}`;
	}
	const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
	return new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(utcDate);
}

function formatHourLabel(hour24: number, isFirst: boolean): string {
	if (isFirst) return 'Now';
	return String(hour24 % 24).padStart(2, '0');
}

function hashSeed(input: string): number {
	let hash = 2166136261;
	for (let i = 0; i < input.length; i += 1) {
		hash ^= input.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}
	return hash >>> 0;
}

const TROPICAL_CODES: readonly number[] = [1, 2, 2, 80, 61, 95, 2];
const TEMPERATE_CODES: readonly number[] = [0, 1, 2, 3, 61, 2, 1];
const COLD_CODES: readonly number[] = [2, 3, 71, 3, 1, 73, 2];

/**
 * Generates deterministic, latitude-aware fallback weather when offline or when fetch fails.
 */
export function generateFallbackWeather(
	city: SavedCity,
	referenceDate: Date = new Date()
): CityWeather {
	const seedKey = `${city.id}:${city.lat.toFixed(3)}:${city.lng.toFixed(3)}`;
	const seed = hashSeed(seedKey);
	const absLat = Math.abs(city.lat);
	const localHour = getLocalHour(city.timezone, city.lng, referenceDate);
	const isDay = localHour >= 6 && localHour < 18;

	let baseDayTemp: number;
	let diurnalSpread: number;
	let baseHumidity: number;
	let codePool: readonly number[];

	if (absLat < 15) {
		baseDayTemp = 29 + (seed % 4);
		diurnalSpread = 6;
		baseHumidity = 72 + (seed % 15);
		codePool = TROPICAL_CODES;
	} else if (absLat < 45) {
		baseDayTemp = 17 + (seed % 8);
		diurnalSpread = 9;
		baseHumidity = 50 + (seed % 20);
		codePool = TEMPERATE_CODES;
	} else {
		baseDayTemp = 5 + (seed % 8);
		diurnalSpread = 7;
		baseHumidity = 60 + (seed % 20);
		codePool = COLD_CODES;
	}

	// Safe index: codePool is non-empty (length 7).
	const currentCode = codePool[seed % codePool.length] ?? 2;

	const hourly: HourlyForecastItem[] = [];
	const baseUtcMs = referenceDate.getTime();
	for (let offset = 0; offset < 12; offset += 1) {
		const hour = (localHour + offset) % 24;
		const hourIsDay = hour >= 6 && hour < 18;
		// Diurnal temperature wave peaking around 14:00, coolest near 04:00.
		const wave = Math.sin(((hour - 8) / 24) * Math.PI * 2);
		const temp = Math.round(baseDayTemp - diurnalSpread * 0.35 + wave * (diurnalSpread * 0.5));
		const code =
			offset === 0 ? currentCode : (codePool[(seed + offset) % codePool.length] ?? currentCode);
		const info = mapWmoCode(code, hourIsDay);
		const precip =
			info.condition === 'storm'
				? 75
				: info.condition === 'rain'
					? 55
					: info.condition === 'snow'
						? 50
						: info.condition === 'cloudy'
							? 20
							: 5;

		const itemDate = new Date(baseUtcMs + offset * 3_600_000);
		hourly.push({
			timeIso: itemDate.toISOString().slice(0, 13) + ':00',
			hourLabel: formatHourLabel(hour, offset === 0),
			tempC: temp,
			weatherCode: code,
			isDay: hourIsDay,
			precipProbability: precip,
		});
	}

	// Safe fallback: hourly always has 12 entries.
	const currentTemp = hourly[0]?.tempC ?? baseDayTemp;
	const daily: DailyForecastItem[] = [];
	const startDate = new Date(referenceDate.getTime());

	for (let dayIdx = 0; dayIdx < 7; dayIdx += 1) {
		const d = new Date(startDate.getTime() + dayIdx * 86_400_000);
		const dateIso = d.toISOString().slice(0, 10);
		const drift = ((seed >> (dayIdx % 8)) % 5) - 2;
		const rawMax = Math.round(baseDayTemp + 2 + drift);
		const rawMin = Math.round(baseDayTemp - diurnalSpread + drift);
		const maxTempC = dayIdx === 0 ? Math.max(rawMax, currentTemp + 1) : rawMax;
		const minTempC = dayIdx === 0 ? Math.min(rawMin, currentTemp - 2) : Math.min(rawMin, maxTempC - 3);
		const dayCode =
			dayIdx === 0 ? currentCode : (codePool[(seed + dayIdx * 3) % codePool.length] ?? 2);
		const info = mapWmoCode(dayCode, true);
		const precip =
			info.condition === 'storm'
				? 80
				: info.condition === 'rain'
					? 60
					: info.condition === 'snow'
						? 55
						: 15;

		daily.push({
			dateIso,
			dayLabel: formatDayLabel(dateIso, dayIdx),
			weatherCode: dayCode,
			minTempC,
			maxTempC,
			precipProbability: precip,
		});
	}

	const today = daily[0];
	const highC = today ? today.maxTempC : currentTemp + 3;
	const lowC = today ? today.minTempC : currentTemp - 4;
	const windKmh = 6 + ((seed >> 4) % 19);
	const feelsDelta = baseHumidity > 72 && currentTemp >= 25 ? 2 : windKmh > 18 ? -2 : 0;
	const uvIndex = isDay
		? Math.max(1, Math.min(11, Math.round((absLat < 20 ? 8 : 5) - (currentCode >= 61 ? 3 : 0))))
		: 0;

	return {
		cityId: city.id,
		tempC: currentTemp,
		feelsLikeC: currentTemp + feelsDelta,
		highC,
		lowC,
		humidity: baseHumidity,
		windKmh,
		uvIndex,
		weatherCode: currentCode,
		isDay,
		timezone: city.timezone ?? 'UTC',
		localTimeLabel: formatLocalTime(city.timezone, city.lng, referenceDate),
		hourly,
		daily,
		source: 'offline',
		fetchedAt: referenceDate.getTime(),
	};
}

function readNumber(value: unknown): number | null {
	return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function readNumberArray(value: unknown): number[] | null {
	if (!Array.isArray(value)) return null;
	const result: number[] = [];
	for (const item of value) {
		if (typeof item === 'number' && Number.isFinite(item)) {
			result.push(item);
		} else {
			result.push(0);
		}
	}
	return result;
}

function readStringArray(value: unknown): string[] | null {
	if (!Array.isArray(value)) return null;
	const result: string[] = [];
	for (const item of value) {
		if (typeof item !== 'string') return null;
		result.push(item);
	}
	return result;
}

function extractHourFromIso(iso: string): number {
	const tIdx = iso.indexOf('T');
	if (tIdx === -1) return 0;
	const parsed = Number.parseInt(iso.slice(tIdx + 1, tIdx + 3), 10);
	return Number.isFinite(parsed) ? parsed % 24 : 0;
}

/** Parses an Open-Meteo `/v1/forecast` JSON response into `CityWeather`, or returns null if malformed. */
export function parseOpenMeteoForecast(
	city: SavedCity,
	payload: unknown,
	now: Date = new Date()
): CityWeather | null {
	if (!isPlainObject(payload)) return null;
	const current = payload.current;
	const hourlyRaw = payload.hourly;
	const dailyRaw = payload.daily;
	if (!isPlainObject(current) || !isPlainObject(hourlyRaw) || !isPlainObject(dailyRaw)) {
		return null;
	}

	const tempC = readNumber(current.temperature_2m);
	const feelsLikeC = readNumber(current.apparent_temperature);
	const humidity = readNumber(current.relative_humidity_2m);
	const windKmh = readNumber(current.wind_speed_10m);
	const weatherCode = readNumber(current.weather_code);
	const isDayNum = readNumber(current.is_day);
	const currentTimeIso = typeof current.time === 'string' ? current.time : '';
	const timezone =
		typeof payload.timezone === 'string' && payload.timezone.trim().length > 0
			? payload.timezone.trim()
			: (city.timezone ?? 'UTC');

	if (
		tempC === null ||
		feelsLikeC === null ||
		humidity === null ||
		windKmh === null ||
		weatherCode === null
	) {
		return null;
	}

	const hourlyTimes = readStringArray(hourlyRaw.time);
	const hourlyTemps = readNumberArray(hourlyRaw.temperature_2m);
	const hourlyCodes = readNumberArray(hourlyRaw.weather_code);
	const hourlyIsDay = readNumberArray(hourlyRaw.is_day);
	const hourlyPrecip = readNumberArray(hourlyRaw.precipitation_probability);
	const hourlyUv = readNumberArray(hourlyRaw.uv_index);

	const dailyTimes = readStringArray(dailyRaw.time);
	const dailyCodes = readNumberArray(dailyRaw.weather_code);
	const dailyMaxs = readNumberArray(dailyRaw.temperature_2m_max);
	const dailyMins = readNumberArray(dailyRaw.temperature_2m_min);
	const dailyUvMax = readNumberArray(dailyRaw.uv_index_max);
	const dailyPrecipMax = readNumberArray(dailyRaw.precipitation_probability_max);

	if (
		!hourlyTimes ||
		!hourlyTemps ||
		!hourlyCodes ||
		!dailyTimes ||
		!dailyCodes ||
		!dailyMaxs ||
		!dailyMins ||
		dailyTimes.length === 0
	) {
		return null;
	}

	// Find starting index in hourly array matching current local hour.
	const currentHourPrefix = currentTimeIso.slice(0, 13);
	let startIndex = currentHourPrefix
		? hourlyTimes.findIndex(t => t.slice(0, 13) === currentHourPrefix)
		: 0;
	if (startIndex < 0) startIndex = 0;

	const hourly: HourlyForecastItem[] = [];
	const maxHourly = Math.min(hourlyTimes.length, startIndex + 12);
	for (let i = startIndex; i < maxHourly; i += 1) {
		const timeIso = hourlyTimes[i];
		const hTemp = hourlyTemps[i];
		const hCode = hourlyCodes[i];
		if (timeIso === undefined || hTemp === undefined || hCode === undefined) continue;
		const hourNum = extractHourFromIso(timeIso);
		const dayFlag = hourlyIsDay?.[i];
		const itemIsDay = dayFlag !== undefined ? dayFlag === 1 : hourNum >= 6 && hourNum < 18;
		const precip = hourlyPrecip?.[i] ?? 0;

		hourly.push({
			timeIso,
			hourLabel: formatHourLabel(hourNum, hourly.length === 0),
			tempC: Math.round(hTemp),
			weatherCode: Math.round(hCode),
			isDay: itemIsDay,
			precipProbability: Math.max(0, Math.min(100, Math.round(precip))),
		});
	}

	const daily: DailyForecastItem[] = [];
	const maxDays = Math.min(7, dailyTimes.length);
	for (let i = 0; i < maxDays; i += 1) {
		const dateIso = dailyTimes[i];
		const dCode = dailyCodes[i];
		const dMin = dailyMins[i];
		const dMax = dailyMaxs[i];
		if (
			dateIso === undefined ||
			dCode === undefined ||
			dMin === undefined ||
			dMax === undefined
		) {
			continue;
		}
		daily.push({
			dateIso,
			dayLabel: formatDayLabel(dateIso, i),
			weatherCode: Math.round(dCode),
			minTempC: Math.round(dMin),
			maxTempC: Math.round(dMax),
			precipProbability: Math.max(0, Math.min(100, Math.round(dailyPrecipMax?.[i] ?? 0))),
		});
	}

	if (daily.length === 0) return null;

	const isDay = isDayNum !== null ? isDayNum === 1 : getLocalHour(timezone, city.lng, now) >= 6;
	const today = daily[0];
	const roundedTemp = Math.round(tempC);
	const highC = today ? today.maxTempC : roundedTemp;
	const lowC = today ? today.minTempC : roundedTemp;
	const currentUvFromHourly = hourlyUv?.[startIndex];
	const fallbackDailyUv = isDay ? (dailyUvMax?.[0] ?? 0) : 0;
	const uvIndex = Math.max(
		0,
		Math.round(currentUvFromHourly !== undefined ? currentUvFromHourly : fallbackDailyUv)
	);

	return {
		cityId: city.id,
		tempC: roundedTemp,
		feelsLikeC: Math.round(feelsLikeC),
		highC,
		lowC,
		humidity: Math.max(0, Math.min(100, Math.round(humidity))),
		windKmh: Math.max(0, Math.round(windKmh)),
		uvIndex,
		weatherCode: Math.round(weatherCode),
		isDay,
		timezone,
		localTimeLabel: formatLocalTime(timezone, city.lng, now),
		hourly,
		daily,
		source: 'live',
		fetchedAt: now.getTime(),
	};
}

function isAbortError(error: unknown): boolean {
	return (
		(error instanceof DOMException && error.name === 'AbortError') ||
		(error instanceof Error && error.name === 'AbortError')
	);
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

export function parseGeocodingResponse(payload: unknown): GeocodingResult[] {
	if (!isPlainObject(payload) || !Array.isArray(payload.results)) return [];
	const results: GeocodingResult[] = [];
	const seen = new Set<string>();

	for (const entry of payload.results) {
		if (!isPlainObject(entry)) continue;
		const name = typeof entry.name === 'string' ? entry.name.trim() : '';
		const lat = readNumber(entry.latitude);
		const lng = readNumber(entry.longitude);
		if (!name || lat === null || lng === null || !isValidCoordinates(lat, lng)) continue;

		const rawId = readNumber(entry.id);
		const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
		const id =
			rawId !== null
				? `om-${Math.round(rawId)}`
				: `${slug || 'city'}-${lat.toFixed(2)}-${lng.toFixed(2)}`;
		if (seen.has(id)) continue;
		seen.add(id);

		results.push({
			id,
			name,
			country: typeof entry.country === 'string' ? entry.country.trim() : '',
			region: typeof entry.admin1 === 'string' ? entry.admin1.trim() : '',
			lat,
			lng,
			timezone: typeof entry.timezone === 'string' ? entry.timezone.trim() : '',
		});
		if (results.length >= 6) break;
	}

	return results;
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

export function searchOfflineCatalog(query: string): GeocodingResult[] {
	const lower = query.trim().toLowerCase();
	if (!lower) return [];
	return OFFLINE_CITY_CATALOG.filter(
		item =>
			item.name.toLowerCase().includes(lower) ||
			item.country.toLowerCase().includes(lower) ||
			item.region.toLowerCase().includes(lower)
	).slice(0, 6);
}

/** Computes CSS percentage offset & width for a daily temperature bar relative to week range. */
export function computeTempBarGeometry(
	dayMin: number,
	dayMax: number,
	weekMin: number,
	weekMax: number
): { leftPercent: number; widthPercent: number } {
	const span = Math.max(1, weekMax - weekMin);
	const clampedMin = Math.max(weekMin, Math.min(weekMax, dayMin));
	const clampedMax = Math.max(clampedMin, Math.min(weekMax, dayMax));
	const leftPercent = ((clampedMin - weekMin) / span) * 100;
	const widthPercent = Math.max(8, ((clampedMax - clampedMin) / span) * 100);
	const safeLeft = Math.min(leftPercent, 100 - widthPercent);
	return {
		leftPercent: Number(safeLeft.toFixed(1)),
		widthPercent: Number(Math.min(100, widthPercent).toFixed(1)),
	};
}

export function getUvLevel(uv: number): { label: string; advice: string } {
	if (uv <= 2) return { label: 'Low', advice: 'Low for the rest of the day.' };
	if (uv <= 5) return { label: 'Moderate', advice: 'Use sun protection midday.' };
	if (uv <= 7) return { label: 'High', advice: 'Protection needed outdoors.' };
	if (uv <= 10) return { label: 'Very High', advice: 'Seek shade during peak sun.' };
	return { label: 'Extreme', advice: 'Avoid direct midday sun.' };
}

export function getWindLabel(kmh: number): string {
	if (kmh < 5) return 'Calm air';
	if (kmh < 15) return 'Light breeze';
	if (kmh < 28) return 'Moderate breeze';
	if (kmh < 42) return 'Fresh wind';
	return 'Strong wind';
}

export function getFeelsLikeNote(tempC: number, feelsLikeC: number): string {
	const diff = feelsLikeC - tempC;
	if (diff >= 2) return 'Humidity is making it feel warmer.';
	if (diff <= -2) return 'Wind is making it feel cooler.';
	return 'Similar to the actual temperature.';
}

export function getHumidityNote(humidity: number): string {
	if (humidity >= 80) return 'Humid and muggy air right now.';
	if (humidity >= 55) return 'Comfortable moisture level.';
	if (humidity >= 35) return 'Mild and balanced air.';
	return 'Dry air conditions outside.';
}
