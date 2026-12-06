import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	MAX_RECENT_QUERIES,
	SPOTLIGHT_USAGE_KEY,
	clearSpotlightRecentQueries,
	loadSpotlightUsageResult,
	rankAppsByUsage,
	recordAppLaunch,
	recordSpotlightQuery,
	saveSpotlightUsage,
} from './spotlightHistory';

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

describe('spotlightHistory persistence', () => {
	let backing: Map<string, string>;

	beforeEach(() => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		backing = installMemoryStorage();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('distinguishes absent and valid-empty storage', () => {
		const absent = loadSpotlightUsageResult();
		expect(absent).toEqual({
			status: 'absent',
			data: { appCounts: {}, recentQueries: [] },
		});

		expect(saveSpotlightUsage({ appCounts: {}, recentQueries: [] })).toBe(true);
		const validEmpty = loadSpotlightUsageResult();
		expect(validEmpty).toEqual({
			status: 'valid',
			data: { appCounts: {}, recentQueries: [] },
		});
	});

	it('records app launches and persists counts', () => {
		const first = recordAppLaunch('terminal');
		expect(first.saved).toBe(true);
		expect(first.usage.appCounts).toEqual({ terminal: 1 });

		const second = recordAppLaunch('terminal');
		expect(second.saved).toBe(true);
		expect(second.usage.appCounts).toEqual({ terminal: 2 });

		recordAppLaunch('calculator');
		const loaded = loadSpotlightUsageResult();
		expect(loaded.status).toBe('valid');
		expect(loaded.data.appCounts).toEqual({ terminal: 2, calculator: 1 });
	});

	it('ignores blank or unsafe app IDs', () => {
		expect(recordAppLaunch('   ').saved).toBe(false);
		expect(recordAppLaunch('__proto__').saved).toBe(false);
		expect(backing.has(SPOTLIGHT_USAGE_KEY)).toBe(false);
	});

	it('records unique recent queries newest-first and caps at 6', () => {
		for (const q of ['notes', 'safari', 'mail', 'maps', 'clock', 'finder', 'terminal']) {
			expect(recordSpotlightQuery(q).saved).toBe(true);
		}
		expect(loadSpotlightUsageResult().data.recentQueries).toEqual([
			'terminal',
			'finder',
			'clock',
			'maps',
			'mail',
			'safari',
		]);
		expect(loadSpotlightUsageResult().data.recentQueries).toHaveLength(MAX_RECENT_QUERIES);

		// Re-querying an existing term moves it to front (case-insensitive dedupe)
		const moved = recordSpotlightQuery('  Mail  ');
		expect(moved.saved).toBe(true);
		expect(moved.usage.recentQueries[0]).toBe('Mail');
		expect(moved.usage.recentQueries).toHaveLength(MAX_RECENT_QUERIES);

		// Whitespace-only query is ignored
		expect(recordSpotlightQuery('   ').saved).toBe(false);
	});

	it('clears recent queries while preserving appCounts', () => {
		recordAppLaunch('finder');
		recordSpotlightQuery('welcome');
		const cleared = clearSpotlightRecentQueries();
		expect(cleared.saved).toBe(true);
		expect(cleared.usage).toEqual({ appCounts: { finder: 1 }, recentQueries: [] });
		expect(loadSpotlightUsageResult().data).toEqual({
			appCounts: { finder: 1 },
			recentQueries: [],
		});
	});

	it('locks writes and leaves corrupted payloads untouched', () => {
		const brokenRaw = '{not-valid-json';
		backing.set(SPOTLIGHT_USAGE_KEY, brokenRaw);

		const loaded = loadSpotlightUsageResult();
		expect(loaded.status).toBe('corrupted');
		expect(loaded.data).toEqual({ appCounts: {}, recentQueries: [] });

		expect(saveSpotlightUsage({ appCounts: { finder: 1 }, recentQueries: ['a'] })).toBe(false);
		expect(recordAppLaunch('finder').saved).toBe(false);
		expect(recordSpotlightQuery('finder').saved).toBe(false);
		expect(clearSpotlightRecentQueries().saved).toBe(false);
		expect(backing.get(SPOTLIGHT_USAGE_KEY)).toBe(brokenRaw);
	});

	it('rejects schema-invalid payloads as corrupted without overwriting', () => {
		const invalidPayloads = [
			JSON.stringify([]),
			JSON.stringify({ appCounts: { finder: -1 }, recentQueries: [] }),
			JSON.stringify({ appCounts: { finder: 1.5 }, recentQueries: [] }),
			JSON.stringify({ appCounts: { finder: '2' }, recentQueries: [] }),
			JSON.stringify({ appCounts: {}, recentQueries: [''] }),
			JSON.stringify({ appCounts: {}, recentQueries: [123] }),
			'{"appCounts":{"__proto__":2},"recentQueries":[]}',
		];

		for (const payload of invalidPayloads) {
			backing.set(SPOTLIGHT_USAGE_KEY, payload);
			expect(loadSpotlightUsageResult().status).toBe('corrupted');
			expect(recordAppLaunch('finder').saved).toBe(false);
			expect(backing.get(SPOTLIGHT_USAGE_KEY)).toBe(payload);
		}
	});

	it('handles unavailable or throwing storage safely', () => {
		vi.stubGlobal('window', undefined);
		expect(loadSpotlightUsageResult().status).toBe('unavailable');
		expect(recordAppLaunch('finder').saved).toBe(false);

		const hostileWindow = {};
		Object.defineProperty(hostileWindow, 'localStorage', {
			get() {
				throw new DOMException('Denied', 'SecurityError');
			},
		});
		vi.stubGlobal('window', hostileWindow);
		expect(loadSpotlightUsageResult().status).toBe('unavailable');
		expect(saveSpotlightUsage({ appCounts: {}, recentQueries: [] })).toBe(false);

		installMemoryStorage();
		vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation(() => {
			throw new DOMException('Quota reached', 'QuotaExceededError');
		});
		expect(recordAppLaunch('finder').saved).toBe(false);
	});
});

describe('rankAppsByUsage', () => {
	const apps = [
		{ id: 'calendar', name: 'Calendar' },
		{ id: 'calculator', name: 'Calculator' },
		{ id: 'camera', name: 'Camera', macosName: 'Photo Booth' },
		{ id: 'clock', name: 'Clock' },
	];

	it('ranks prefix matches ahead of substring matches, then by higher usage count', () => {
		const ranked = rankAppsByUsage(apps, { calculator: 5, calendar: 1, clock: 9 }, 'cal');
		expect(ranked.map(a => a.id)).toEqual(['calculator', 'calendar', 'clock', 'camera']);
	});

	it('matches macosName prefixes as well as name and id', () => {
		const ranked = rankAppsByUsage(apps, { calendar: 10 }, 'photo');
		expect(ranked[0]?.id).toBe('camera');
	});

	it('sorts purely by usage count when query is empty without mutating input', () => {
		const copy = [...apps];
		const ranked = rankAppsByUsage(apps, { clock: 4, calculator: 7 });
		expect(ranked.map(a => a.id)).toEqual(['calculator', 'clock', 'calendar', 'camera']);
		expect(apps).toEqual(copy);
	});
});
