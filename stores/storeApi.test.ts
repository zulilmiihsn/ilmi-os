import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	DOCK_PINNED_STORAGE_KEY,
	IOS_LAYOUT_STORAGE_KEY,
	buildDefaultDockPinnedIds,
	selectIosApps,
	useAppsStore,
} from './apps';
import { useWindowsStore } from './windows';
import { useControlCenterStore } from './controlCenter';

// Stores are exercised through getState/setState: no React mounting needed.
describe('store APIs (Tahap 7)', () => {
	beforeEach(() => {
		useAppsStore.setState({ runningApps: [], iosAppPositions: { a: 0, b: 1 } });
		useWindowsStore.setState({ windows: [], nextZIndex: 1000 });
		useControlCenterStore.setState({ airplaneMode: false, wifi: true, cellular: true });
	});

	it('launches, tracks, and closes apps', () => {
		const store = useAppsStore.getState();
		expect(store.isAppRunning('mail')).toBe(false);
		store.launchApp('mail');
		expect(useAppsStore.getState().isAppRunning('mail')).toBe(true);
		useAppsStore.getState().closeApp('mail');
		expect(useAppsStore.getState().isAppRunning('mail')).toBe(false);
	});

	it('shifts (not swaps) icon positions when reordering within a filled row', () => {
		useAppsStore.setState({ iosAppPositions: { a: 0, b: 1, c: 2, d: 3, e: 4 } });
		useAppsStore.getState().reorderIosApps(0, 2);
		// Nearest empty slot is the vacated 0 (dist 2 vs dist 3 right): b and c shift left, a lands at 2.
		expect(useAppsStore.getState().iosAppPositions).toEqual({ a: 2, b: 0, c: 1, d: 3, e: 4 });
	});

	it('nudges only the target icon into an adjacent empty slot without disturbing neighbours', () => {
		useAppsStore.setState({ iosAppPositions: { a: 0, b: 1, c: 2 } });
		useAppsStore.getState().reorderIosApps(0, 2);
		// Slot 3 is immediately empty (dist 1): only c nudges to 3, b stays untouched at 1.
		expect(useAppsStore.getState().iosAppPositions).toEqual({ a: 2, b: 1, c: 3 });
	});

	it('shifts upward moves symmetrically', () => {
		useAppsStore.setState({ iosAppPositions: { a: 0, b: 1, c: 2 } });
		useAppsStore.getState().reorderIosApps(2, 0);
		expect(useAppsStore.getState().iosAppPositions).toEqual({ a: 1, b: 2, c: 0 });
	});

	it('drops onto an empty page cell without shifting other icons on the page', () => {
		useAppsStore.setState({ iosAppPositions: { a: 0, b: 1, c: 2 } });
		useAppsStore.getState().reorderIosApps(0, 5);
		expect(useAppsStore.getState().iosAppPositions).toEqual({ a: 5, b: 1, c: 2 });
	});

	it('places an app into any specific column on Page 2 without shifting Page 1 or snapping to Col 1', () => {
		useAppsStore.setState({ iosAppPositions: { a: 0, b: 1, c: 2 } });
		// Page 2 starts at 24: 24=Col1, 25=Col2, 26=Col3, 27=Col4.
		useAppsStore.getState().reorderIosApps(0, 26);
		expect(useAppsStore.getState().iosAppPositions).toEqual({ a: 26, b: 1, c: 2 });
	});

	it('nudges only the contiguous occupied run toward the nearest empty gap (minimal local shift)', () => {
		// Row 3 has empty slot at 4; dragging weather(10) onto calc(6) shifts ONLY 5->4 and 6->5
		// instead of rippling 6->7->8->9->10 across rows!
		useAppsStore.setState({
			iosAppPositions: {
				settings: 5,
				calc: 6,
				clock: 7,
				camera: 8,
				files: 9,
				weather: 10,
			},
		});
		useAppsStore.getState().reorderIosApps(10, 6);
		expect(useAppsStore.getState().iosAppPositions).toEqual({
			settings: 4,
			calc: 5,
			weather: 6,
			clock: 7,
			camera: 8,
			files: 9,
		});
	});

	it('relocates page -> dock without shifting remaining page icons, and compacts dock on dock -> page', () => {
		useAppsStore.setState({ iosAppPositions: { a: 0, b: 1, c: 2, d: 100, e: 101 } });
		useAppsStore.getState().reorderIosApps(0, 100);
		let positions = useAppsStore.getState().iosAppPositions;
		expect(positions.a).toBe(100);
		expect(positions.d).toBe(101);
		expect(positions.e).toBe(102);
		expect(positions.b).toBe(1);
		expect(positions.c).toBe(2);
		expect(new Set(Object.values(positions)).size).toBe(Object.values(positions).length);

		// Moving back out of dock to Page 2 Col 4 (27) compacts dock slots cleanly.
		useAppsStore.getState().reorderIosApps(100, 27);
		positions = useAppsStore.getState().iosAppPositions;
		expect(positions.a).toBe(27);
		expect(positions.d).toBe(100);
		expect(positions.e).toBe(101);
	});

	it('refuses moves into a full page instead of overflowing regions', () => {
		const fullPage: Record<string, number> = {};
		for (let i = 0; i < 24; i++) fullPage[`app${i}`] = i;
		fullPage.extra = 100;
		useAppsStore.setState({ iosAppPositions: fullPage });
		useAppsStore.getState().reorderIosApps(100, 5);
		expect(useAppsStore.getState().iosAppPositions.extra).toBe(100);
	});

	it('opens, focuses, and closes windows with rising z-index', () => {
		const windows = useWindowsStore.getState();
		const first = windows.openWindow({
			title: 'A',
			appId: 'notes',
			x: 0,
			y: 0,
			width: 800,
			height: 600,
			isMaximized: false,
			isMinimized: false,
		});
		const second = useWindowsStore.getState().openWindow({
			title: 'B',
			appId: 'mail',
			x: 0,
			y: 0,
			width: 800,
			height: 600,
			isMaximized: false,
			isMinimized: false,
		});
		const state = useWindowsStore.getState();
		expect(state.windows.find(w => w.id === second)?.isFocused).toBe(true);
		state.focusWindow(first);
		const focused = useWindowsStore.getState();
		expect(focused.windows.find(w => w.id === first)?.isFocused).toBe(true);
		expect(focused.windows.find(w => w.id === second)?.isFocused).toBe(false);
		focused.closeWindow(first);
		focused.closeWindow(second);
		expect(useWindowsStore.getState().windows).toEqual([]);
	});

	it('toggles airplane mode with its radio side effects', () => {
		useControlCenterStore.getState().toggleAirplaneMode();
		expect(useControlCenterStore.getState()).toMatchObject({
			airplaneMode: true,
			wifi: false,
			cellular: false,
		});
	});
});

describe('store coverage (Tahap 6)', () => {
	beforeEach(() => {
		useAppsStore.setState({ runningApps: [], iosAppPositions: { a: 0, b: 1 } });
		useWindowsStore.setState({ windows: [], nextZIndex: 1000 });
		useControlCenterStore.setState({
			isOpen: false,
			wifi: true,
			bluetooth: true,
			cellular: true,
			airplaneMode: false,
			focusMode: false,
			activeFocus: null,
			brightness: 85,
			volume: 65,
		});
	});

	it('opens, closes, and toggles control center plus radios', () => {
		const store = useControlCenterStore.getState();
		store.open();
		expect(useControlCenterStore.getState().isOpen).toBe(true);
		useControlCenterStore.getState().toggle();
		expect(useControlCenterStore.getState().isOpen).toBe(false);
		useControlCenterStore.getState().toggleWifi();
		expect(useControlCenterStore.getState().wifi).toBe(false);
		useControlCenterStore.getState().toggleBluetooth();
		expect(useControlCenterStore.getState().bluetooth).toBe(false);
		useControlCenterStore.getState().close();
		expect(useControlCenterStore.getState().isOpen).toBe(false);
	});

	it('restores radios when airplane mode turns off', () => {
		useControlCenterStore.getState().toggleAirplaneMode();
		useControlCenterStore.getState().toggleAirplaneMode();
		expect(useControlCenterStore.getState()).toMatchObject({
			airplaneMode: false,
			wifi: true,
			cellular: true,
		});
	});

	it('couples focus mode with its active focus', () => {
		useControlCenterStore.getState().toggleFocusMode();
		expect(useControlCenterStore.getState()).toMatchObject({
			focusMode: true,
			activeFocus: 'Do Not Disturb',
		});
		useControlCenterStore.getState().setActiveFocus('Work');
		expect(useControlCenterStore.getState()).toMatchObject({
			focusMode: true,
			activeFocus: 'Work',
		});
		useControlCenterStore.getState().setActiveFocus(null);
		expect(useControlCenterStore.getState()).toMatchObject({
			focusMode: false,
			activeFocus: null,
		});
		useControlCenterStore.getState().setBrightness(40);
		useControlCenterStore.getState().setVolume(20);
		expect(useControlCenterStore.getState()).toMatchObject({ brightness: 40, volume: 20 });
		useControlCenterStore.getState().toggleFocusMode();
		expect(useControlCenterStore.getState()).toMatchObject({
			focusMode: true,
			activeFocus: 'Do Not Disturb',
		});
	});

	it('keeps a preset focus when toggling on', () => {
		useControlCenterStore.setState({ focusMode: false, activeFocus: 'Sleep' });
		useControlCenterStore.getState().toggleFocusMode();
		expect(useControlCenterStore.getState()).toMatchObject({
			focusMode: true,
			activeFocus: 'Sleep',
		});
	});

	it('flips the remaining quick toggles', () => {
		const store = useControlCenterStore.getState();
		store.toggleCellular();
		store.toggleAirdrop();
		store.toggleFlashlight();
		store.toggleLowPowerMode();
		store.toggleOrientationLock();
		store.toggleSilentMode();
		expect(useControlCenterStore.getState()).toMatchObject({
			cellular: false,
			airdrop: false,
			flashlight: true,
			lowPowerMode: true,
			orientationLock: false,
			silentMode: false,
		});
	});

	it('minimizes, maximizes, and updates one window at a time', () => {
		const base = {
			title: 'W',
			appId: 'notes',
			x: 0,
			y: 0,
			width: 800,
			height: 600,
			isMaximized: false,
			isMinimized: false,
		};
		const first = useWindowsStore.getState().openWindow(base);
		const second = useWindowsStore.getState().openWindow({ ...base, title: 'V' });
		useWindowsStore.getState().minimizeWindow(first);
		let state = useWindowsStore.getState();
		expect(state.windows.find(w => w.id === first)?.isMinimized).toBe(true);
		expect(state.windows.find(w => w.id === second)?.isMinimized).toBe(false);
		useWindowsStore.getState().maximizeWindow(first);
		useWindowsStore.getState().maximizeWindow(first);
		state = useWindowsStore.getState();
		expect(state.windows.find(w => w.id === first)?.isMaximized).toBe(false);
		useWindowsStore.getState().updateWindow(second, { x: 10, y: 20 });
		state = useWindowsStore.getState();
		expect(state.windows.find(w => w.id === second)).toMatchObject({ x: 10, y: 20 });
		expect(state.windows.find(w => w.id === first)).toMatchObject({ x: 0, y: 0 });
	});

	it('ignores reorder and lookup misses without corrupting state', () => {
		useAppsStore.getState().reorderIosApps(0, 0);
		expect(useAppsStore.getState().iosAppPositions).toEqual({ a: 0, b: 1 });
		useAppsStore.getState().reorderIosApps(99, 0);
		expect(useAppsStore.getState().iosAppPositions).toEqual({ a: 0, b: 1 });
		expect(useAppsStore.getState().getAppById('missing')).toBeUndefined();
		expect(useAppsStore.getState().getAppById('a')).toBeUndefined();
	});

	it('skips foreign regions when shifting a reorder', () => {
		useAppsStore.setState({ iosAppPositions: { a: 0, b: 1, d: 100 } });
		useAppsStore.getState().reorderIosApps(0, 1);
		expect(useAppsStore.getState().iosAppPositions).toEqual({ a: 1, b: 0, d: 100 });
	});

	it('selects ios apps for the mobile shell', () => {
		expect(selectIosApps(useAppsStore.getState()).length).toBeGreaterThan(0);
		expect(selectIosApps(useAppsStore.getState()).every(app => app.platform !== 'macos')).toBe(
			true
		);
	});
});

function installAppsMemoryStorage() {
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
	vi.stubGlobal('window', { localStorage: storage });
	return backing;
}

describe('apps dock pinning & iOS layout persistence', () => {
	beforeEach(() => {
		installAppsMemoryStorage();
		useAppsStore.setState({
			runningApps: [],
			dockPinnedIds: buildDefaultDockPinnedIds(),
			appsLayoutHydrated: false,
			iosLayoutCorrupted: false,
			dockPinnedCorrupted: false,
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('pins and unpins macOS dock apps, persists order, and never unpins finder', () => {
		useAppsStore.getState().hydrateAppsLayout();
		useAppsStore.getState().pinAppToDock('terminal');
		expect(useAppsStore.getState().dockPinnedIds).toContain('terminal');

		// Cannot pin iOS-only or unknown apps.
		useAppsStore.getState().pinAppToDock('files');
		useAppsStore.getState().pinAppToDock('unknown-app');
		expect(useAppsStore.getState().dockPinnedIds).not.toContain('files');
		expect(useAppsStore.getState().dockPinnedIds).not.toContain('unknown-app');

		// Unpinning finder is forbidden; unpinning safari succeeds.
		useAppsStore.getState().unpinAppFromDock('finder');
		expect(useAppsStore.getState().dockPinnedIds).toContain('finder');
		useAppsStore.getState().unpinAppFromDock('safari');
		expect(useAppsStore.getState().dockPinnedIds).not.toContain('safari');

		const saved = window.localStorage.getItem(DOCK_PINNED_STORAGE_KEY);
		expect(saved).not.toBeNull();
		const expectedOrder = [...useAppsStore.getState().dockPinnedIds];

		// Rehydrate onto clean defaults and confirm order matches.
		useAppsStore.setState({
			dockPinnedIds: buildDefaultDockPinnedIds(),
			appsLayoutHydrated: false,
		});
		useAppsStore.getState().hydrateAppsLayout();
		expect(useAppsStore.getState().dockPinnedIds).toEqual(expectedOrder);
	});

	it('persists and rehydrates iOS home screen positions', () => {
		useAppsStore.setState({
			iosAppPositions: {
				safari: 100,
				music: 101,
				messages: 102,
				phone: 103,
				mail: 0,
				maps: 1,
				photos: 2,
				calendar: 3,
				notes: 4,
				settings: 5,
				calculator: 6,
				clock: 7,
				camera: 8,
				files: 9,
			},
			appsLayoutHydrated: true,
			iosLayoutCorrupted: false,
		});

		useAppsStore.getState().reorderIosApps(0, 2);
		expect(useAppsStore.getState().iosAppPositions.mail).toBe(2);
		expect(window.localStorage.getItem(IOS_LAYOUT_STORAGE_KEY)).not.toBeNull();

		useAppsStore.setState({
			iosAppPositions: { mail: 0, maps: 1, photos: 2 },
			appsLayoutHydrated: false,
		});
		useAppsStore.getState().hydrateAppsLayout();
		expect(useAppsStore.getState().iosAppPositions.mail).toBe(2);
		expect(useAppsStore.getState().iosLayoutCorrupted).toBe(false);
	});

	it('locks corrupted iOS layout and dock pinned payloads without overwriting them', () => {
		const badIos = '{"mail":0,"maps":0}';
		const badDock = '[123,null]';
		window.localStorage.setItem(IOS_LAYOUT_STORAGE_KEY, badIos);
		window.localStorage.setItem(DOCK_PINNED_STORAGE_KEY, badDock);

		useAppsStore.getState().hydrateAppsLayout();
		expect(useAppsStore.getState().iosLayoutCorrupted).toBe(true);
		expect(useAppsStore.getState().dockPinnedCorrupted).toBe(true);

		useAppsStore.getState().pinAppToDock('terminal');
		useAppsStore.getState().reorderIosApps(0, 1);
		expect(window.localStorage.getItem(IOS_LAYOUT_STORAGE_KEY)).toBe(badIos);
		expect(window.localStorage.getItem(DOCK_PINNED_STORAGE_KEY)).toBe(badDock);
	});
});
