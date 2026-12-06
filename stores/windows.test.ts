import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createJSONStorage } from 'zustand/middleware';
import { WINDOW } from '../constants';
import { useAppsStore } from './apps';
import { useSettingsStore } from './settings';
import { WINDOWS_STORAGE_KEY, useWindowsStore } from './windows';

function installBrowserEnv(innerWidth = 1440, innerHeight = 900) {
	const backing = new Map<string, string>();
	const storage = {
		getItem: (key: string) => backing.get(key) ?? null,
		setItem: (key: string, value: string) => {
			backing.set(key, value);
		},
		removeItem: (key: string) => {
			backing.delete(key);
		},
		clear: () => backing.clear(),
		key: (index: number) => Array.from(backing.keys())[index] ?? null,
		get length() {
			return backing.size;
		},
	} as unknown as Storage;
	vi.stubGlobal('localStorage', storage);
	vi.stubGlobal('window', { localStorage: storage, innerWidth, innerHeight });
	useSettingsStore.persist?.setOptions({
		storage: createJSONStorage(() => storage),
	});
	return backing;
}

describe('windows session restore & persistence', () => {
	beforeEach(() => {
		installBrowserEnv(1440, 900);
		useSettingsStore.setState({ reopenWindows: true });
		useAppsStore.setState({ runningApps: [] });
		useWindowsStore.setState({
			windows: [],
			activeWindowId: null,
			nextZIndex: WINDOW.Z_INDEX_START,
			hydrated: false,
			storageCorrupted: false,
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('persists open windows and restores windows, activeWindowId, nextZIndex, and running apps', () => {
		const finderId = useWindowsStore.getState().openWindow({
			appId: 'finder',
			title: 'Finder',
			x: 120,
			y: 60,
			width: 800,
			height: 600,
			isMaximized: false,
			isMinimized: false,
			originRect: { x: 10, y: 10, width: 48, height: 48 },
		});
		const notesId = useWindowsStore.getState().openWindow({
			appId: 'notes',
			title: 'Notes',
			x: 200,
			y: 90,
			width: 720,
			height: 520,
			isMaximized: false,
			isMinimized: false,
		});
		useWindowsStore.getState().focusWindow(finderId);

		// Simulate fresh reload
		useWindowsStore.setState({
			windows: [],
			activeWindowId: null,
			nextZIndex: WINDOW.Z_INDEX_START,
			hydrated: false,
			storageCorrupted: false,
		});
		useAppsStore.setState({ runningApps: [] });

		useWindowsStore.getState().hydrateWindowsSession();

		const restored = useWindowsStore.getState();
		expect(restored.windows).toHaveLength(2);
		expect(restored.activeWindowId).toBe(finderId);
		expect(restored.windows.find(w => w.id === finderId)?.isFocused).toBe(true);
		expect(restored.windows.find(w => w.id === notesId)?.isFocused).toBe(false);
		expect(restored.nextZIndex).toBeGreaterThan(WINDOW.Z_INDEX_START + 2);
		expect(useAppsStore.getState().isAppRunning('finder')).toBe(true);
		expect(useAppsStore.getState().isAppRunning('notes')).toBe(true);
	});

	it('filters out unknown and iOS-only apps and clamps out-of-bounds window geometry', () => {
		window.localStorage.setItem(
			WINDOWS_STORAGE_KEY,
			JSON.stringify({
				windows: [
					{
						id: 'win-1',
						appId: 'safari',
						title: 'Safari',
						x: 5000,
						y: -100,
						width: 2400,
						height: 1500,
						isMaximized: false,
						isMinimized: false,
						isFocused: true,
						zIndex: 1010,
					},
					{
						id: 'win-ios-only',
						appId: 'files',
						title: 'Files',
						x: 100,
						y: 100,
						width: 600,
						height: 500,
						isMaximized: false,
						isMinimized: false,
						isFocused: false,
						zIndex: 1011,
					},
					{
						id: 'win-unknown',
						appId: 'nonexistent',
						title: 'Ghost',
						x: 100,
						y: 100,
						width: 600,
						height: 500,
						isMaximized: false,
						isMinimized: false,
						isFocused: false,
						zIndex: 1012,
					},
				],
				activeWindowId: 'win-1',
				nextZIndex: 1015,
			})
		);

		useWindowsStore.getState().hydrateWindowsSession();

		const state = useWindowsStore.getState();
		expect(state.windows).toHaveLength(1);
		const win = state.windows[0];
		expect(win).toBeDefined();
		expect(win?.appId).toBe('safari');
		expect(win?.width).toBe(1440);
		expect(win?.height).toBe(900 - 28);
		expect(win?.x).toBe(0);
		expect(win?.y).toBe(28);
		expect(useAppsStore.getState().isAppRunning('safari')).toBe(true);
		expect(useAppsStore.getState().isAppRunning('files')).toBe(false);
	});

	it('respects reopenWindows=false and skips both saving and hydrating', () => {
		useSettingsStore.setState({ reopenWindows: false });

		useWindowsStore.getState().openWindow({
			appId: 'notes',
			title: 'Notes',
			x: 100,
			y: 50,
			width: 800,
			height: 600,
			isMaximized: false,
			isMinimized: false,
		});
		expect(window.localStorage.getItem(WINDOWS_STORAGE_KEY)).toBeNull();

		// Even if a stored session already exists, hydrate skips it when reopenWindows is false.
		window.localStorage.setItem(
			WINDOWS_STORAGE_KEY,
			JSON.stringify({
				windows: [
					{
						id: 'win-saved',
						appId: 'finder',
						title: 'Finder',
						x: 100,
						y: 50,
						width: 800,
						height: 600,
						isMaximized: false,
						isMinimized: false,
						isFocused: true,
						zIndex: 1001,
					},
				],
				activeWindowId: 'win-saved',
				nextZIndex: 1002,
			})
		);
		useWindowsStore.setState({ windows: [], activeWindowId: null });
		useWindowsStore.getState().hydrateWindowsSession();
		expect(useWindowsStore.getState().windows).toEqual([]);
	});

	it('leaves corrupted session payloads untouched and prevents overwrites', () => {
		const corrupt = '{"windows":[{"id":"w1","x":"not-a-number"}]}';
		window.localStorage.setItem(WINDOWS_STORAGE_KEY, corrupt);

		useWindowsStore.getState().hydrateWindowsSession();
		expect(useWindowsStore.getState().storageCorrupted).toBe(true);
		expect(useWindowsStore.getState().windows).toEqual([]);

		useWindowsStore.getState().openWindow({
			appId: 'notes',
			title: 'Notes',
			x: 100,
			y: 50,
			width: 800,
			height: 600,
			isMaximized: false,
			isMinimized: false,
		});
		expect(window.localStorage.getItem(WINDOWS_STORAGE_KEY)).toBe(corrupt);
	});

	it('clearWindowsSession resets windows and removes stored snapshot', () => {
		useWindowsStore.getState().openWindow({
			appId: 'finder',
			title: 'Finder',
			x: 100,
			y: 50,
			width: 800,
			height: 600,
			isMaximized: false,
			isMinimized: false,
		});
		expect(window.localStorage.getItem(WINDOWS_STORAGE_KEY)).not.toBeNull();

		useWindowsStore.getState().clearWindowsSession();
		expect(useWindowsStore.getState().windows).toEqual([]);
		expect(useWindowsStore.getState().activeWindowId).toBeNull();
		expect(window.localStorage.getItem(WINDOWS_STORAGE_KEY)).toBeNull();
	});

	it('auto-quits single-window utility apps on last window close while keeping document apps running', () => {
		useAppsStore.getState().launchApp('calculator');
		useAppsStore.getState().launchApp('notes');

		const calcId = useWindowsStore.getState().openWindow({
			appId: 'calculator',
			title: 'Calculator',
			x: 100,
			y: 50,
			width: 320,
			height: 480,
			isMaximized: false,
			isMinimized: false,
		});
		const notesId = useWindowsStore.getState().openWindow({
			appId: 'notes',
			title: 'Notes',
			x: 200,
			y: 80,
			width: 800,
			height: 600,
			isMaximized: false,
			isMinimized: false,
		});

		useWindowsStore.getState().closeWindow(calcId);
		expect(useAppsStore.getState().runningApps).not.toContain('calculator');

		useWindowsStore.getState().closeWindow(notesId);
		expect(useAppsStore.getState().runningApps).toContain('notes');
	});
});
