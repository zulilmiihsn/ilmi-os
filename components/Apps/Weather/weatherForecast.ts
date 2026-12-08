/**
 * Pure forecast parsing, deterministic latitude-aware offline weather generation,
 * geocoding response parsing, and local-time formatting helpers.
 */

import {
	isPlainObject,
	isValidCoordinates,
	mapWmoCode,
	type CityWeather,
	type DailyForecastItem,
	type GeocodingResult,
	type HourlyForecastItem,
	type SavedCity,
} from './weatherCatalog';

const TROPICAL_CODES: readonly number[] = [1, 2, 2, 80, 61, 95, 2];
const TEMPERATE_CODES: readonly number[] = [0, 1, 2, 3, 61, 2, 1];
const COLD_CODES: readonly number[] = [2, 3, 71, 3, 1, 73, 2];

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
		const drift = ((seed >> dayIdx % 8) % 5) - 2;
		const rawMax = Math.round(baseDayTemp + 2 + drift);
		const rawMin = Math.round(baseDayTemp - diurnalSpread + drift);
		const maxTempC = dayIdx === 0 ? Math.max(rawMax, currentTemp + 1) : rawMax;
		const minTempC =
			dayIdx === 0 ? Math.min(rawMin, currentTemp - 2) : Math.min(rawMin, maxTempC - 3);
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
		if (dateIso === undefined || dCode === undefined || dMin === undefined || dMax === undefined) {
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

export function isAbortError(error: unknown): boolean {
	return (
		(error instanceof DOMException && error.name === 'AbortError') ||
		(error instanceof Error && error.name === 'AbortError')
	);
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
		const slug = name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '');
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
