import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	DEFAULT_CITIES,
	MAX_SAVED_CITIES,
	WEATHER_CITIES_KEY,
	computeTempBarGeometry,
	decodeSavedCities,
	decodeSavedCity,
	fetchCityWeather,
	formatTemp,
	generateFallbackWeather,
	getSkyGradient,
	loadSavedCitiesResult,
	loadTempUnit,
	mapWmoCode,
	parseGeocodingResponse,
	parseOpenMeteoForecast,
	resolveLocationName,
	saveSavedCities,
	saveTempUnit,
	searchOfflineCatalog,
	type SavedCity,
} from './weatherData';

function installMemoryStorage() {
	const store = new Map<string, string>();
	const storage = {
		getItem: (key: string) => (store.has(key) ? (store.get(key) ?? null) : null),
		setItem: (key: string, value: string) => {
			store.set(key, String(value));
		},
		removeItem: (key: string) => {
			store.delete(key);
		},
		clear: () => {
			store.clear();
		},
		key: (index: number) => Array.from(store.keys())[index] ?? null,
		get length() {
			return store.size;
		},
	} as unknown as Storage;

	vi.stubGlobal('localStorage', storage);
	vi.stubGlobal('window', { localStorage: storage });
	return store;
}

describe('weatherData — WMO code mapping & sky themes', () => {
	it('maps clear sky codes with day/night icon awareness', () => {
		expect(mapWmoCode(0, true)).toEqual({
			code: 0,
			label: 'Clear',
			condition: 'clear',
			icon: 'sun',
		});
		expect(mapWmoCode(0, false)).toEqual({
			code: 0,
			label: 'Clear',
			condition: 'clear',
			icon: 'moon',
		});
		expect(mapWmoCode(1, false).icon).toBe('moon');
	});

	it('maps cloudy, fog, rain, snow, and storm WMO codes accurately', () => {
		expect(mapWmoCode(2).condition).toBe('partly-cloudy');
		expect(mapWmoCode(3).condition).toBe('cloudy');
		expect(mapWmoCode(45)).toMatchObject({ label: 'Foggy', condition: 'fog', icon: 'cloud' });
		expect(mapWmoCode(53)).toMatchObject({ label: 'Drizzle', condition: 'rain', icon: 'cloud-rain' });
		expect(mapWmoCode(65)).toMatchObject({
			label: 'Heavy Rain',
			condition: 'rain',
			icon: 'cloud-rain',
		});
		expect(mapWmoCode(73)).toMatchObject({ label: 'Snow', condition: 'snow', icon: 'cloud-snow' });
		expect(mapWmoCode(80)).toMatchObject({
			label: 'Rain Showers',
			condition: 'rain',
			icon: 'cloud-rain',
		});
		expect(mapWmoCode(95)).toMatchObject({
			label: 'Thunderstorm',
			condition: 'storm',
			icon: 'cloud-lightning',
		});
		expect(mapWmoCode(99)).toMatchObject({
			label: 'Severe Storm',
			condition: 'storm',
			icon: 'cloud-lightning',
		});
	});

	it('falls back safely on unknown or non-finite WMO codes', () => {
		expect(mapWmoCode(999)).toMatchObject({ label: 'Cloudy', condition: 'cloudy', icon: 'cloud' });
		expect(mapWmoCode(Number.NaN)).toMatchObject({
			label: 'Cloudy',
			condition: 'cloudy',
			icon: 'cloud',
		});
	});

	it('returns distinct day and night gradients for sky conditions', () => {
		const clearDay = getSkyGradient('clear', true);
		const clearNight = getSkyGradient('clear', false);
		const rainDay = getSkyGradient('rain', true);
		const storm = getSkyGradient('storm', true);
		expect(clearDay).not.toBe(clearNight);
		expect(clearDay).not.toBe(rainDay);
		expect(storm).toContain('bg-gradient-to-b');
	});
});

describe('weatherData — saved cities persistence & data integrity', () => {
	let store: Map<string, string>;

	beforeEach(() => {
		store = installMemoryStorage();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('seeds default cities when storage key is absent', () => {
		const result = loadSavedCitiesResult();
		expect(result.status).toBe('absent');
		expect(result.corrupted).toBe(false);
		expect(result.cities.map(c => c.id)).toEqual(['jakarta', 'samarinda', 'tokyo', 'cupertino']);
		expect(result.cities).toEqual(DEFAULT_CITIES);
	});

	it('respects valid-empty [] without reseeding defaults', () => {
		store.set(WEATHER_CITIES_KEY, '[]');
		const result = loadSavedCitiesResult();
		expect(result.status).toBe('valid');
		expect(result.corrupted).toBe(false);
		expect(result.cities).toEqual([]);
	});

	it('round-trips valid cities and enforces MAX_SAVED_CITIES cap', () => {
		const customCities: SavedCity[] = Array.from({ length: MAX_SAVED_CITIES + 4 }, (_, idx) => ({
			id: `city-${idx}`,
			name: `City ${idx}`,
			lat: -10 + idx,
			lng: 100 + idx,
		}));

		expect(saveSavedCities(customCities)).toBe(true);
		const loaded = loadSavedCitiesResult();
		expect(loaded.status).toBe('valid');
		expect(loaded.corrupted).toBe(false);
		expect(loaded.cities).toHaveLength(MAX_SAVED_CITIES);
		expect(loaded.cities[0]?.id).toBe('city-0');
	});

	it('rejects malformed city records and out-of-range coordinates', () => {
		expect(decodeSavedCity(null)).toBeNull();
		expect(decodeSavedCity({ id: '', name: 'Test', lat: 0, lng: 0 })).toBeNull();
		expect(decodeSavedCity({ id: 'x', name: ' ', lat: 0, lng: 0 })).toBeNull();
		expect(decodeSavedCity({ id: 'x', name: 'North', lat: 91, lng: 0 })).toBeNull();
		expect(decodeSavedCity({ id: 'x', name: 'South', lat: -91, lng: 0 })).toBeNull();
		expect(decodeSavedCity({ id: 'x', name: 'East', lat: 0, lng: 181 })).toBeNull();
		expect(decodeSavedCity({ id: 'x', name: 'West', lat: 0, lng: -181 })).toBeNull();
		expect(decodeSavedCity({ id: 'x', name: 'NaN', lat: Number.NaN, lng: 0 })).toBeNull();
		expect(decodeSavedCity({ id: 'x', name: 'Inf', lat: 0, lng: Number.POSITIVE_INFINITY })).toBeNull();
		expect(decodeSavedCities('not-an-array')).toBeNull();
	});

	it('activates corrupted-storage write lock and preserves invalid payload untouched', () => {
		const corruptRaw = '{"broken": true}';
		store.set(WEATHER_CITIES_KEY, corruptRaw);
		const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

		const loaded = loadSavedCitiesResult();
		expect(loaded.status).toBe('corrupted');
		expect(loaded.corrupted).toBe(true);
		expect(loaded.cities.map(c => c.id)).toEqual(['jakarta', 'samarinda', 'tokyo', 'cupertino']);

		const saved = saveSavedCities([
			{ id: 'tokyo', name: 'Tokyo', lat: 35.6762, lng: 139.6503 },
		]);
		expect(saved).toBe(false);
		expect(store.get(WEATHER_CITIES_KEY)).toBe(corruptRaw);
		expect(warnSpy).toHaveBeenCalled();
	});

	it('locks writes on unparseable JSON payloads as well', () => {
		const raw = '[{not valid json';
		store.set(WEATHER_CITIES_KEY, raw);
		vi.spyOn(console, 'warn').mockImplementation(() => {});

		expect(loadSavedCitiesResult().status).toBe('corrupted');
		expect(saveSavedCities([])).toBe(false);
		expect(store.get(WEATHER_CITIES_KEY)).toBe(raw);
	});

	it('handles unavailable storage and setItem failures without throwing', () => {
		vi.stubGlobal('window', undefined);
		const outside = loadSavedCitiesResult();
		expect(outside.status).toBe('unavailable');
		expect(outside.corrupted).toBe(false);
		expect(saveSavedCities([])).toBe(false);

		const lockedWindow = {};
		Object.defineProperty(lockedWindow, 'localStorage', {
			get() {
				throw new DOMException('Denied', 'SecurityError');
			},
		});
		vi.stubGlobal('window', lockedWindow);
		expect(loadSavedCitiesResult().status).toBe('unavailable');
		expect(saveSavedCities([])).toBe(false);

		installMemoryStorage();
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation(() => {
			throw new DOMException('Quota exceeded', 'QuotaExceededError');
		});
		expect(saveSavedCities([{ id: 'a', name: 'Alpha', lat: 10, lng: 20 }])).toBe(false);
	});
});

describe('weatherData — deterministic offline fallback & Open-Meteo parsing', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('generates identical deterministic fallback weather for same city and timestamp', () => {
		const city = DEFAULT_CITIES[0];
		expect(city).toBeDefined();
		if (!city) return;

		const refDate = new Date('2026-11-27T07:00:00Z'); // 14:00 WIB (daytime in Jakarta)
		const first = generateFallbackWeather(city, refDate);
		const second = generateFallbackWeather(city, refDate);

		expect(first).toEqual(second);
		expect(first.source).toBe('offline');
		expect(first.isDay).toBe(true);
		expect(first.hourly).toHaveLength(12);
		expect(first.hourly[0]?.hourLabel).toBe('Now');
		expect(first.daily).toHaveLength(7);
		expect(first.daily[0]?.dayLabel).toBe('Today');
		expect(first.lowC).toBeLessThanOrEqual(first.tempC);
		expect(first.highC).toBeGreaterThanOrEqual(first.tempC);
		expect(first.uvIndex).toBeGreaterThan(0);
	});

	it('sets nighttime flag and zero UV index for local nighttime hours', () => {
		const jakarta = DEFAULT_CITIES[0];
		expect(jakarta).toBeDefined();
		if (!jakarta) return;

		const nightUtc = new Date('2026-11-27T16:00:00Z'); // 23:00 WIB
		const weather = generateFallbackWeather(jakarta, nightUtc);
		expect(weather.isDay).toBe(false);
		expect(weather.uvIndex).toBe(0);
		expect(weather.localTimeLabel).toBe('23:00');
	});

	it('parses a valid Open-Meteo forecast payload into live CityWeather', () => {
		const city = DEFAULT_CITIES[2]; // Tokyo
		expect(city).toBeDefined();
		if (!city) return;

		const hourlyTimes = Array.from({ length: 24 }, (_, h) =>
			`2026-11-27T${String(h).padStart(2, '0')}:00`
		);
		const payload = {
			timezone: 'Asia/Tokyo',
			current: {
				time: '2026-11-27T10:15',
				temperature_2m: 16.4,
				apparent_temperature: 15.1,
				relative_humidity_2m: 58,
				wind_speed_10m: 12.6,
				weather_code: 1,
				is_day: 1,
			},
			hourly: {
				time: hourlyTimes,
				temperature_2m: hourlyTimes.map((_, h) => 12 + (h % 8)),
				weather_code: hourlyTimes.map(() => 1),
				is_day: hourlyTimes.map((_, h) => (h >= 6 && h < 18 ? 1 : 0)),
				precipitation_probability: hourlyTimes.map(() => 10),
				uv_index: hourlyTimes.map(() => 4.2),
			},
			daily: {
				time: [
					'2026-11-27',
					'2026-11-28',
					'2026-11-29',
					'2026-11-30',
					'2026-12-01',
					'2026-12-02',
					'2026-12-03',
				],
				weather_code: [1, 2, 61, 3, 0, 1, 2],
				temperature_2m_max: [19.2, 18.4, 15.0, 16.5, 17.8, 18.0, 17.2],
				temperature_2m_min: [10.4, 9.8, 8.2, 9.1, 10.0, 10.5, 9.9],
				uv_index_max: [4.8, 4.2, 2.1, 3.5, 5.0, 4.9, 4.5],
				precipitation_probability_max: [10, 20, 80, 30, 5, 10, 15],
			},
		};

		const parsed = parseOpenMeteoForecast(city, payload, new Date('2026-11-27T01:15:00Z'));
		expect(parsed).not.toBeNull();
		expect(parsed?.source).toBe('live');
		expect(parsed?.tempC).toBe(16);
		expect(parsed?.feelsLikeC).toBe(15);
		expect(parsed?.highC).toBe(19);
		expect(parsed?.lowC).toBe(10);
		expect(parsed?.uvIndex).toBe(4);
		expect(parsed?.hourly).toHaveLength(12);
		expect(parsed?.hourly[0]?.hourLabel).toBe('Now');
		expect(parsed?.daily).toHaveLength(7);
		expect(parsed?.daily[0]?.dayLabel).toBe('Today');
	});

	it('falls back to offline weather when fetch fails and rethrows AbortError', async () => {
		const city = DEFAULT_CITIES[3]; // Cupertino
		expect(city).toBeDefined();
		if (!city) return;

		vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
		const offlineWeather = await fetchCityWeather(city);
		expect(offlineWeather.source).toBe('offline');
		expect(offlineWeather.cityId).toBe('cupertino');

		const abortErr = new DOMException('Aborted', 'AbortError');
		vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abortErr));
		await expect(fetchCityWeather(city)).rejects.toThrow('Aborted');
	});

	it('parses geocoding results and computes temperature bar geometry safely', () => {
		const results = parseGeocodingResponse({
			results: [
				{
					id: 1642911,
					name: 'Jakarta',
					country: 'Indonesia',
					admin1: 'Jakarta',
					latitude: -6.2146,
					longitude: 106.8451,
					timezone: 'Asia/Jakarta',
				},
				{
					name: 'Invalid',
					latitude: 200,
					longitude: 10,
				},
			],
		});
		expect(results).toHaveLength(1);
		expect(results[0]).toMatchObject({ id: 'om-1642911', name: 'Jakarta', country: 'Indonesia' });

		expect(searchOfflineCatalog('tokyo')[0]?.name).toBe('Tokyo');

		const bar = computeTempBarGeometry(20, 30, 10, 30);
		expect(bar.leftPercent).toBe(50);
		expect(bar.widthPercent).toBe(50);
	});

	it('converts Celsius/Fahrenheit and reverse-geocodes coordinates with graceful fallback', async () => {
		expect(formatTemp(0, 'C')).toBe(0);
		expect(formatTemp(0, 'F')).toBe(32);
		expect(formatTemp(25, 'F')).toBe(77);

		installMemoryStorage();
		expect(loadTempUnit()).toBe('C');
		expect(saveTempUnit('F')).toBe(true);
		expect(loadTempUnit()).toBe('F');

		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue({
				ok: true,
				json: async () => ({
					city: 'Samarinda',
					principalSubdivision: 'East Kalimantan',
					countryName: 'Indonesia',
				}),
			})
		);
		await expect(resolveLocationName(-0.5022, 117.1536)).resolves.toEqual({
			name: 'Samarinda',
			region: 'East Kalimantan',
			country: 'Indonesia',
		});

		vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
		await expect(resolveLocationName(-0.5022, 117.1536)).resolves.toEqual({
			name: 'My Location',
			region: '',
			country: '',
		});
	});
});
