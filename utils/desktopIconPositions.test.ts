import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	DESKTOP_GRID_STEP_X,
	DESKTOP_GRID_STEP_Y,
	DESKTOP_ICON_HEIGHT,
	DESKTOP_ICON_WIDTH,
	DESKTOP_MARGIN_BOTTOM,
	DESKTOP_MARGIN_LEFT,
	DESKTOP_MARGIN_RIGHT,
	DESKTOP_MARGIN_TOP,
	DESKTOP_POSITIONS_STORAGE_KEY,
	clampDesktopIconPosition,
	cleanUpDesktopPositions,
	computeDefaultDesktopPosition,
	loadDesktopPositionsResult,
	saveDesktopPositions,
	setDesktopIconPosition,
	snapDesktopIconToGrid,
} from './desktopIconPositions';

const VIEWPORT = { width: 1440, height: 900 };

function installMemoryStorage(): Storage {
	const store = new Map<string, string>();
	const storage: Storage = {
		get length() {
			return store.size;
		},
		clear: () => store.clear(),
		getItem: (key: string) => store.get(key) ?? null,
		key: (index: number) => Array.from(store.keys())[index] ?? null,
		removeItem: (key: string) => {
			store.delete(key);
		},
		setItem: (key: string, value: string) => {
			store.set(key, value);
		},
	};
	Object.defineProperty(globalThis, 'window', {
		configurable: true,
		value: {
			localStorage: storage,
			dispatchEvent: vi.fn(),
		},
	});
	return storage;
}

describe('desktopIconPositions', () => {
	let originalWindow: typeof globalThis.window;

	beforeEach(() => {
		originalWindow = globalThis.window;
		installMemoryStorage();
	});

	afterEach(() => {
		Object.defineProperty(globalThis, 'window', {
			configurable: true,
			value: originalWindow,
		});
	});

	it('lays out default icons top-to-bottom in the top-right macOS column', () => {
		const first = computeDefaultDesktopPosition(0, VIEWPORT);
		const second = computeDefaultDesktopPosition(1, VIEWPORT);
		expect(first.x).toBe(VIEWPORT.width - DESKTOP_MARGIN_RIGHT - DESKTOP_ICON_WIDTH);
		expect(first.y).toBe(DESKTOP_MARGIN_TOP);
		expect(second.x).toBe(first.x);
		expect(second.y).toBe(first.y + DESKTOP_GRID_STEP_Y);
	});

	it('clamps coordinates below menu bar and above dock', () => {
		const topLeft = clampDesktopIconPosition(-200, -100, VIEWPORT);
		expect(topLeft.x).toBe(DESKTOP_MARGIN_LEFT);
		expect(topLeft.y).toBe(DESKTOP_MARGIN_TOP);

		const bottomRight = clampDesktopIconPosition(9999, 9999, VIEWPORT);
		expect(bottomRight.x).toBe(VIEWPORT.width - DESKTOP_MARGIN_RIGHT - DESKTOP_ICON_WIDTH);
		expect(bottomRight.y).toBe(VIEWPORT.height - DESKTOP_MARGIN_BOTTOM - DESKTOP_ICON_HEIGHT);
	});

	it('snaps to grid and avoids occupied cells without overlapping', () => {
		const firstSlot = computeDefaultDesktopPosition(0, VIEWPORT);
		const snapped = snapDesktopIconToGrid(firstSlot.x + 4, firstSlot.y + 4, VIEWPORT, [firstSlot]);
		const dist = Math.hypot(snapped.x - firstSlot.x, snapped.y - firstSlot.y);
		expect(dist).toBeGreaterThanOrEqual(Math.min(DESKTOP_GRID_STEP_X, DESKTOP_GRID_STEP_Y) - 1);
	});

	it('persists positions, cleans up cleanly, and protects corrupted storage', () => {
		expect(loadDesktopPositionsResult().status).toBe('absent');

		expect(setDesktopIconPosition('icon-1', { x: 120, y: 240 })).toBe(true);
		const loaded = loadDesktopPositionsResult();
		expect(loaded.status).toBe('ok');
		expect(loaded.positions['icon-1']).toEqual({ x: 120, y: 240 });

		expect(cleanUpDesktopPositions()).toBe(true);
		expect(loadDesktopPositionsResult().positions).toEqual({});

		window.localStorage.setItem(DESKTOP_POSITIONS_STORAGE_KEY, '{corrupt');
		expect(loadDesktopPositionsResult().status).toBe('invalid');
		expect(saveDesktopPositions({ 'icon-1': { x: 20, y: 40 } }, { writeLocked: true })).toBe(false);
		expect(window.localStorage.getItem(DESKTOP_POSITIONS_STORAGE_KEY)).toBe('{corrupt');
	});
});
