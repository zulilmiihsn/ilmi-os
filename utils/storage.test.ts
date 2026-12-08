import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { createVersionedStorage, getLocalStorage, isBrowser } from './storage';
import { createThrowingStorage, installMemoryStorage } from './testStorage';

describe('versioned storage adapter (Tahap 2)', () => {
	let restoreStorage: (() => void) | null = null;

	beforeEach(() => {
		({ restore: restoreStorage } = installMemoryStorage());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		restoreStorage?.();
		restoreStorage = null;
		vi.restoreAllMocks();
	});

	it('round-trips versioned payloads and rejects version mismatches', () => {
		const adapter = createVersionedStorage(1);
		adapter.save('key', [1, 2]);
		expect(adapter.load('key', [])).toEqual([1, 2]);
		expect(createVersionedStorage(2).load('key', ['default'])).toEqual(['default']);
	});

	it('falls back for absent keys and corrupt payloads', () => {
		const adapter = createVersionedStorage(1);
		expect(adapter.load('missing', ['fallback'])).toEqual(['fallback']);
		globalThis.localStorage.setItem('key', '{broken');
		expect(adapter.load('key', ['fallback'])).toEqual(['fallback']);
	});

	it('reports failed writes and clears without throwing', () => {
		const adapter = createVersionedStorage(1);
		vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation(() => {
			throw new DOMException('Quota reached', 'QuotaExceededError');
		});
		expect(adapter.save('key', [1])).toBe(false);
		vi.restoreAllMocks();
		adapter.save('key', [1, 2]);
		adapter.clear('key');
		expect(adapter.load('key', ['gone'])).toEqual(['gone']);
		vi.spyOn(globalThis.localStorage, 'removeItem').mockImplementation(() => {
			throw new DOMException('Denied', 'SecurityError');
		});
		expect(() => adapter.clear('key')).not.toThrow();
	});

	it('falls back safely outside a browser', () => {
		vi.stubGlobal('window', undefined);
		expect(isBrowser()).toBe(false);
		const adapter = createVersionedStorage(1);
		expect(adapter.load('key', ['fallback'])).toEqual(['fallback']);
		expect(adapter.save('key', [1])).toBe(false);
		expect(() => adapter.clear('key')).not.toThrow();
	});

	it('treats missing storage objects as unavailable', () => {
		vi.stubGlobal('window', { localStorage: null });
		const adapter = createVersionedStorage(1);
		expect(adapter.load('key', ['fallback'])).toEqual(['fallback']);
		expect(adapter.save('key', [1])).toBe(false);
		expect(() => adapter.clear('key')).not.toThrow();
	});

	it('never throws when the localStorage getter itself is denied', () => {
		restoreStorage?.();
		({ restore: restoreStorage } = installMemoryStorage({ hostileGetter: true }));
		const adapter = createVersionedStorage(1);
		expect(() => adapter.load('key', [])).not.toThrow();
		expect(() => adapter.save('key', [])).not.toThrow();
		expect(() => adapter.clear('key')).not.toThrow();
		expect(adapter.load('key', ['fallback'])).toEqual(['fallback']);
	});

	it('preserves empty-string values, dynamic length, and throwing storage fault injection', () => {
		restoreStorage?.();
		const installed = installMemoryStorage({ initial: { empty: '' } });
		restoreStorage = installed.restore;
		expect(installed.storage.getItem('empty')).toBe('');
		expect(installed.storage.length).toBe(1);
		installed.storage.setItem('next', 'val');
		expect(installed.storage.length).toBe(2);

		const throwing = createThrowingStorage(new DOMException('Quota reached', 'QuotaExceededError'));
		restoreStorage?.();
		({ restore: restoreStorage } = installMemoryStorage({ overrides: throwing }));
		const adapter = createVersionedStorage(1);
		expect(adapter.save('key', [1])).toBe(false);
		expect(adapter.load('key', ['fallback'])).toEqual(['fallback']);

		restoreStorage?.();
		({ restore: restoreStorage } = installMemoryStorage({
			windowProps: { innerWidth: 1440, innerHeight: 900 },
		}));
		expect(window.innerWidth).toBe(1440);
		expect(window.innerHeight).toBe(900);
		expect(window.localStorage).toBe(globalThis.localStorage);
	});

	it('exposes getLocalStorage safely across available, missing, and hostile environments', () => {
		expect(getLocalStorage()).toBe(globalThis.localStorage);

		vi.stubGlobal('window', undefined);
		expect(getLocalStorage()).toBeNull();

		vi.stubGlobal('window', { localStorage: null });
		expect(getLocalStorage()).toBeNull();

		restoreStorage?.();
		({ restore: restoreStorage } = installMemoryStorage({ hostileGetter: true }));
		expect(getLocalStorage()).toBeNull();
	});
});
