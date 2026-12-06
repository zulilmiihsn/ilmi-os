import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	REMINDERS_STORAGE_KEY,
	addReminder,
	createDefaultRemindersData,
	loadRemindersResult,
	saveReminders,
} from '../components/Apps/Reminders/remindersStorage';
import { useNotificationsStore } from '../stores/notifications';
import { processDueReminders } from './remindersScheduler';

function createMemoryStorage(): Storage {
	const store = new Map<string, string>();
	return {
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
}

describe('remindersScheduler', () => {
	let originalWindow: typeof globalThis.window;

	beforeEach(() => {
		originalWindow = globalThis.window;
		const storage = createMemoryStorage();
		Object.defineProperty(globalThis, 'window', {
			configurable: true,
			value: {
				localStorage: storage,
				dispatchEvent: vi.fn(),
			},
		});
		useNotificationsStore.setState({
			notifications: [],
			activeBanner: null,
			hydrated: true,
			lastSaveError: false,
		});
	});

	afterEach(() => {
		Object.defineProperty(globalThis, 'window', {
			configurable: true,
			value: originalWindow,
		});
	});

	it('fires an OS notification once when a scheduled reminder reaches its due date and time', () => {
		const base = createDefaultRemindersData('2026-11-27');
		const added = addReminder(
			base,
			{
				listId: 'list-personal',
				title: 'Take medication',
				notes: 'After breakfast',
				dueDate: '2026-11-27',
				dueTime: '09:30',
			},
			new Date(2026, 10, 27, 9, 0, 0)
		);
		expect(added).not.toBeNull();
		if (!added) return;
		saveReminders(added.data);

		// Before 09:30 -> does not fire yet.
		expect(processDueReminders(new Date(2026, 10, 27, 9, 29, 0))).toHaveLength(0);
		expect(useNotificationsStore.getState().notifications).toHaveLength(0);

		// At 09:30 -> fires notification and marks notifiedAt.
		const fired = processDueReminders(new Date(2026, 10, 27, 9, 30, 5));
		expect(fired).toHaveLength(1);
		expect(fired[0]?.title).toBe('Take medication');

		const notifState = useNotificationsStore.getState();
		expect(notifState.notifications).toHaveLength(1);
		expect(notifState.notifications[0]?.appId).toBe('reminders');
		expect(notifState.notifications[0]?.title).toBe('Take medication');
		expect(notifState.notifications[0]?.message).toContain('9:30 AM');
		expect(notifState.activeBanner?.title).toBe('Take medication');

		// Calling again immediately does not double-notify.
		expect(processDueReminders(new Date(2026, 10, 27, 9, 31, 0))).toHaveLength(0);
		expect(useNotificationsStore.getState().notifications).toHaveLength(1);

		const reloaded = loadRemindersResult('2026-11-27');
		const savedItem = reloaded.data.reminders.find(r => r.title === 'Take medication');
		expect(savedItem?.notifiedAt).not.toBeNull();
	});

	it('never overwrites corrupted storage', () => {
		window.localStorage.setItem(REMINDERS_STORAGE_KEY, '{corrupt');
		expect(processDueReminders(new Date(2026, 10, 27, 12, 0, 0))).toHaveLength(0);
		expect(window.localStorage.getItem(REMINDERS_STORAGE_KEY)).toBe('{corrupt');
	});
});
