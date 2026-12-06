import { describe, it, expect, afterEach, vi } from 'vitest';
import {
	MAX_TERMINAL_HISTORY,
	TERMINAL_HISTORY_KEY,
	appendTerminalHistory,
	decodeTerminalHistory,
	loadTerminalHistoryResult,
	saveTerminalHistory,
	toShellUsername,
} from './terminalHistory';

describe('toShellUsername', () => {
	it('defaults to user when empty, whitespace, symbols only, or User', () => {
		expect(toShellUsername('')).toBe('user');
		expect(toShellUsername('   ')).toBe('user');
		expect(toShellUsername('User')).toBe('user');
		expect(toShellUsername('  USER  ')).toBe('user');
		expect(toShellUsername('!!!---___')).toBe('user');
	});

	it('produces a lowercased alphanumeric slug from display names', () => {
		expect(toShellUsername('Ilmi')).toBe('ilmi');
		expect(toShellUsername('Ilmi Rahman')).toBe('ilmirahman');
		expect(toShellUsername('Alex-Chen_99!')).toBe('alexchen99');
	});
});

describe('terminal history pure helpers', () => {
	it('validates arrays of non-empty strings and rejects invalid payloads', () => {
		expect(decodeTerminalHistory([])).toEqual([]);
		expect(decodeTerminalHistory(['ls', 'pwd'])).toEqual(['ls', 'pwd']);
		expect(decodeTerminalHistory(null)).toBeNull();
		expect(decodeTerminalHistory({})).toBeNull();
		expect(decodeTerminalHistory([123])).toBeNull();
		expect(decodeTerminalHistory(['ls', '   '])).toBeNull();
	});

	it('appends non-empty commands and caps at MAX_TERMINAL_HISTORY', () => {
		const initial = ['ls'];
		expect(appendTerminalHistory(initial, '   ')).toBe(initial);
		expect(appendTerminalHistory(initial, ' pwd ')).toEqual(['ls', 'pwd']);

		const full = Array.from({ length: MAX_TERMINAL_HISTORY }, (_, i) => `cmd-${i}`);
		const next = appendTerminalHistory(full, 'cmd-latest');
		expect(next).toHaveLength(MAX_TERMINAL_HISTORY);
		expect(next[0]).toBe('cmd-1');
		expect(next[next.length - 1]).toBe('cmd-latest');
	});
});

describe('terminal history storage persistence & corruption detection', () => {
	const holder = globalThis as unknown as { window?: unknown; localStorage?: Storage };
	const origWindow = holder.window;
	const origStorage = holder.localStorage;

	afterEach(() => {
		vi.restoreAllMocks();
		holder.window = origWindow;
		holder.localStorage = origStorage;
	});

	function installStorage(initial?: Record<string, string>) {
		const map = new Map<string, string>(Object.entries(initial ?? {}));
		const storage = {
			getItem: (k: string) => (map.has(k) ? (map.get(k) ?? null) : null),
			setItem: (k: string, v: string) => {
				map.set(k, v);
			},
			removeItem: (k: string) => {
				map.delete(k);
			},
			clear: () => map.clear(),
			key: (i: number) => Array.from(map.keys())[i] ?? null,
			get length() {
				return map.size;
			},
		} as unknown as Storage;
		holder.localStorage = storage;
		holder.window = { localStorage: storage };
		return map;
	}

	it('distinguishes absent, valid-empty, valid, and corrupted payloads without overwriting corrupt data', () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});

		installStorage();
		expect(loadTerminalHistoryResult()).toEqual({ data: [], corrupted: false });

		installStorage({ [TERMINAL_HISTORY_KEY]: '[]' });
		expect(loadTerminalHistoryResult()).toEqual({ data: [], corrupted: false });

		const savedMap = installStorage();
		expect(saveTerminalHistory(['ls', 'cd Documents'])).toBe(true);
		expect(loadTerminalHistoryResult()).toEqual({
			data: ['ls', 'cd Documents'],
			corrupted: false,
		});
		expect(savedMap.get(TERMINAL_HISTORY_KEY)).toBe(JSON.stringify(['ls', 'cd Documents']));

		const corruptJson = installStorage({ [TERMINAL_HISTORY_KEY]: '{broken' });
		expect(loadTerminalHistoryResult()).toEqual({ data: [], corrupted: true });
		expect(corruptJson.get(TERMINAL_HISTORY_KEY)).toBe('{broken');

		const corruptShape = installStorage({ [TERMINAL_HISTORY_KEY]: JSON.stringify(['ok', 42]) });
		expect(loadTerminalHistoryResult()).toEqual({ data: [], corrupted: true });
		expect(corruptShape.get(TERMINAL_HISTORY_KEY)).toBe(JSON.stringify(['ok', 42]));
	});

	it('caps persisted history to MAX_TERMINAL_HISTORY entries', () => {
		installStorage();
		const many = Array.from({ length: MAX_TERMINAL_HISTORY + 25 }, (_, i) => `echo ${i}`);
		expect(saveTerminalHistory(many)).toBe(true);
		const loaded = loadTerminalHistoryResult();
		expect(loaded.corrupted).toBe(false);
		expect(loaded.data).toHaveLength(MAX_TERMINAL_HISTORY);
		expect(loaded.data[0]).toBe('echo 25');
		expect(loaded.data[loaded.data.length - 1]).toBe(`echo ${MAX_TERMINAL_HISTORY + 24}`);
	});

	it('reports unavailable or failing storage without throwing', () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});

		holder.window = undefined;
		expect(loadTerminalHistoryResult()).toEqual({ data: [], corrupted: false });
		expect(saveTerminalHistory(['ls'])).toBe(false);

		installStorage();
		vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation(() => {
			throw new DOMException('Quota exceeded', 'QuotaExceededError');
		});
		expect(saveTerminalHistory(['ls'])).toBe(false);

		const deniedWindow = {};
		Object.defineProperty(deniedWindow, 'localStorage', {
			get() {
				throw new DOMException('Denied', 'SecurityError');
			},
		});
		holder.window = deniedWindow;
		expect(loadTerminalHistoryResult()).toEqual({ data: [], corrupted: false });
		expect(saveTerminalHistory(['ls'])).toBe(false);
	});
});
