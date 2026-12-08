import { create } from 'zustand';
import { generateId } from '../utils/id';
import { appStorage } from '../utils/storage';
import { useSettingsStore } from './settings';
import { useControlCenterStore } from './controlCenter';

export const NOTIFICATIONS_STORAGE_KEY = 'ilmi:notifications:v1';

export interface NotificationItem {
	id: string;
	appId: string;
	appName: string;
	appIcon: string;
	title: string;
	message: string;
	time: string;
	unread?: boolean;
}

interface NotificationsState {
	notifications: NotificationItem[];
	activeBanner: NotificationItem | null;
	hydrated: boolean;
	storageCorrupted: boolean;
	lastSaveError: boolean;
	hydrateNotifications: () => void;
	dismissNotification: (id: string) => boolean;
	clearAllNotifications: () => boolean;
	addNotification: (notification: Omit<NotificationItem, 'id'>) => boolean;
	dismissBanner: () => void;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
	{
		id: 'notif-1',
		appId: 'mail',
		appName: 'Mail',
		appIcon: '/media/Mail.webp',
		title: 'GitHub Notifications',
		message: '[zulilmiihsn/iLmi] Build #482 completed successfully on main branch.',
		time: '5m ago',
		unread: true,
	},
	{
		id: 'notif-2',
		appId: 'calendar',
		appName: 'Calendar',
		appIcon: '/media/Calendar.webp',
		title: 'Project Review & Architecture Sync',
		message: 'Meeting with Dev Team starts in 15 minutes via Google Meet.',
		time: '20m ago',
		unread: true,
	},
	{
		id: 'notif-3',
		appId: 'notes',
		appName: 'Notes',
		appIcon: '/media/Note.webp',
		title: 'Recent Note',
		message: 'iOS Design System checklist & fluid spring physics parameters updated.',
		time: '1h ago',
		unread: false,
	},
	{
		id: 'notif-4',
		appId: 'photos',
		appName: 'Photos',
		appIcon: '/media/Gallery.webp',
		title: 'Memories',
		message: 'Rediscover your favorite moments from this day last year.',
		time: '3h ago',
		unread: false,
	},
];

function isSafeAppIcon(value: unknown): value is string {
	if (typeof value !== 'string') return false;
	if (value.length === 0) return true;
	return value.startsWith('/') && !value.startsWith('//');
}

export function isValidNotificationList(val: unknown): val is NotificationItem[] {
	if (!Array.isArray(val)) return false;
	return val.every(item => {
		if (typeof item !== 'object' || item === null) return false;
		const record = item as Record<string, unknown>;
		return (
			typeof record.id === 'string' &&
			typeof record.appId === 'string' &&
			typeof record.appName === 'string' &&
			isSafeAppIcon(record.appIcon) &&
			typeof record.title === 'string' &&
			typeof record.message === 'string' &&
			typeof record.time === 'string' &&
			(record.unread === undefined || typeof record.unread === 'boolean')
		);
	});
}

let bannerTimer: ReturnType<typeof setTimeout> | null = null;

function persistNotifications(
	list: NotificationItem[],
	state: Pick<NotificationsState, 'hydrated' | 'storageCorrupted'>
): { saved: boolean; corrupted: boolean } {
	if (typeof window === 'undefined') return { saved: false, corrupted: state.storageCorrupted };
	if (state.storageCorrupted) return { saved: false, corrupted: true };

	if (!state.hydrated) {
		try {
			const existing = window.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
			if (existing !== null) {
				const stored = appStorage.load<unknown>(NOTIFICATIONS_STORAGE_KEY, null);
				if (!isValidNotificationList(stored)) {
					return { saved: false, corrupted: true };
				}
			}
		} catch {
			return { saved: false, corrupted: false };
		}
	}

	return {
		saved: appStorage.save(NOTIFICATIONS_STORAGE_KEY, list),
		corrupted: false,
	};
}

export const useNotificationsStore = create<NotificationsState>((set, get) => ({
	notifications: INITIAL_NOTIFICATIONS,
	activeBanner: null,
	hydrated: false,
	storageCorrupted: false,
	lastSaveError: false,

	hydrateNotifications: () => {
		if (get().hydrated || typeof window === 'undefined') return;
		let present = false;
		try {
			present = window.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY) !== null;
		} catch {
			present = false;
		}
		if (!present) {
			set({ hydrated: true, storageCorrupted: false });
			return;
		}
		const stored = appStorage.load<unknown>(NOTIFICATIONS_STORAGE_KEY, null);
		if (isValidNotificationList(stored)) {
			set({ notifications: stored, hydrated: true, storageCorrupted: false });
		} else {
			// Invalid payload: render defaults and lock writes without overwriting stored bytes
			set({ hydrated: true, storageCorrupted: true });
		}
	},

	dismissNotification: id => {
		let saved = false;
		set(state => {
			const next = state.notifications.filter(n => n.id !== id);
			const result = persistNotifications(next, state);
			saved = result.saved;
			return {
				notifications: next,
				activeBanner: state.activeBanner?.id === id ? null : state.activeBanner,
				storageCorrupted: result.corrupted,
				lastSaveError: !result.saved,
			};
		});
		return saved;
	},

	clearAllNotifications: () => {
		let saved = false;
		set(state => {
			const result = persistNotifications([], state);
			saved = result.saved;
			return {
				notifications: [],
				activeBanner: null,
				storageCorrupted: result.corrupted,
				lastSaveError: !result.saved,
			};
		});
		return saved;
	},

	addNotification: notif => {
		const item: NotificationItem = {
			...notif,
			id: generateId('notif'),
		};
		const notificationsEnabled = useSettingsStore.getState().notificationsEnabled;
		const focusActive = useControlCenterStore.getState().focusMode;
		const shouldShowBanner = notificationsEnabled && !focusActive;

		let saved = false;
		set(state => {
			const next = [item, ...state.notifications].slice(0, 30);
			const result = persistNotifications(next, state);
			saved = result.saved;
			return {
				notifications: next,
				activeBanner: shouldShowBanner ? item : state.activeBanner,
				storageCorrupted: result.corrupted,
				lastSaveError: !result.saved,
			};
		});

		if (shouldShowBanner) {
			if (bannerTimer) clearTimeout(bannerTimer);
			bannerTimer = setTimeout(() => {
				bannerTimer = null;
				set(state => (state.activeBanner?.id === item.id ? { activeBanner: null } : state));
			}, 4200);
		}
		return saved;
	},

	dismissBanner: () => {
		if (bannerTimer) {
			clearTimeout(bannerTimer);
			bannerTimer = null;
		}
		set({ activeBanner: null });
	},
}));
