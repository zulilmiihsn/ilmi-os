/**
 * Clock persistence helpers (World Clock cities, Alarms, and last Timer duration).
 *
 * Follows AGENTS.md §2 data-integrity rules:
 * - Distinguishes absent (seed defaults), valid-empty (`[]` stays empty),
 *   corrupted (defaults in memory, stored payload untouched), and unavailable storage.
 * - Corrupted-storage write lock: save* returns false without overwriting corrupted data.
 */

import { INITIAL_CITIES, zoneOffsetHours, type Alarm, type CityTime } from './clockUtils';

export const CLOCK_CITIES_KEY = 'ilmi:clock-cities:v1';
export const CLOCK_ALARMS_KEY = 'ilmi:clock-alarms:v1';
export const CLOCK_TIMER_KEY = 'ilmi:clock-timer:v1';

export interface PersistedClockCity {
	id: string;
	city: string;
	timezone: string;
}

export interface TimerDuration {
	hours: number;
	minutes: number;
	seconds: number;
}

export type ClockLoadStatus = 'absent' | 'valid' | 'corrupted' | 'unavailable';

export interface ClockLoadResult<T> {
	status: ClockLoadStatus;
	data: T;
}

export const DEFAULT_CLOCK_CITIES: PersistedClockCity[] = INITIAL_CITIES.map(city => ({
	id: city.timezone,
	city: city.city,
	timezone: city.timezone,
}));

export const DEFAULT_CLOCK_ALARMS: Alarm[] = [];

export const DEFAULT_TIMER_DURATION: TimerDuration = {
	hours: 0,
	minutes: 0,
	seconds: 0,
};

const ALARM_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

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

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidTimeZone(timezone: string): boolean {
	try {
		new Intl.DateTimeFormat('en-US', { timeZone: timezone });
		return true;
	} catch {
		return false;
	}
}

export function isValidPersistedCity(value: unknown): value is PersistedClockCity {
	if (!isPlainObject(value)) return false;
	if (typeof value.id !== 'string' || value.id.trim().length === 0) return false;
	if (typeof value.city !== 'string' || value.city.trim().length === 0) return false;
	if (typeof value.timezone !== 'string' || value.timezone.trim().length === 0) return false;
	return isValidTimeZone(value.timezone);
}

export function isValidPersistedCities(value: unknown): value is PersistedClockCity[] {
	return Array.isArray(value) && value.every(isValidPersistedCity);
}

export function isValidAlarm(value: unknown): value is Alarm {
	if (!isPlainObject(value)) return false;
	if (typeof value.id !== 'string' || value.id.trim().length === 0) return false;
	if (typeof value.time !== 'string' || !ALARM_TIME_RE.test(value.time)) return false;
	if (typeof value.label !== 'string') return false;
	if (typeof value.enabled !== 'boolean') return false;
	return true;
}

export function isValidAlarms(value: unknown): value is Alarm[] {
	return Array.isArray(value) && value.every(isValidAlarm);
}

function clampInt(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, Math.floor(value)));
}

export function clampTimerDuration(duration: TimerDuration): TimerDuration {
	return {
		hours: clampInt(duration.hours, 0, 23),
		minutes: clampInt(duration.minutes, 0, 59),
		seconds: clampInt(duration.seconds, 0, 59),
	};
}

export function isValidTimerDuration(value: unknown): value is TimerDuration {
	if (!isPlainObject(value)) return false;
	if (typeof value.hours !== 'number' || !Number.isFinite(value.hours)) return false;
	if (typeof value.minutes !== 'number' || !Number.isFinite(value.minutes)) return false;
	if (typeof value.seconds !== 'number' || !Number.isFinite(value.seconds)) return false;
	return true;
}

export function toPersistedCities(cities: readonly CityTime[]): PersistedClockCity[] {
	return cities.map(item => ({
		id: item.timezone,
		city: item.city,
		timezone: item.timezone,
	}));
}

export function toCityTimes(persisted: readonly PersistedClockCity[]): CityTime[] {
	return persisted.map(item => ({
		city: item.city,
		timezone: item.timezone,
		offset: zoneOffsetHours(item.timezone),
	}));
}

function cloneDefaultCities(): PersistedClockCity[] {
	return DEFAULT_CLOCK_CITIES.map(c => ({ ...c }));
}

function cloneDefaultAlarms(): Alarm[] {
	return DEFAULT_CLOCK_ALARMS.map(a => ({ ...a }));
}

function cloneDefaultTimer(): TimerDuration {
	return { ...DEFAULT_TIMER_DURATION };
}

export function loadClockCitiesResult(): ClockLoadResult<PersistedClockCity[]> {
	const storage = getStorage();
	if (!storage) {
		return { status: 'unavailable', data: cloneDefaultCities() };
	}

	try {
		const raw = storage.getItem(CLOCK_CITIES_KEY);
		if (raw === null) {
			return { status: 'absent', data: cloneDefaultCities() };
		}
		const parsed: unknown = JSON.parse(raw);
		if (!isValidPersistedCities(parsed)) {
			console.warn('[clock] stored cities failed validation, using in-memory defaults');
			return { status: 'corrupted', data: cloneDefaultCities() };
		}
		return {
			status: 'valid',
			data: parsed.map(c => ({ id: c.id, city: c.city, timezone: c.timezone })),
		};
	} catch (error) {
		if (error instanceof SyntaxError) {
			console.warn('[clock] corrupted cities payload, using in-memory defaults');
			return { status: 'corrupted', data: cloneDefaultCities() };
		}
		console.warn('[clock] storage unavailable while reading cities', error);
		return { status: 'unavailable', data: cloneDefaultCities() };
	}
}

export function saveClockCities(cities: readonly PersistedClockCity[]): boolean {
	const inspected = loadClockCitiesResult();
	if (inspected.status === 'corrupted') {
		console.warn('[clock] refusing to overwrite corrupted stored cities');
		return false;
	}
	if (inspected.status === 'unavailable') {
		return false;
	}

	const storage = getStorage();
	if (!storage) return false;

	const payload = cities.map(c => ({ id: c.id, city: c.city, timezone: c.timezone }));
	if (!isValidPersistedCities(payload)) {
		return false;
	}

	try {
		storage.setItem(CLOCK_CITIES_KEY, JSON.stringify(payload));
		return true;
	} catch (error) {
		console.warn('[clock] failed to persist cities', error);
		return false;
	}
}

export function loadClockAlarmsResult(): ClockLoadResult<Alarm[]> {
	const storage = getStorage();
	if (!storage) {
		return { status: 'unavailable', data: cloneDefaultAlarms() };
	}

	try {
		const raw = storage.getItem(CLOCK_ALARMS_KEY);
		if (raw === null) {
			return { status: 'absent', data: cloneDefaultAlarms() };
		}
		const parsed: unknown = JSON.parse(raw);
		if (!isValidAlarms(parsed)) {
			console.warn('[clock] stored alarms failed validation, using in-memory defaults');
			return { status: 'corrupted', data: cloneDefaultAlarms() };
		}
		return {
			status: 'valid',
			data: parsed.map(a => ({
				id: a.id,
				time: a.time,
				label: a.label,
				enabled: a.enabled,
			})),
		};
	} catch (error) {
		if (error instanceof SyntaxError) {
			console.warn('[clock] corrupted alarms payload, using in-memory defaults');
			return { status: 'corrupted', data: cloneDefaultAlarms() };
		}
		console.warn('[clock] storage unavailable while reading alarms', error);
		return { status: 'unavailable', data: cloneDefaultAlarms() };
	}
}

export function saveClockAlarms(alarms: readonly Alarm[]): boolean {
	const inspected = loadClockAlarmsResult();
	if (inspected.status === 'corrupted') {
		console.warn('[clock] refusing to overwrite corrupted stored alarms');
		return false;
	}
	if (inspected.status === 'unavailable') {
		return false;
	}

	const storage = getStorage();
	if (!storage) return false;

	const payload = alarms.map(a => ({
		id: a.id,
		time: a.time,
		label: a.label,
		enabled: a.enabled,
	}));
	if (!isValidAlarms(payload)) {
		return false;
	}

	try {
		storage.setItem(CLOCK_ALARMS_KEY, JSON.stringify(payload));
		return true;
	} catch (error) {
		console.warn('[clock] failed to persist alarms', error);
		return false;
	}
}

export function loadClockTimerResult(): ClockLoadResult<TimerDuration> {
	const storage = getStorage();
	if (!storage) {
		return { status: 'unavailable', data: cloneDefaultTimer() };
	}

	try {
		const raw = storage.getItem(CLOCK_TIMER_KEY);
		if (raw === null) {
			return { status: 'absent', data: cloneDefaultTimer() };
		}
		const parsed: unknown = JSON.parse(raw);
		if (!isValidTimerDuration(parsed)) {
			console.warn('[clock] stored timer failed validation, using in-memory defaults');
			return { status: 'corrupted', data: cloneDefaultTimer() };
		}
		return {
			status: 'valid',
			data: clampTimerDuration(parsed),
		};
	} catch (error) {
		if (error instanceof SyntaxError) {
			console.warn('[clock] corrupted timer payload, using in-memory defaults');
			return { status: 'corrupted', data: cloneDefaultTimer() };
		}
		console.warn('[clock] storage unavailable while reading timer', error);
		return { status: 'unavailable', data: cloneDefaultTimer() };
	}
}

export function saveClockTimer(duration: TimerDuration): boolean {
	const inspected = loadClockTimerResult();
	if (inspected.status === 'corrupted') {
		console.warn('[clock] refusing to overwrite corrupted stored timer');
		return false;
	}
	if (inspected.status === 'unavailable') {
		return false;
	}

	const storage = getStorage();
	if (!storage) return false;

	if (!isValidTimerDuration(duration)) {
		return false;
	}

	const clamped = clampTimerDuration(duration);
	try {
		storage.setItem(CLOCK_TIMER_KEY, JSON.stringify(clamped));
		return true;
	} catch (error) {
		console.warn('[clock] failed to persist timer', error);
		return false;
	}
}
