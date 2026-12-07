import { create } from 'zustand';
import type { AppMetadata } from '../types';
import { isIosApp, isMacosApp } from '../types';
import { IOS_LAYOUT } from '../constants';
import { computeOccupiedShift } from '../components/Mobile/HomeScreen/gridShift';

export const IOS_LAYOUT_STORAGE_KEY = 'ilmi:ios-layout:v1';
export const DOCK_PINNED_STORAGE_KEY = 'ilmi:dock-pinned:v1';

function getStorage(): Storage | null {
	if (typeof window === 'undefined') return null;
	try {
		const storage = window.localStorage;
		return storage ?? null;
	} catch {
		return null;
	}
}

function regionOf(pos: number): 'page0' | 'page1' | 'dock' {
	if (pos >= IOS_LAYOUT.DOCK_BASE) return 'dock';
	if (pos >= IOS_LAYOUT.PAGE1_BASE) return 'page1';
	return 'page0';
}

function regionBase(region: 'page0' | 'page1' | 'dock'): number {
	if (region === 'dock') return IOS_LAYOUT.DOCK_BASE;
	if (region === 'page1') return IOS_LAYOUT.PAGE1_BASE;
	return 0;
}

export const DOCK_START_POSITION = IOS_LAYOUT.DOCK_BASE;
const DEFAULT_DOCK_IDS = ['safari', 'music', 'messages', 'phone'];

/**
 * Single-window utility apps that quit automatically when their last window closes
 * (macOS AppKit `applicationShouldTerminateAfterLastWindowClosed`).
 * Document/core apps stay running in the Dock until explicitly quit.
 */
const SINGLE_WINDOW_AUTO_QUIT_APPS: ReadonlySet<string> = new Set([
	'settings',
	'calculator',
	'camera',
	'clock',
	'weather',
	'activity-monitor',
	'flappy',
]);

export function shouldTerminateAfterLastWindowClosed(appId: string): boolean {
	return SINGLE_WINDOW_AUTO_QUIT_APPS.has(appId);
}

const defaultApps: AppMetadata[] = [
	// Dock apps (standard macOS order)
	{
		id: 'finder',
		name: 'Finder',
		icon: '/media/Finder.svg',
		component: 'Finder',
		platform: 'macos',
		showInDock: true,
		showOnDesktop: false,
	},
	{
		id: 'safari',
		name: 'Safari',
		icon: '/media/Safari.webp',
		component: 'Safari',
		platform: 'both',
		showInDock: true,
		showOnDesktop: false,
	},
	{
		id: 'messages',
		name: 'Messages',
		icon: '/media/Message.webp',
		component: 'Messages',
		platform: 'both',
		showInDock: true,
		showOnDesktop: false,
	},
	{
		id: 'mail',
		name: 'Mail',
		icon: '/media/Mail.webp',
		component: 'Mail',
		platform: 'both',
		showInDock: true,
		showOnDesktop: false,
	},
	{
		id: 'maps',
		name: 'Maps',
		icon: '/media/Maps.webp',
		component: 'Maps',
		platform: 'both',
		showInDock: true,
		showOnDesktop: false,
	},
	{
		id: 'photos',
		name: 'Photos',
		icon: '/media/Gallery.webp',
		component: 'Photos',
		platform: 'both',
		showInDock: true,
		showOnDesktop: false,
	},
	{
		id: 'calendar',
		name: 'Calendar',
		icon: '/media/Calendar.webp',
		component: 'Calendar',
		platform: 'both',
		showInDock: true,
		showOnDesktop: false,
	},
	{
		id: 'notes',
		name: 'Notes',
		icon: '/media/Note.webp',
		component: 'Notes',
		platform: 'both',
		showInDock: true,
		showOnDesktop: false,
	},
	{
		id: 'music',
		name: 'Music',
		icon: '/media/Music.webp',
		component: 'Music',
		platform: 'both',
		showInDock: true,
		showOnDesktop: false,
	},
	{
		id: 'settings',
		name: 'Settings',
		macosName: 'System Settings',
		icon: '/media/Settings.webp',
		component: 'Settings',
		platform: 'both',
		showInDock: true,
		showOnDesktop: false,
	},

	// Desktop apps (utilities and others)
	{
		id: 'calculator',
		name: 'Calculator',
		icon: '/media/Calculator.svg',
		component: 'Calculator',
		platform: 'both',
		showInDock: false,
		showOnDesktop: true,
		defaultSize: { width: 340, height: 540 },
	},
	{
		id: 'clock',
		name: 'Clock',
		icon: '/media/Clock.webp',
		component: 'Clock',
		platform: 'both',
		showInDock: false,
		showOnDesktop: true,
	},
	{
		id: 'camera',
		name: 'Camera',
		macosName: 'Photo Booth',
		icon: '/media/Camera.webp',
		component: 'Camera',
		platform: 'both',
		showInDock: false,
		showOnDesktop: true,
		defaultSize: { width: 800, height: 590 },
	},
	{
		id: 'files',
		name: 'Files',
		icon: '/media/Files.webp',
		component: 'Files',
		platform: 'ios',
		showInDock: false,
		showOnDesktop: true,
	},
	{
		id: 'phone',
		name: 'Phone',
		icon: '/media/Call.webp',
		component: 'Phone',
		platform: 'both',
		showInDock: false,
		showOnDesktop: true,
		defaultSize: { width: 380, height: 600 },
	},
	{
		id: 'terminal',
		name: 'Terminal',
		icon: '/media/Terminal.svg',
		component: 'Terminal',
		platform: 'macos',
		showInDock: false,
		showOnDesktop: true,
	},
	{
		id: 'weather',
		name: 'Weather',
		icon: '/media/Weather.svg',
		component: 'Weather',
		platform: 'both',
		showInDock: false,
		showOnDesktop: true,
		defaultSize: { width: 840, height: 600 },
	},
	{
		id: 'reminders',
		name: 'Reminders',
		icon: '/media/Reminders.svg',
		component: 'Reminders',
		platform: 'both',
		showInDock: false,
		showOnDesktop: true,
		defaultSize: { width: 820, height: 580 },
	},
	{
		id: 'textedit',
		name: 'TextEdit',
		icon: '/media/TextEdit.svg',
		component: 'TextEdit',
		platform: 'macos',
		showInDock: false,
		showOnDesktop: true,
		defaultSize: { width: 780, height: 560 },
	},
	{
		id: 'activity-monitor',
		name: 'Activity Monitor',
		icon: '/media/ActivityMonitor.svg',
		component: 'ActivityMonitor',
		platform: 'macos',
		showInDock: false,
		showOnDesktop: true,
		defaultSize: { width: 860, height: 580 },
	},
	{
		id: 'contacts',
		name: 'Contacts',
		icon: '/media/Contacts.svg',
		component: 'Contacts',
		platform: 'both',
		showInDock: false,
		showOnDesktop: true,
		defaultSize: { width: 780, height: 560 },
	},
	{
		id: 'voicememos',
		name: 'Voice Memos',
		icon: '/media/VoiceMemos.svg',
		component: 'VoiceMemos',
		platform: 'both',
		showInDock: false,
		showOnDesktop: true,
		defaultSize: { width: 760, height: 540 },
	},
	{
		id: 'compass',
		name: 'Compass',
		icon: '/media/Compass.svg',
		component: 'Compass',
		platform: 'ios',
		showInDock: false,
		showOnDesktop: false,
	},
	{
		id: 'flappy',
		name: 'Flappy iLmi',
		icon: '/media/Flappy.svg',
		component: 'Flappy',
		platform: 'both',
		showInDock: false,
		showOnDesktop: true,
		defaultSize: { width: 780, height: 580 },
	},
];

function buildInitialPositions(apps: AppMetadata[]): Record<string, number> {
	const positions: Record<string, number> = {};
	let gridIndex = 0;
	for (const app of apps) {
		if (!isIosApp(app)) continue;
		const dockIndex = DEFAULT_DOCK_IDS.indexOf(app.id);
		if (dockIndex !== -1) {
			positions[app.id] = DOCK_START_POSITION + dockIndex;
		} else {
			positions[app.id] = gridIndex++;
		}
	}
	return positions;
}

export function buildDefaultDockPinnedIds(apps: AppMetadata[] = defaultApps): string[] {
	return apps.filter(app => isMacosApp(app) && app.showInDock).map(app => app.id);
}

function parsePersistedIosPositions(
	raw: string,
	apps: AppMetadata[]
): Record<string, number> | null {
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
		const entries = Object.entries(parsed as Record<string, unknown>);
		const seenPositions = new Set<number>();
		const knownIosApps = apps.filter(isIosApp);
		const knownIosIds = new Set(knownIosApps.map(app => app.id));
		const validated: Record<string, number> = {};

		for (const [id, pos] of entries) {
			if (typeof pos !== 'number' || !Number.isInteger(pos) || pos < 0) {
				return null;
			}
			if (seenPositions.has(pos)) {
				return null;
			}
			seenPositions.add(pos);
			if (knownIosIds.has(id)) {
				validated[id] = pos;
			}
		}

		// Ensure every known iOS app has a non-colliding slot.
		const usedPositions = new Set(Object.values(validated));
		let nextSlot = 0;
		for (const app of knownIosApps) {
			if (typeof validated[app.id] === 'number') continue;
			while (usedPositions.has(nextSlot)) nextSlot++;
			validated[app.id] = nextSlot;
			usedPositions.add(nextSlot);
		}

		return validated;
	} catch {
		return null;
	}
}

function parsePersistedDockPinnedIds(raw: string, apps: AppMetadata[]): string[] | null {
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return null;
		const knownMacosIds = new Set(apps.filter(isMacosApp).map(app => app.id));
		const result: string[] = [];
		const seen = new Set<string>();

		for (const item of parsed) {
			if (typeof item !== 'string' || item.trim().length === 0) return null;
			if (!knownMacosIds.has(item) || seen.has(item)) continue;
			seen.add(item);
			result.push(item);
		}

		if (knownMacosIds.has('finder') && !seen.has('finder')) {
			result.unshift('finder');
		}

		return result;
	} catch {
		return null;
	}
}

interface AppsStore {
	apps: AppMetadata[];
	/** Serializable list of running app ids (was Set). */
	runningApps: string[];
	/** Serializable appId -> grid position map (was Map). Single source of truth for layout. */
	iosAppPositions: Record<string, number>;
	/** Ordered list of macOS app ids pinned to the desktop Dock. */
	dockPinnedIds: string[];
	appsLayoutHydrated: boolean;
	iosLayoutCorrupted: boolean;
	dockPinnedCorrupted: boolean;
	getAppById: (id: string) => AppMetadata | undefined;
	launchApp: (id: string) => void;
	closeApp: (id: string) => void;
	isAppRunning: (id: string) => boolean;
	reorderIosApps: (fromIndex: number, toIndex: number) => void;
	pinAppToDock: (appId: string) => void;
	unpinAppFromDock: (appId: string) => void;
	hydrateAppsLayout: () => void;
}

function persistIosLayout(
	get: () => AppsStore,
	set: (partial: Partial<AppsStore>) => void
): boolean {
	const state = get();
	if (state.iosLayoutCorrupted) return false;
	const storage = getStorage();
	if (!storage) return false;

	if (!state.appsLayoutHydrated) {
		try {
			const existing = storage.getItem(IOS_LAYOUT_STORAGE_KEY);
			if (existing !== null && parsePersistedIosPositions(existing, state.apps) === null) {
				set({ iosLayoutCorrupted: true });
				return false;
			}
		} catch {
			return false;
		}
	}

	try {
		storage.setItem(IOS_LAYOUT_STORAGE_KEY, JSON.stringify(state.iosAppPositions));
		return true;
	} catch {
		return false;
	}
}

function persistDockPinned(
	get: () => AppsStore,
	set: (partial: Partial<AppsStore>) => void
): boolean {
	const state = get();
	if (state.dockPinnedCorrupted) return false;
	const storage = getStorage();
	if (!storage) return false;

	if (!state.appsLayoutHydrated) {
		try {
			const existing = storage.getItem(DOCK_PINNED_STORAGE_KEY);
			if (existing !== null && parsePersistedDockPinnedIds(existing, state.apps) === null) {
				set({ dockPinnedCorrupted: true });
				return false;
			}
		} catch {
			return false;
		}
	}

	try {
		storage.setItem(DOCK_PINNED_STORAGE_KEY, JSON.stringify(state.dockPinnedIds));
		return true;
	} catch {
		return false;
	}
}

export const useAppsStore = create<AppsStore>((set, get) => ({
	apps: defaultApps,
	runningApps: [],
	iosAppPositions: buildInitialPositions(defaultApps),
	dockPinnedIds: buildDefaultDockPinnedIds(defaultApps),
	appsLayoutHydrated: false,
	iosLayoutCorrupted: false,
	dockPinnedCorrupted: false,
	getAppById: (id: string) => {
		return get().apps.find(app => app.id === id);
	},
	launchApp: (id: string) => {
		set(state =>
			state.runningApps.includes(id) ? state : { runningApps: [...state.runningApps, id] }
		);
	},
	closeApp: (id: string) => {
		set(state => ({ runningApps: state.runningApps.filter(appId => appId !== id) }));
	},
	isAppRunning: (id: string) => {
		return get().runningApps.includes(id);
	},
	reorderIosApps: (fromIndex: number, toIndex: number) => {
		if (fromIndex === toIndex) return;
		let changed = false;
		set(state => {
			const entries = Object.entries(state.iosAppPositions);
			const fromEntry = entries.find(([, pos]) => pos === fromIndex);
			if (!fromEntry) return state;
			const [movingAppId] = fromEntry;
			const fromRegion = regionOf(fromIndex);
			const toRegion = regionOf(toIndex);

			const newPositions: Record<string, number> = { ...state.iosAppPositions };
			const occupiedByOther = new Map<number, string>();
			for (const [id, pos] of entries) {
				if (id !== movingAppId) occupiedByOther.set(pos, id);
			}

			const compactDockAfterRemoval = () => {
				if (fromRegion !== 'dock') return;
				for (const [id, pos] of entries) {
					if (id === movingAppId) continue;
					if (regionOf(pos) === 'dock' && pos > fromIndex) {
						newPositions[id] = Math.max(IOS_LAYOUT.DOCK_BASE, pos - 1);
					}
				}
			};

			if (toRegion === 'dock') {
				if (fromRegion === 'dock') {
					// Compact Dock reorder (arrayMove within dock).
					for (const [id, pos] of entries) {
						if (id === movingAppId || regionOf(pos) !== 'dock') continue;
						if (fromIndex < toIndex && pos > fromIndex && pos <= toIndex) {
							newPositions[id] = pos - 1;
						} else if (fromIndex > toIndex && pos < fromIndex && pos >= toIndex) {
							newPositions[id] = pos + 1;
						}
					}
					newPositions[movingAppId] = toIndex;
				} else {
					// Page -> Dock: insert into dock; leave vacated page slot empty.
					for (const [id, pos] of entries) {
						if (id === movingAppId) continue;
						if (regionOf(pos) === 'dock' && pos >= toIndex) {
							newPositions[id] = pos + 1;
						}
					}
					newPositions[movingAppId] = toIndex;
				}
				changed = true;
				return { iosAppPositions: newPositions };
			}

			// Destination is a home screen page (page0 or page1): iOS 18 free placement
			// using shared nearest-gap minimal displacement (matches live drag preview 1:1).
			const toBase = regionBase(toRegion);
			const toSize = toRegion === 'page1' ? IOS_LAYOUT.PAGE1_SIZE : IOS_LAYOUT.PAGE0_SIZE;
			const toLimit = toBase + toSize;
			if (toIndex < toBase || toIndex >= toLimit) return state;

			const occupiedSet = new Set<number>(occupiedByOther.keys());
			const shift = computeOccupiedShift(
				occupiedSet,
				toIndex,
				toBase,
				toLimit,
				fromRegion === toRegion ? fromIndex : null
			);
			if (!shift) return state;

			for (const [oldPos, nextPos] of shift.moves) {
				const occupant = occupiedByOther.get(oldPos);
				if (occupant) {
					newPositions[occupant] = nextPos;
				}
			}
			compactDockAfterRemoval();
			newPositions[movingAppId] = toIndex;

			changed = true;
			return { iosAppPositions: newPositions };
		});
		if (changed) {
			persistIosLayout(get, set);
		}
	},
	pinAppToDock: (appId: string) => {
		const state = get();
		const target = state.apps.find(app => app.id === appId && isMacosApp(app));
		if (!target || state.dockPinnedIds.includes(appId)) return;
		set({ dockPinnedIds: [...state.dockPinnedIds, appId] });
		persistDockPinned(get, set);
	},
	unpinAppFromDock: (appId: string) => {
		if (appId === 'finder') return;
		const state = get();
		if (!state.dockPinnedIds.includes(appId)) return;
		set({ dockPinnedIds: state.dockPinnedIds.filter(id => id !== appId) });
		persistDockPinned(get, set);
	},
	hydrateAppsLayout: () => {
		const storage = getStorage();
		if (!storage) return;

		const { apps } = get();
		const nextPartial: Partial<AppsStore> = {
			appsLayoutHydrated: true,
		};

		try {
			const rawIos = storage.getItem(IOS_LAYOUT_STORAGE_KEY);
			if (rawIos === null) {
				nextPartial.iosLayoutCorrupted = false;
			} else {
				const parsedIos = parsePersistedIosPositions(rawIos, apps);
				if (parsedIos) {
					nextPartial.iosAppPositions = parsedIos;
					nextPartial.iosLayoutCorrupted = false;
				} else {
					nextPartial.iosLayoutCorrupted = true;
				}
			}
		} catch {
			// Ignore storage denial
		}

		try {
			const rawDock = storage.getItem(DOCK_PINNED_STORAGE_KEY);
			if (rawDock === null) {
				nextPartial.dockPinnedCorrupted = false;
			} else {
				const parsedDock = parsePersistedDockPinnedIds(rawDock, apps);
				if (parsedDock) {
					nextPartial.dockPinnedIds = parsedDock;
					nextPartial.dockPinnedCorrupted = false;
				} else {
					nextPartial.dockPinnedCorrupted = true;
				}
			}
		} catch {
			// Ignore storage denial
		}

		set(nextPartial);
	},
}));

// Selector functions for computed values
export const selectIosApps = (state: AppsStore) => state.apps.filter(isIosApp);
