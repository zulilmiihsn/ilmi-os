import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	CLOCK_ALARMS_KEY,
	CLOCK_CITIES_KEY,
	CLOCK_TIMER_KEY,
	DEFAULT_CLOCK_CITIES,
	clampTimerDuration,
	loadClockAlarmsResult,
	loadClockCitiesResult,
	loadClockTimerResult,
	saveClockAlarms,
	saveClockCities,
	saveClockTimer,
	toCityTimes,
	toPersistedCities,
} from './clockStorage';

function installMemoryStorage() {
	const store = new Map<string, string>();
	const storage: Storage = {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => {
			store.set(key, value);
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
	};
	vi.stubGlobal('localStorage', storage);
	vi.stubGlobal('window', { localStorage: storage });
	return store;
}

describe('clockStorage', () => {
	let backing: Map<string, string>;

	beforeEach(() => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		backing = installMemoryStorage();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	describe('world clock cities', () => {
		it('seeds defaults when absent and preserves valid-empty arrays', () => {
			const absent = loadClockCitiesResult();
			expect(absent.status).toBe('absent');
			expect(absent.data).toEqual(DEFAULT_CLOCK_CITIES);

			expect(saveClockCities([])).toBe(true);
			const empty = loadClockCitiesResult();
			expect(empty).toEqual({ status: 'valid', data: [] });
		});

		it('round-trips valid cities and converts cleanly to CityTime', () => {
			const sample = [
				{ id: 'Asia/Tokyo', city: 'Tokyo', timezone: 'Asia/Tokyo' },
				{ id: 'Europe/London', city: 'London', timezone: 'Europe/London' },
			];
			expect(saveClockCities(sample)).toBe(true);
			const loaded = loadClockCitiesResult();
			expect(loaded).toEqual({ status: 'valid', data: sample });

			const cityTimes = toCityTimes(loaded.data);
			expect(cityTimes).toHaveLength(2);
			expect(cityTimes[0]?.city).toBe('Tokyo');
			expect(toPersistedCities(cityTimes)).toEqual(sample);
		});

		it('rejects invalid payloads and locks writes to protect corrupted storage', () => {
			const badPayloads = [
				'{broken',
				JSON.stringify({ not: 'array' }),
				JSON.stringify([{ id: '', city: 'Tokyo', timezone: 'Asia/Tokyo' }]),
				JSON.stringify([{ id: 'bad', city: 'Mars', timezone: 'Mars/Olympus_Mons' }]),
			];

			for (const raw of badPayloads) {
				backing.set(CLOCK_CITIES_KEY, raw);
				const loaded = loadClockCitiesResult();
				expect(loaded.status).toBe('corrupted');
				expect(loaded.data).toEqual(DEFAULT_CLOCK_CITIES);
				expect(saveClockCities([])).toBe(false);
				expect(backing.get(CLOCK_CITIES_KEY)).toBe(raw);
			}
		});
	});

	describe('alarms', () => {
		it('distinguishes absent, valid-empty, and populated alarms', () => {
			expect(loadClockAlarmsResult()).toEqual({ status: 'absent', data: [] });

			expect(saveClockAlarms([])).toBe(true);
			expect(loadClockAlarmsResult()).toEqual({ status: 'valid', data: [] });

			const alarms = [
				{ id: 'alarm-1', time: '07:30', label: 'Wake up', enabled: true },
				{ id: 'alarm-2', time: '22:00', label: '', enabled: false },
			];
			expect(saveClockAlarms(alarms)).toBe(true);
			expect(loadClockAlarmsResult()).toEqual({ status: 'valid', data: alarms });
		});

		it('refuses to overwrite corrupted alarm payloads', () => {
			const badPayloads = [
				'not-json',
				JSON.stringify([{ id: 'a', time: '25:00', label: 'Bad', enabled: true }]),
				JSON.stringify([{ id: 'a', time: '07:00', label: 'Bad', enabled: 'yes' }]),
				JSON.stringify([{ id: '', time: '07:00', label: 'Bad', enabled: true }]),
			];

			for (const raw of badPayloads) {
				backing.set(CLOCK_ALARMS_KEY, raw);
				expect(loadClockAlarmsResult()).toEqual({ status: 'corrupted', data: [] });
				expect(saveClockAlarms([{ id: '1', time: '08:00', label: 'New', enabled: true }])).toBe(
					false
				);
				expect(backing.get(CLOCK_ALARMS_KEY)).toBe(raw);
			}
		});
	});

	describe('timer duration', () => {
		it('clamps out-of-range durations on save and load', () => {
			expect(loadClockTimerResult()).toEqual({
				status: 'absent',
				data: { hours: 0, minutes: 0, seconds: 0 },
			});

			expect(clampTimerDuration({ hours: 40, minutes: -3, seconds: 75.9 })).toEqual({
				hours: 23,
				minutes: 0,
				seconds: 59,
			});

			expect(saveClockTimer({ hours: 25, minutes: 90, seconds: -5 })).toBe(true);
			expect(loadClockTimerResult()).toEqual({
				status: 'valid',
				data: { hours: 23, minutes: 59, seconds: 0 },
			});

			// Clamps valid numeric JSON even if manually edited out of bounds
			backing.set(CLOCK_TIMER_KEY, JSON.stringify({ hours: 30, minutes: 12.8, seconds: -1 }));
			expect(loadClockTimerResult()).toEqual({
				status: 'valid',
				data: { hours: 23, minutes: 12, seconds: 0 },
			});
		});

		it('locks writes when timer storage is corrupted', () => {
			const badPayloads = [
				'{bad',
				JSON.stringify({ hours: '1', minutes: 0, seconds: 0 }),
				JSON.stringify({ hours: 1, minutes: null, seconds: 0 }),
				JSON.stringify([1, 2, 3]),
			];

			for (const raw of badPayloads) {
				backing.set(CLOCK_TIMER_KEY, raw);
				expect(loadClockTimerResult()).toEqual({
					status: 'corrupted',
					data: { hours: 0, minutes: 0, seconds: 0 },
				});
				expect(saveClockTimer({ hours: 0, minutes: 5, seconds: 0 })).toBe(false);
				expect(backing.get(CLOCK_TIMER_KEY)).toBe(raw);
			}
		});
	});

	it('handles unavailable storage and quota failures gracefully', () => {
		vi.stubGlobal('window', undefined);
		expect(loadClockCitiesResult().status).toBe('unavailable');
		expect(loadClockAlarmsResult().status).toBe('unavailable');
		expect(loadClockTimerResult().status).toBe('unavailable');
		expect(saveClockCities([])).toBe(false);
		expect(saveClockAlarms([])).toBe(false);
		expect(saveClockTimer({ hours: 0, minutes: 1, seconds: 0 })).toBe(false);

		installMemoryStorage();
		vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation(() => {
			throw new DOMException('Quota exceeded', 'QuotaExceededError');
		});
		expect(saveClockCities([])).toBe(false);
		expect(saveClockAlarms([])).toBe(false);
		expect(saveClockTimer({ hours: 0, minutes: 1, seconds: 0 })).toBe(false);
	});
});
