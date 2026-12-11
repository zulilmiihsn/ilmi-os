import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { installMemoryStorage } from '@/utils/testStorage';
import {
	NOTIFICATIONS_STORAGE_KEY,
	isValidNotificationList,
	useNotificationsStore,
} from './notifications';

describe('notifications store', () => {
	let restoreStorage: (() => void) | null = null;

	beforeEach(() => {
		({ restore: restoreStorage } = installMemoryStorage());
		useNotificationsStore.setState({
			notifications: [],
			activeBanner: null,
			hydrated: false,
			storageCorrupted: false,
			lastSaveError: false,
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		restoreStorage?.();
		restoreStorage = null;
		vi.restoreAllMocks();
	});

	it('validates appName, appIcon, time, and rejects unsafe appIcon URLs', () => {
		const valid = {
			id: 'n1',
			appId: 'mail',
			appName: 'Mail',
			appIcon: '/media/Mail.webp',
			title: 'Hi',
			message: 'Body',
			time: '1m ago',
		};
		expect(isValidNotificationList([valid])).toBe(true);
		expect(isValidNotificationList([{ ...valid, appIcon: '' }])).toBe(true);

		expect(isValidNotificationList([{ ...valid, appName: 123 }])).toBe(false);
		expect(isValidNotificationList([{ ...valid, time: null }])).toBe(false);
		expect(isValidNotificationList([{ ...valid, appIcon: 'javascript:alert(1)' }])).toBe(false);
		expect(isValidNotificationList([{ ...valid, appIcon: 'https://evil.example/i.png' }])).toBe(
			false
		);
		expect(isValidNotificationList([{ ...valid, appIcon: '//evil.example/i.png' }])).toBe(false);
	});

	it('reports storage write failures via return value and lastSaveError', () => {
		expect(
			useNotificationsStore.getState().addNotification({
				appId: 'mail',
				appName: 'Mail',
				appIcon: '/media/Mail.webp',
				title: 'Saved',
				message: 'OK',
				time: 'now',
			})
		).toBe(true);
		expect(useNotificationsStore.getState().lastSaveError).toBe(false);

		vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation(() => {
			throw new DOMException('Quota reached', 'QuotaExceededError');
		});

		const added = useNotificationsStore.getState().addNotification({
			appId: 'mail',
			appName: 'Mail',
			appIcon: '/media/Mail.webp',
			title: 'Unsaved',
			message: 'Fail',
			time: 'now',
		});
		expect(added).toBe(false);
		expect(useNotificationsStore.getState().lastSaveError).toBe(true);

		const id = useNotificationsStore.getState().notifications[0]?.id ?? '';
		expect(useNotificationsStore.getState().dismissNotification(id)).toBe(false);
		expect(useNotificationsStore.getState().clearAllNotifications()).toBe(false);
	});

	it('preserves corrupted notification payloads on hydrate and refuses mutating writes', () => {
		const raw = JSON.stringify({
			version: 1,
			data: [{ id: '1', appId: 'mail', title: 'x', message: 'y', appIcon: 'javascript:alert(1)' }],
		});
		globalThis.localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, raw);
		useNotificationsStore.getState().hydrateNotifications();
		expect(useNotificationsStore.getState().hydrated).toBe(true);
		expect(useNotificationsStore.getState().storageCorrupted).toBe(true);
		expect(globalThis.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY)).toBe(raw);

		const added = useNotificationsStore.getState().addNotification({
			appId: 'mail',
			appName: 'Mail',
			appIcon: '/media/Mail.webp',
			title: 'Blocked',
			message: 'Should not overwrite corrupted bytes',
			time: 'now',
		});
		expect(added).toBe(false);
		expect(useNotificationsStore.getState().storageCorrupted).toBe(true);
		expect(useNotificationsStore.getState().lastSaveError).toBe(true);
		expect(globalThis.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY)).toBe(raw);

		const id = useNotificationsStore.getState().notifications[0]?.id ?? '';
		expect(useNotificationsStore.getState().dismissNotification(id)).toBe(false);
		expect(useNotificationsStore.getState().clearAllNotifications()).toBe(false);
		expect(globalThis.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY)).toBe(raw);
	});

	it('refuses mutating writes before hydrate when raw storage contains malformed JSON', () => {
		const raw = '{not-valid-json';
		globalThis.localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, raw);

		const added = useNotificationsStore.getState().addNotification({
			appId: 'mail',
			appName: 'Mail',
			appIcon: '/media/Mail.webp',
			title: 'Blocked',
			message: 'Pre-hydrate write lock',
			time: 'now',
		});
		expect(added).toBe(false);
		expect(useNotificationsStore.getState().storageCorrupted).toBe(true);
		expect(useNotificationsStore.getState().lastSaveError).toBe(true);
		expect(globalThis.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY)).toBe(raw);
	});

	it('triggers the first-visit welcome banner once when storage is absent and never replays after', () => {
		useNotificationsStore.setState({
			notifications: [
				{
					id: 'notif-welcome-messages',
					appId: 'messages',
					appName: 'Messages',
					appIcon: '/media/Message.webp',
					title: 'Zul Ilmi',
					message: 'halo hehe, welcome di iLmi-OS (iOS) — coba-coba aja dulu semuanya!',
					time: 'now',
					unread: true,
				},
			],
			activeBanner: null,
			hydrated: false,
			storageCorrupted: false,
			lastSaveError: false,
		});

		expect(useNotificationsStore.getState().triggerWelcomeBanner()).toBe(true);
		expect(useNotificationsStore.getState().activeBanner?.id).toBe('notif-welcome-messages');
		expect(globalThis.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY)).not.toBeNull();

		// Subsequent call sees persisted key and refuses to spam banner again
		useNotificationsStore.getState().dismissBanner();
		expect(useNotificationsStore.getState().triggerWelcomeBanner()).toBe(false);
		expect(useNotificationsStore.getState().activeBanner).toBeNull();
	});
});
