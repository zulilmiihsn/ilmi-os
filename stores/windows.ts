import { create } from 'zustand';
import { isMacosApp, type WindowState } from '../types';
import { WINDOW } from '../constants';
import { generateId } from '../utils/id';
import { shouldTerminateAfterLastWindowClosed, useAppsStore } from './apps';
import { useSettingsStore } from './settings';

export const WINDOWS_STORAGE_KEY = 'ilmi:windows:v1';

const MENUBAR_HEIGHT = 28;
const DEFAULT_VIEWPORT_WIDTH = 1440;
const DEFAULT_VIEWPORT_HEIGHT = 900;

type PersistedWindow = Omit<WindowState, 'originRect'>;

interface PersistedWindowsSnapshot {
	windows: PersistedWindow[];
	activeWindowId: string | null;
	nextZIndex: number;
}

interface WindowsStore {
	windows: WindowState[];
	activeWindowId: string | null;
	nextZIndex: number;
	hydrated: boolean;
	storageCorrupted: boolean;
	openWindow: (
		window: Omit<WindowState, 'id' | 'zIndex' | 'isFocused'> & {
			originRect?: { x: number; y: number; width: number; height: number };
		}
	) => string;
	closeWindow: (id: string) => void;
	focusWindow: (id: string) => void;
	minimizeWindow: (id: string) => void;
	maximizeWindow: (id: string) => void;
	updateWindow: (id: string, updates: Partial<WindowState>) => void;
	hydrateWindowsSession: () => void;
	clearWindowsSession: () => void;
}

function getStorage(): Storage | null {
	if (typeof window === 'undefined') return null;
	try {
		const storage = window.localStorage;
		return storage ?? null;
	} catch {
		return null;
	}
}

function getViewportBounds(): { width: number; height: number } {
	if (typeof window === 'undefined') {
		return { width: DEFAULT_VIEWPORT_WIDTH, height: DEFAULT_VIEWPORT_HEIGHT };
	}
	const width =
		Number.isFinite(window.innerWidth) && window.innerWidth > 0
			? window.innerWidth
			: DEFAULT_VIEWPORT_WIDTH;
	const height =
		Number.isFinite(window.innerHeight) && window.innerHeight > 0
			? window.innerHeight
			: DEFAULT_VIEWPORT_HEIGHT;
	return { width, height };
}

function clampWindowGeometry(win: PersistedWindow): PersistedWindow {
	const viewport = getViewportBounds();
	const maxWidth = Math.max(WINDOW.MIN_WIDTH, viewport.width);
	const maxHeight = Math.max(WINDOW.MIN_HEIGHT, viewport.height - MENUBAR_HEIGHT);
	const width = Math.round(Math.min(Math.max(win.width, WINDOW.MIN_WIDTH), maxWidth));
	const height = Math.round(Math.min(Math.max(win.height, WINDOW.MIN_HEIGHT), maxHeight));
	const maxX = Math.max(0, viewport.width - width);
	const maxY = Math.max(MENUBAR_HEIGHT, viewport.height - height);
	const x = Math.round(Math.min(Math.max(win.x, 0), maxX));
	const y = Math.round(Math.min(Math.max(win.y, MENUBAR_HEIGHT), maxY));
	return { ...win, x, y, width, height };
}

function parsePersistedWindow(value: unknown, fallbackZIndex: number): PersistedWindow | null {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
	const obj = value as Record<string, unknown>;
	if (
		typeof obj.id !== 'string' ||
		obj.id.trim().length === 0 ||
		typeof obj.appId !== 'string' ||
		obj.appId.trim().length === 0 ||
		typeof obj.title !== 'string' ||
		obj.title.trim().length === 0 ||
		typeof obj.x !== 'number' ||
		!Number.isFinite(obj.x) ||
		typeof obj.y !== 'number' ||
		!Number.isFinite(obj.y) ||
		typeof obj.width !== 'number' ||
		!Number.isFinite(obj.width) ||
		typeof obj.height !== 'number' ||
		!Number.isFinite(obj.height) ||
		typeof obj.isMaximized !== 'boolean' ||
		typeof obj.isMinimized !== 'boolean'
	) {
		return null;
	}

	const isFocused = typeof obj.isFocused === 'boolean' ? obj.isFocused : false;
	const zIndex =
		typeof obj.zIndex === 'number' && Number.isFinite(obj.zIndex) && obj.zIndex >= 0
			? Math.floor(obj.zIndex)
			: fallbackZIndex;

	return {
		id: obj.id,
		appId: obj.appId,
		title: obj.title.trim().slice(0, 120),
		x: obj.x,
		y: obj.y,
		width: obj.width,
		height: obj.height,
		isMaximized: obj.isMaximized,
		isMinimized: obj.isMinimized,
		isFocused,
		zIndex,
	};
}

function parsePersistedWindowsSnapshot(raw: string): PersistedWindowsSnapshot | null {
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
		const obj = parsed as Record<string, unknown>;
		if (!Array.isArray(obj.windows)) return null;

		const seenIds = new Set<string>();
		const windows: PersistedWindow[] = [];
		for (let i = 0; i < obj.windows.length; i++) {
			const win = parsePersistedWindow(obj.windows[i], WINDOW.Z_INDEX_START + i);
			if (!win) return null;
			if (seenIds.has(win.id)) continue;
			seenIds.add(win.id);
			windows.push(win);
		}

		const activeWindowId =
			typeof obj.activeWindowId === 'string' && seenIds.has(obj.activeWindowId)
				? obj.activeWindowId
				: null;

		const maxZ = windows.reduce((acc, w) => Math.max(acc, w.zIndex), WINDOW.Z_INDEX_START - 1);
		const rawNextZ =
			typeof obj.nextZIndex === 'number' && Number.isFinite(obj.nextZIndex)
				? Math.floor(obj.nextZIndex)
				: WINDOW.Z_INDEX_START;

		return {
			windows,
			activeWindowId,
			nextZIndex: Math.max(maxZ + 1, rawNextZ, WINDOW.Z_INDEX_START),
		};
	} catch {
		return null;
	}
}

function resolveNextActiveWindowId(windows: WindowState[]): string | null {
	let top: WindowState | null = null;
	for (const win of windows) {
		if (win.isMinimized) continue;
		if (!top || win.zIndex > top.zIndex) {
			top = win;
		}
	}
	return top ? top.id : null;
}

function persistWindowsSession(
	get: () => WindowsStore,
	set: (partial: Partial<WindowsStore>) => void
): boolean {
	if (!useSettingsStore.getState().reopenWindows) return false;
	const state = get();
	if (state.storageCorrupted) return false;

	const storage = getStorage();
	if (!storage) return false;

	if (!state.hydrated) {
		try {
			const existing = storage.getItem(WINDOWS_STORAGE_KEY);
			if (existing !== null && parsePersistedWindowsSnapshot(existing) === null) {
				set({ storageCorrupted: true });
				return false;
			}
		} catch {
			return false;
		}
	}

	const snapshot: PersistedWindowsSnapshot = {
		windows: state.windows.map(({ originRect: _originRect, ...rest }) => rest),
		activeWindowId: state.activeWindowId,
		nextZIndex: state.nextZIndex,
	};

	try {
		storage.setItem(WINDOWS_STORAGE_KEY, JSON.stringify(snapshot));
		return true;
	} catch {
		return false;
	}
}

export const useWindowsStore = create<WindowsStore>()((set, get) => ({
	windows: [],
	activeWindowId: null,
	nextZIndex: WINDOW.Z_INDEX_START,
	hydrated: false,
	storageCorrupted: false,
	openWindow: window => {
		const id = generateId('window');
		const zIndex = get().nextZIndex;
		const newWindow: WindowState = {
			...window,
			id,
			zIndex,
			isFocused: true,
		};

		set(state => ({
			windows: state.windows.map(w => ({ ...w, isFocused: false })).concat(newWindow),
			activeWindowId: id,
			nextZIndex: state.nextZIndex + 1,
		}));
		persistWindowsSession(get, set);

		return id;
	},
	closeWindow: (id: string) => {
		const closing = get().windows.find(w => w.id === id);
		let stillHasWindowForApp = false;
		set(state => {
			const remaining = state.windows.filter(w => w.id !== id);
			if (closing) {
				stillHasWindowForApp = remaining.some(w => w.appId === closing.appId);
			}
			const activeWindowId =
				state.activeWindowId === id ? resolveNextActiveWindowId(remaining) : state.activeWindowId;
			return {
				windows: remaining,
				activeWindowId,
			};
		});
		if (closing && !stillHasWindowForApp && shouldTerminateAfterLastWindowClosed(closing.appId)) {
			useAppsStore.getState().closeApp(closing.appId);
		}
		persistWindowsSession(get, set);
	},
	focusWindow: (id: string) => {
		const zIndex = get().nextZIndex;
		set(state => {
			const exists = state.windows.some(w => w.id === id);
			return {
				windows: state.windows.map(w => ({
					...w,
					isFocused: w.id === id,
					zIndex: w.id === id ? zIndex : w.zIndex,
				})),
				activeWindowId: exists ? id : state.activeWindowId,
				nextZIndex: state.nextZIndex + 1,
			};
		});
		persistWindowsSession(get, set);
	},
	minimizeWindow: (id: string) => {
		set(state => {
			const nextWindows = state.windows.map(w => (w.id === id ? { ...w, isMinimized: true } : w));
			const activeWindowId =
				state.activeWindowId === id
					? resolveNextActiveWindowId(nextWindows)
					: state.activeWindowId;
			return {
				windows: nextWindows,
				activeWindowId,
			};
		});
		persistWindowsSession(get, set);
	},
	maximizeWindow: (id: string) => {
		set(state => ({
			windows: state.windows.map(w => (w.id === id ? { ...w, isMaximized: !w.isMaximized } : w)),
		}));
		persistWindowsSession(get, set);
	},
	updateWindow: (id: string, updates: Partial<WindowState>) => {
		set(state => ({
			windows: state.windows.map(w => (w.id === id ? { ...w, ...updates } : w)),
		}));
		persistWindowsSession(get, set);
	},
	hydrateWindowsSession: () => {
		if (!useSettingsStore.getState().reopenWindows) return;
		if (get().windows.length > 0) return;

		const storage = getStorage();
		if (!storage) return;

		let raw: string | null = null;
		try {
			raw = storage.getItem(WINDOWS_STORAGE_KEY);
		} catch {
			return;
		}

		if (raw === null) {
			set({ hydrated: true, storageCorrupted: false });
			return;
		}

		const parsed = parsePersistedWindowsSnapshot(raw);
		if (!parsed) {
			set({ hydrated: true, storageCorrupted: true });
			return;
		}

		const appsStore = useAppsStore.getState();
		const knownMacosAppIds = new Set(appsStore.apps.filter(isMacosApp).map(app => app.id));
		const filtered = parsed.windows
			.filter(win => knownMacosAppIds.has(win.appId))
			.map(clampWindowGeometry);

		const restoredActiveId =
			parsed.activeWindowId && filtered.some(w => w.id === parsed.activeWindowId && !w.isMinimized)
				? parsed.activeWindowId
				: (filtered.find(w => w.isFocused && !w.isMinimized)?.id ??
					resolveNextActiveWindowId(filtered));

		const normalizedWindows: WindowState[] = filtered.map(win => ({
			...win,
			isFocused: restoredActiveId !== null && win.id === restoredActiveId,
		}));

		const maxZ = normalizedWindows.reduce(
			(acc, w) => Math.max(acc, w.zIndex),
			WINDOW.Z_INDEX_START - 1
		);
		const nextZIndex = Math.max(parsed.nextZIndex, maxZ + 1, WINDOW.Z_INDEX_START);

		set({
			windows: normalizedWindows,
			activeWindowId: restoredActiveId,
			nextZIndex,
			hydrated: true,
			storageCorrupted: false,
		});

		const restoredAppIds = new Set(normalizedWindows.map(w => w.appId));
		for (const appId of restoredAppIds) {
			appsStore.launchApp(appId);
		}
	},
	clearWindowsSession: () => {
		set({
			windows: [],
			activeWindowId: null,
			nextZIndex: WINDOW.Z_INDEX_START,
			storageCorrupted: false,
		});
		const storage = getStorage();
		if (!storage) return;
		try {
			storage.removeItem(WINDOWS_STORAGE_KEY);
		} catch {
			// Ignore storage denial during reset
		}
	},
}));
