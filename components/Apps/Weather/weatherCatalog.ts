/**
 * Static weather domain types, default/offline city catalogs, WMO code mapping,
 * Apple Weather sky gradients, and metric display label helpers.
 */

export type TempUnit = 'C' | 'F';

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

export const DEFAULT_CITY_ENTRIES: readonly GeocodingResult[] = [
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

export const DEFAULT_CITIES: readonly SavedCity[] = DEFAULT_CITY_ENTRIES;

export const OFFLINE_CITY_CATALOG: readonly GeocodingResult[] = [
	...DEFAULT_CITY_ENTRIES,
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

export function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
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

export function formatTemp(tempC: number, unit: TempUnit): number {
	if (unit === 'F') {
		return Math.round((tempC * 9) / 5 + 32);
	}
	return Math.round(tempC);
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
