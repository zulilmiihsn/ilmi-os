import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useSettingsStore } from '../stores/settings';
import {
	NOTIFICATIONS_STORAGE_KEY,
	useNotificationsStore,
} from '../stores/notifications';
import { useControlCenterStore } from '../stores/controlCenter';
import { useAppsStore } from '../stores/apps';
import {
	CONTROL_CENTER_STORAGE_KEY,
	DOCK_PINNED_STORAGE_KEY,
	IOS_LAYOUT_STORAGE_KEY,
	SETTINGS_STORAGE_KEY,
	subscribeCrossTabSync,
} from './crossTabSync';

type StorageListener = (event: StorageEvent) => void;

function installMockWindow() {
	const store = new Map<string, string>();
	const listeners = new Set<StorageListener>();

	const mockStorage: Storage = {
		get length() {
			return store.size;
		},
		clear: () => store.clear(),
		getItem: (key: string) => (store.has(key) ? (store.get(key) ?? null) : null),
		key: (index: number) => Array.from(store.keys())[index] ?? null,
		removeItem: (key: string) => {
			store.delete(key);
		},
		setItem: (key: string, value: string) => {
			store.set(key, value);
		},
	};

	const mockWindow = {
		localStorage: mockStorage,
		addEventListener: (type: string, listener: StorageListener) => {
			if (type === 'storage') listeners.add(listener);
		},
		removeEventListener: (type: string, listener: StorageListener) => {
			if (type === 'storage') listeners.delete(listener);
		},
	};

	vi.stubGlobal('localStorage', mockStorage);
	vi.stubGlobal('window', mockWindow);

	const dispatchStorage = (key: string | null) => {
		const event = { key } as StorageEvent;
		for (const listener of listeners) {
			listener(event);
		}
	};

	return { store, listeners, dispatchStorage };
}

describe('crossTabSync', () => {
	let mock: ReturnType<typeof installMockWindow>;

	beforeEach(() => {
		mock = installMockWindow();
		useNotificationsStore.setState({ hydrated: true, notifications: [] });
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('rehydrates settings store on settings-storage event', () => {
		const rehydrateSpy = vi
			.spyOn(useSettingsStore.persist, 'rehydrate')
			.mockImplementation(() => undefined);

		const unsubscribe = subscribeCrossTabSync();
		mock.dispatchStorage(SETTINGS_STORAGE_KEY);

		expect(rehydrateSpy).toHaveBeenCalledTimes(1);
		unsubscribe();
		expect(mock.listeners.size).toBe(0);
	});

	it('rehydrates notifications store even after initial hydration', () => {
		const updated = [
			{
				id: 'notif-remote',
				appId: 'mail',
				appName: 'Mail',
				appIcon: '/media/Mail.webp',
				title: 'From Another Tab',
				message: 'Synced live',
				time: 'now',
				unread: true,
			},
		];
		localStorage.setItem(
			NOTIFICATIONS_STORAGE_KEY,
			JSON.stringify({ version: 1, data: updated })
		);

		const unsubscribe = subscribeCrossTabSync();
		mock.dispatchStorage(NOTIFICATIONS_STORAGE_KEY);

		expect(useNotificationsStore.getState().notifications).toEqual(updated);
		expect(useNotificationsStore.getState().hydrated).toBe(true);
		unsubscribe();
	});

	it('invokes hydrateControlCenter and optional hydrateAppsLayout when present', () => {
		const hydrateCC = vi.fn();
		const hydrateApps = vi.fn();
		const ccState = useControlCenterStore.getState();
		const appsState = useAppsStore.getState();

		const hadCC = Object.prototype.hasOwnProperty.call(ccState, 'hydrateControlCenter');
		const origCC: unknown = Reflect.get(ccState, 'hydrateControlCenter');
		const hadApps = Object.prototype.hasOwnProperty.call(appsState, 'hydrateAppsLayout');
		const origApps: unknown = Reflect.get(appsState, 'hydrateAppsLayout');

		Reflect.set(ccState, 'hydrateControlCenter', hydrateCC);
		Reflect.set(appsState, 'hydrateAppsLayout', hydrateApps);

		try {
			const unsubscribe = subscribeCrossTabSync();

			mock.dispatchStorage(CONTROL_CENTER_STORAGE_KEY);
			expect(hydrateCC).toHaveBeenCalledTimes(1);
			expect(hydrateApps).not.toHaveBeenCalled();

			mock.dispatchStorage(IOS_LAYOUT_STORAGE_KEY);
			expect(hydrateApps).toHaveBeenCalledTimes(1);

			mock.dispatchStorage(DOCK_PINNED_STORAGE_KEY);
			expect(hydrateApps).toHaveBeenCalledTimes(2);

			unsubscribe();
		} finally {
			if (hadCC) {
				Reflect.set(ccState, 'hydrateControlCenter', origCC);
			} else {
				Reflect.deleteProperty(ccState, 'hydrateControlCenter');
			}
			if (hadApps) {
				Reflect.set(appsState, 'hydrateAppsLayout', origApps);
			} else {
				Reflect.deleteProperty(appsState, 'hydrateAppsLayout');
			}
		}
	});

	it('rehydrates all stores when event.key is null (storage.clear)', () => {
		const rehydrateSpy = vi
			.spyOn(useSettingsStore.persist, 'rehydrate')
			.mockImplementation(() => undefined);
		const notifSpy = vi.spyOn(useNotificationsStore.getState(), 'hydrateNotifications');
		const hydrateCC = vi.fn();
		const hydrateApps = vi.fn();
		const ccState = useControlCenterStore.getState();
		const appsState = useAppsStore.getState();
		const hadCC = Object.prototype.hasOwnProperty.call(ccState, 'hydrateControlCenter');
		const origCC: unknown = Reflect.get(ccState, 'hydrateControlCenter');
		const hadApps = Object.prototype.hasOwnProperty.call(appsState, 'hydrateAppsLayout');
		const origApps: unknown = Reflect.get(appsState, 'hydrateAppsLayout');
		Reflect.set(ccState, 'hydrateControlCenter', hydrateCC);
		Reflect.set(appsState, 'hydrateAppsLayout', hydrateApps);

		try {
			const unsubscribe = subscribeCrossTabSync();
			mock.dispatchStorage(null);

			expect(rehydrateSpy).toHaveBeenCalledTimes(1);
			expect(notifSpy).toHaveBeenCalledTimes(1);
			expect(hydrateCC).toHaveBeenCalledTimes(1);
			expect(hydrateApps).toHaveBeenCalledTimes(1);
			unsubscribe();
		} finally {
			if (hadCC) {
				Reflect.set(ccState, 'hydrateControlCenter', origCC);
			} else {
				Reflect.deleteProperty(ccState, 'hydrateControlCenter');
			}
			if (hadApps) {
				Reflect.set(appsState, 'hydrateAppsLayout', origApps);
			} else {
				Reflect.deleteProperty(appsState, 'hydrateAppsLayout');
			}
		}
	});

	it('ignores unrelated storage keys and handles non-browser environments safely', () => {
		const rehydrateSpy = vi
			.spyOn(useSettingsStore.persist, 'rehydrate')
			.mockImplementation(() => undefined);

		const unsubscribe = subscribeCrossTabSync();
		mock.dispatchStorage('some-unrelated-key');
		expect(rehydrateSpy).not.toHaveBeenCalled();
		unsubscribe();

		vi.stubGlobal('window', undefined);
		const noop = subscribeCrossTabSync();
		expect(() => noop()).not.toThrow();
	});
});
