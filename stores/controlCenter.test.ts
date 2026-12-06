import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CONTROL_CENTER_STORAGE_KEY, useControlCenterStore } from './controlCenter';

function installMemoryStorage() {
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

describe('controlCenter persistence & data integrity', () => {
	beforeEach(() => {
		installMemoryStorage();
		useControlCenterStore.setState({
			isOpen: false,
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
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('persists toggles and clamped slider values and hydrates them back', () => {
		const store = useControlCenterStore.getState();
		store.hydrateControlCenter();
		store.toggleWifi();
		store.toggleBluetooth();
		store.toggleAirdrop();
		store.toggleFocusMode();
		store.toggleLowPowerMode();
		store.setBrightness(140);
		store.setVolume(-10);

		const raw = window.localStorage.getItem(CONTROL_CENTER_STORAGE_KEY);
		expect(raw).not.toBeNull();
		expect(JSON.parse(raw ?? '{}')).toEqual({
			wifi: false,
			bluetooth: false,
			airdrop: false,
			focusMode: true,
			brightness: 100,
			volume: 0,
			lowPowerMode: true,
		});

		// Reset in-memory state and re-hydrate from storage.
		useControlCenterStore.setState({
			wifi: true,
			bluetooth: true,
			airdrop: true,
			focusMode: false,
			activeFocus: null,
			brightness: 85,
			volume: 65,
			lowPowerMode: false,
			hydrated: false,
			storageCorrupted: false,
		});
		useControlCenterStore.getState().hydrateControlCenter();

		expect(useControlCenterStore.getState()).toMatchObject({
			wifi: false,
			bluetooth: false,
			airdrop: false,
			focusMode: true,
			activeFocus: 'Do Not Disturb',
			brightness: 100,
			volume: 0,
			lowPowerMode: true,
			storageCorrupted: false,
		});
	});

	it('clamps hydrated out-of-range numbers and ignores non-finite slider updates', () => {
		window.localStorage.setItem(
			CONTROL_CENTER_STORAGE_KEY,
			JSON.stringify({
				wifi: true,
				bluetooth: false,
				airdrop: true,
				focusMode: false,
				brightness: 250,
				volume: -25,
				lowPowerMode: true,
			})
		);

		useControlCenterStore.getState().hydrateControlCenter();
		expect(useControlCenterStore.getState()).toMatchObject({
			brightness: 100,
			volume: 0,
			bluetooth: false,
			lowPowerMode: true,
			storageCorrupted: false,
		});

		useControlCenterStore.getState().setBrightness(Number.NaN);
		useControlCenterStore.getState().setVolume(Number.POSITIVE_INFINITY);
		expect(useControlCenterStore.getState().brightness).toBe(100);
		expect(useControlCenterStore.getState().volume).toBe(0);
	});

	it('locks persistence and leaves invalid payloads untouched on corruption', () => {
		const corruptPayload = '{broken-json';
		window.localStorage.setItem(CONTROL_CENTER_STORAGE_KEY, corruptPayload);

		useControlCenterStore.getState().hydrateControlCenter();
		expect(useControlCenterStore.getState().storageCorrupted).toBe(true);
		expect(useControlCenterStore.getState().wifi).toBe(true);

		// Subsequent toggles update UI state in memory but NEVER overwrite the corrupted payload.
		useControlCenterStore.getState().toggleWifi();
		useControlCenterStore.getState().setBrightness(42);
		expect(useControlCenterStore.getState().wifi).toBe(false);
		expect(useControlCenterStore.getState().brightness).toBe(42);
		expect(window.localStorage.getItem(CONTROL_CENTER_STORAGE_KEY)).toBe(corruptPayload);
	});

	it('rejects schema-invalid payloads without overwriting them even before hydration', () => {
		const badSchema = JSON.stringify({ wifi: 'yes', brightness: 'loud' });
		window.localStorage.setItem(CONTROL_CENTER_STORAGE_KEY, badSchema);

		useControlCenterStore.getState().toggleWifi();
		expect(useControlCenterStore.getState().storageCorrupted).toBe(true);
		expect(window.localStorage.getItem(CONTROL_CENTER_STORAGE_KEY)).toBe(badSchema);
	});
});
