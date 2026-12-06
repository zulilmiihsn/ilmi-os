import { useSettingsStore } from '../stores/settings';
import {
	NOTIFICATIONS_STORAGE_KEY,
	useNotificationsStore,
} from '../stores/notifications';
import { useControlCenterStore } from '../stores/controlCenter';
import { useAppsStore } from '../stores/apps';

export const SETTINGS_STORAGE_KEY = 'settings-storage';
export const CONTROL_CENTER_STORAGE_KEY = 'ilmi:control-center:v1';
export const IOS_LAYOUT_STORAGE_KEY = 'ilmi:ios-layout:v1';
export const DOCK_PINNED_STORAGE_KEY = 'ilmi:dock-pinned:v1';

function invokeOptionalHydrator(target: object, methodName: string): void {
	const candidate: unknown = Reflect.get(target, methodName);
	if (typeof candidate === 'function') {
		(candidate as () => void).call(target);
	}
}

/**
 * Rehydrate relevant Zustand stores when another browser tab updates or clears localStorage.
 */
export function syncCrossTabStorageKey(key: string | null): void {
	if (key === null || key === SETTINGS_STORAGE_KEY) {
		try {
			void useSettingsStore.persist.rehydrate();
		} catch {
			// Ignore storage errors during cross-tab rehydration.
		}
	}

	if (key === null || key === NOTIFICATIONS_STORAGE_KEY) {
		try {
			if (useNotificationsStore.getState().hydrated) {
				useNotificationsStore.setState({ hydrated: false });
			}
			useNotificationsStore.getState().hydrateNotifications();
		} catch {
			// Ignore storage errors during cross-tab rehydration.
		}
	}

	if (key === null || key === CONTROL_CENTER_STORAGE_KEY) {
		try {
			invokeOptionalHydrator(useControlCenterStore.getState(), 'hydrateControlCenter');
		} catch {
			// Ignore storage errors during cross-tab rehydration.
		}
	}

	if (key === null || key === IOS_LAYOUT_STORAGE_KEY || key === DOCK_PINNED_STORAGE_KEY) {
		try {
			invokeOptionalHydrator(useAppsStore.getState(), 'hydrateAppsLayout');
		} catch {
			// Ignore storage errors during cross-tab rehydration.
		}
	}
}

/**
 * Subscribe to native cross-tab `storage` events so OS settings, notifications,
 * Control Center state, and app layout stay live-synced across open tabs.
 */
export function subscribeCrossTabSync(): () => void {
	if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
		return () => {};
	}

	const onStorage = (event: StorageEvent) => {
		syncCrossTabStorageKey(event.key);
	};

	window.addEventListener('storage', onStorage);
	return () => {
		window.removeEventListener('storage', onStorage);
	};
}
