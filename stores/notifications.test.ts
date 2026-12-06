import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	NOTIFICATIONS_STORAGE_KEY,
	isValidNotificationList,
	useNotificationsStore,
} from './notifications';

describe('notifications store', () => {
	beforeEach(() => {
		const storage = new Map<string, string>();
		globalThis.localStorage = {
			getItem: (key: string) => (storage.has(key) ? (storage.get(key) ?? null) : null),
			setItem: (key: string, value: string) => storage.set(key, value),
			removeItem: (key: string) => storage.delete(key),
			clear: () => storage.clear(),
			key: (index: number) => Array.from(storage.keys())[index] ?? null,
			get length() {
				return storage.size;
			},
		} as unknown as Storage;
		(globalThis as unknown as { window: unknown }).window = globalThis;
		useNotificationsStore.setState({
			notifications: [],
			activeBanner: null,
			hydrated: false,
			lastSaveError: false,
		});
	});

	afterEach(() => {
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

	it('preserves corrupted notification payloads on hydrate', () => {
		const raw = JSON.stringify({
			version: 1,
			data: [{ id: '1', appId: 'mail', title: 'x', message: 'y', appIcon: 'javascript:alert(1)' }],
		});
		globalThis.localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, raw);
		useNotificationsStore.getState().hydrateNotifications();
		expect(useNotificationsStore.getState().hydrated).toBe(true);
		expect(globalThis.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY)).toBe(raw);
	});
});
