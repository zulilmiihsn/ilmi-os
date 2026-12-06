import { create } from 'zustand';

export const CONTROL_CENTER_STORAGE_KEY = 'ilmi:control-center:v1';

export interface PersistedControlCenterState {
	wifi: boolean;
	bluetooth: boolean;
	airdrop: boolean;
	focusMode: boolean;
	brightness: number;
	volume: number;
	lowPowerMode: boolean;
}

interface ControlCenterStore {
	isOpen: boolean;
	open: () => void;
	close: () => void;
	toggle: () => void;

	// Mobile & Desktop Quick Controls
	wifi: boolean;
	bluetooth: boolean;
	cellular: boolean;
	airdrop: boolean;
	airplaneMode: boolean;
	flashlight: boolean;
	lowPowerMode: boolean;
	orientationLock: boolean;
	silentMode: boolean;
	focusMode: boolean;
	activeFocus: 'Do Not Disturb' | 'Work' | 'Personal' | 'Sleep' | null;
	brightness: number;
	volume: number;

	// Persistence integrity state
	hydrated: boolean;
	storageCorrupted: boolean;
	hydrateControlCenter: () => void;

	toggleWifi: () => void;
	toggleBluetooth: () => void;
	toggleCellular: () => void;
	toggleAirdrop: () => void;
	toggleAirplaneMode: () => void;
	toggleFlashlight: () => void;
	toggleLowPowerMode: () => void;
	toggleOrientationLock: () => void;
	toggleSilentMode: () => void;
	toggleFocusMode: () => void;
	setActiveFocus: (focus: 'Do Not Disturb' | 'Work' | 'Personal' | 'Sleep' | null) => void;
	setBrightness: (val: number) => void;
	setVolume: (val: number) => void;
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

function clampPercent(value: number): number {
	return Math.min(100, Math.max(0, Math.round(value)));
}

function parsePersistedControlCenter(raw: string): PersistedControlCenterState | null {
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
		const obj = parsed as Record<string, unknown>;
		if (
			typeof obj.wifi !== 'boolean' ||
			typeof obj.bluetooth !== 'boolean' ||
			typeof obj.airdrop !== 'boolean' ||
			typeof obj.focusMode !== 'boolean' ||
			typeof obj.lowPowerMode !== 'boolean' ||
			typeof obj.brightness !== 'number' ||
			!Number.isFinite(obj.brightness) ||
			typeof obj.volume !== 'number' ||
			!Number.isFinite(obj.volume)
		) {
			return null;
		}
		return {
			wifi: obj.wifi,
			bluetooth: obj.bluetooth,
			airdrop: obj.airdrop,
			focusMode: obj.focusMode,
			brightness: clampPercent(obj.brightness),
			volume: clampPercent(obj.volume),
			lowPowerMode: obj.lowPowerMode,
		};
	} catch {
		return null;
	}
}

function toPersistedSnapshot(state: ControlCenterStore): PersistedControlCenterState {
	return {
		wifi: state.wifi,
		bluetooth: state.bluetooth,
		airdrop: state.airdrop,
		focusMode: state.focusMode,
		brightness: clampPercent(state.brightness),
		volume: clampPercent(state.volume),
		lowPowerMode: state.lowPowerMode,
	};
}

function persistControlCenter(
	get: () => ControlCenterStore,
	set: (partial: Partial<ControlCenterStore>) => void
): boolean {
	const state = get();
	if (state.storageCorrupted) return false;
	const storage = getStorage();
	if (!storage) return false;

	if (!state.hydrated) {
		try {
			const existing = storage.getItem(CONTROL_CENTER_STORAGE_KEY);
			if (existing !== null && parsePersistedControlCenter(existing) === null) {
				set({ storageCorrupted: true });
				return false;
			}
		} catch {
			return false;
		}
	}

	try {
		storage.setItem(CONTROL_CENTER_STORAGE_KEY, JSON.stringify(toPersistedSnapshot(state)));
		return true;
	} catch {
		return false;
	}
}

export const useControlCenterStore = create<ControlCenterStore>((set, get) => ({
	isOpen: false,
	open: () => set({ isOpen: true }),
	close: () => set({ isOpen: false }),
	toggle: () => set(state => ({ isOpen: !state.isOpen })),

	wifi: true,
	bluetooth: true,
	cellular: true,
	airdrop: true,
	airplaneMode: false,
	flashlight: false,
	lowPowerMode: false,
	orientationLock: true,
	silentMode: true,
	focusMode: false,
	activeFocus: null,
	brightness: 85,
	volume: 65,

	hydrated: false,
	storageCorrupted: false,
	hydrateControlCenter: () => {
		const storage = getStorage();
		if (!storage) return;

		let raw: string | null = null;
		try {
			raw = storage.getItem(CONTROL_CENTER_STORAGE_KEY);
		} catch {
			return;
		}

		if (raw === null) {
			set({ hydrated: true, storageCorrupted: false });
			return;
		}

		const parsed = parsePersistedControlCenter(raw);
		if (!parsed) {
			set({ hydrated: true, storageCorrupted: true });
			return;
		}

		set(state => ({
			...parsed,
			activeFocus: parsed.focusMode ? (state.activeFocus ?? 'Do Not Disturb') : null,
			hydrated: true,
			storageCorrupted: false,
		}));
	},

	toggleWifi: () => {
		set(state => ({ wifi: !state.wifi }));
		persistControlCenter(get, set);
	},
	toggleBluetooth: () => {
		set(state => ({ bluetooth: !state.bluetooth }));
		persistControlCenter(get, set);
	},
	toggleCellular: () => set(state => ({ cellular: !state.cellular })),
	toggleAirdrop: () => {
		set(state => ({ airdrop: !state.airdrop }));
		persistControlCenter(get, set);
	},
	toggleAirplaneMode: () => {
		set(state => ({
			airplaneMode: !state.airplaneMode,
			wifi: state.airplaneMode ? true : false,
			cellular: state.airplaneMode ? true : false,
		}));
		persistControlCenter(get, set);
	},
	toggleFlashlight: () => set(state => ({ flashlight: !state.flashlight })),
	toggleLowPowerMode: () => {
		set(state => ({ lowPowerMode: !state.lowPowerMode }));
		persistControlCenter(get, set);
	},
	toggleOrientationLock: () => set(state => ({ orientationLock: !state.orientationLock })),
	toggleSilentMode: () => set(state => ({ silentMode: !state.silentMode })),
	toggleFocusMode: () => {
		set(state => ({
			focusMode: !state.focusMode,
			activeFocus: !state.focusMode ? state.activeFocus || 'Do Not Disturb' : null,
		}));
		persistControlCenter(get, set);
	},
	setActiveFocus: focus => {
		set({
			activeFocus: focus,
			focusMode: Boolean(focus),
		});
		persistControlCenter(get, set);
	},
	setBrightness: brightness => {
		if (!Number.isFinite(brightness)) return;
		set({ brightness: clampPercent(brightness) });
		persistControlCenter(get, set);
	},
	setVolume: volume => {
		if (!Number.isFinite(volume)) return;
		set({ volume: clampPercent(volume) });
		persistControlCenter(get, set);
	},
}));
