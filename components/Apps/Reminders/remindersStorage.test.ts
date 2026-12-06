import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	REMINDERS_STORAGE_KEY,
	addReminder,
	addReminderList,
	clearCompletedReminders,
	createDefaultRemindersData,
	decodeRemindersData,
	deleteReminder,
	deleteReminderList,
	filterReminders,
	formatDueDateLabel,
	getListIncompleteCount,
	getSmartListCounts,
	getViewCompletedCount,
	isReminderOverdue,
	loadRemindersResult,
	saveReminders,
	toggleReminderCompleted,
	toggleReminderFlagged,
	updateReminder,
	type RemindersData,
} from './remindersStorage';

function installMemoryStorage() {
	const storage = new Map<string, string>();
	globalThis.localStorage = {
		getItem: (key: string) => storage.get(key) ?? null,
		setItem: (key: string, value: string) => {
			storage.set(key, value);
		},
		removeItem: (key: string) => {
			storage.delete(key);
		},
		clear: () => {
			storage.clear();
		},
		key: (index: number) => Array.from(storage.keys())[index] ?? null,
		get length() {
			return storage.size;
		},
	} as unknown as Storage;
	(globalThis as unknown as { window: unknown }).window = globalThis;
	return storage;
}

const FIXED_TODAY = '2026-11-27';

function createFixtureData(): RemindersData {
	return {
		lists: [
			{ id: 'list-personal', name: 'Personal', color: 'blue' },
			{ id: 'list-work', name: 'Work', color: 'orange' },
		],
		reminders: [
			{
				id: 'r-overdue',
				listId: 'list-work',
				title: 'Submit expense report',
				notes: 'Q4 travel receipts',
				dueDate: '2026-11-25',
				dueTime: null,
				priority: 'high',
				flagged: false,
				completed: false,
				completedAt: null,
				notifiedAt: null,
				createdAt: '2026-11-20T09:00:00.000Z',
			},
			{
				id: 'r-today',
				listId: 'list-personal',
				title: 'Pick up prescription',
				notes: '',
				dueDate: FIXED_TODAY,
				dueTime: null,
				priority: 'medium',
				flagged: true,
				completed: false,
				completedAt: null,
				notifiedAt: null,
				createdAt: '2026-11-27T08:00:00.000Z',
			},
			{
				id: 'r-future',
				listId: 'list-work',
				title: 'Quarterly roadmap review',
				notes: 'Share slide deck',
				dueDate: '2026-12-03',
				dueTime: null,
				priority: 'low',
				flagged: true,
				completed: false,
				completedAt: null,
				notifiedAt: null,
				createdAt: '2026-11-26T10:00:00.000Z',
			},
			{
				id: 'r-unscheduled',
				listId: 'list-personal',
				title: 'Organize desk cables',
				notes: 'Label chargers',
				dueDate: null,
				dueTime: null,
				priority: 'none',
				flagged: false,
				completed: false,
				completedAt: null,
				notifiedAt: null,
				createdAt: '2026-11-24T12:00:00.000Z',
			},
			{
				id: 'r-done',
				listId: 'list-work',
				title: 'Send release notes',
				notes: 'Published v1.4',
				dueDate: FIXED_TODAY,
				dueTime: null,
				priority: 'none',
				flagged: true,
				completed: true,
				completedAt: '2026-11-27T11:00:00.000Z',
				notifiedAt: null,
				createdAt: '2026-11-25T12:00:00.000Z',
			},
		],
	};
}

describe('remindersStorage', () => {
	beforeEach(() => {
		installMemoryStorage();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	describe('smart-list filtering and counts', () => {
		it('computes accurate counts for all smart lists and custom lists', () => {
			const data = createFixtureData();
			expect(getSmartListCounts(data.reminders, FIXED_TODAY)).toEqual({
				today: 2, // overdue + today
				scheduled: 3, // overdue + today + future (incomplete only)
				all: 4, // all incomplete
				flagged: 2, // today + future (incomplete only)
				completed: 1,
			});
			expect(getListIncompleteCount(data.reminders, 'list-personal')).toBe(2);
			expect(getListIncompleteCount(data.reminders, 'list-work')).toBe(2);

			expect(getViewCompletedCount(data.reminders, { type: 'list', id: 'list-work' }, '', FIXED_TODAY)).toBe(1);
			expect(getViewCompletedCount(data.reminders, { type: 'list', id: 'list-personal' }, '', FIXED_TODAY)).toBe(0);
			expect(getViewCompletedCount(data.reminders, { type: 'smart', id: 'today' }, '', FIXED_TODAY)).toBe(1);
			expect(getViewCompletedCount(data.reminders, { type: 'smart', id: 'flagged' }, '', FIXED_TODAY)).toBe(1);
			expect(getViewCompletedCount(data.reminders, { type: 'smart', id: 'all' }, '', FIXED_TODAY)).toBe(1);
			expect(getViewCompletedCount(data.reminders, { type: 'smart', id: 'today' }, 'release', FIXED_TODAY)).toBe(1);
			expect(getViewCompletedCount(data.reminders, { type: 'smart', id: 'today' }, 'dentist', FIXED_TODAY)).toBe(0);
		});

		it('filters today, scheduled, flagged, completed, all, and custom lists', () => {
			const { reminders } = createFixtureData();

			const todayIds = filterReminders(reminders, {
				view: { type: 'smart', id: 'today' },
				showCompleted: false,
				searchQuery: '',
				today: FIXED_TODAY,
			}).map(r => r.id);
			expect(todayIds).toEqual(['r-overdue', 'r-today']);

			const todayWithCompletedIds = filterReminders(reminders, {
				view: { type: 'smart', id: 'today' },
				showCompleted: true,
				searchQuery: '',
				today: FIXED_TODAY,
			}).map(r => r.id);
			expect(todayWithCompletedIds).toEqual(['r-overdue', 'r-today', 'r-done']);

			const scheduledIds = filterReminders(reminders, {
				view: { type: 'smart', id: 'scheduled' },
				showCompleted: false,
				searchQuery: '',
				today: FIXED_TODAY,
			}).map(r => r.id);
			expect(scheduledIds).toEqual(['r-overdue', 'r-today', 'r-future']);

			const flaggedIds = filterReminders(reminders, {
				view: { type: 'smart', id: 'flagged' },
				showCompleted: false,
				searchQuery: '',
				today: FIXED_TODAY,
			}).map(r => r.id);
			expect(flaggedIds).toEqual(['r-today', 'r-future']);

			const allIds = filterReminders(reminders, {
				view: { type: 'smart', id: 'all' },
				showCompleted: false,
				searchQuery: '',
				today: FIXED_TODAY,
			}).map(r => r.id);
			expect(allIds).toEqual(['r-overdue', 'r-today', 'r-future', 'r-unscheduled']);

			const completedIds = filterReminders(reminders, {
				view: { type: 'smart', id: 'completed' },
				showCompleted: false,
				searchQuery: '',
				today: FIXED_TODAY,
			}).map(r => r.id);
			expect(completedIds).toEqual(['r-done']);

			const personalIds = filterReminders(reminders, {
				view: { type: 'list', id: 'list-personal' },
				showCompleted: false,
				searchQuery: '',
				today: FIXED_TODAY,
			}).map(r => r.id);
			expect(personalIds).toEqual(['r-today', 'r-unscheduled']);
		});

		it('searches across title and notes and detects overdue dates', () => {
			const { reminders } = createFixtureData();
			const searchByNotes = filterReminders(reminders, {
				view: { type: 'smart', id: 'today' },
				showCompleted: false,
				searchQuery: 'chargers',
				today: FIXED_TODAY,
			});
			expect(searchByNotes.map(r => r.id)).toEqual(['r-unscheduled']);

			expect(isReminderOverdue('2026-11-26', false, FIXED_TODAY)).toBe(true);
			expect(isReminderOverdue('2026-11-26', true, FIXED_TODAY)).toBe(false);
			expect(isReminderOverdue(FIXED_TODAY, false, FIXED_TODAY)).toBe(false);
			expect(formatDueDateLabel(FIXED_TODAY, FIXED_TODAY)).toBe('Today');
			expect(formatDueDateLabel('2026-11-28', FIXED_TODAY)).toBe('Tomorrow');
			expect(formatDueDateLabel('2026-11-26', FIXED_TODAY)).toBe('Yesterday');
		});
	});

	describe('CRUD mutations and list management', () => {
		it('adds, toggles completion, flags, updates, and deletes reminders', () => {
			const initial = createFixtureData();
			const now = new Date('2026-11-27T14:00:00.000Z');

			expect(addReminder(initial, { listId: 'list-personal', title: '   ' }, now)).toBeNull();

			const added = addReminder(
				initial,
				{
					listId: 'list-personal',
					title: '  Buy winter gloves  ',
					notes: '  Waterproof  ',
					dueDate: '2026-11-29',
					priority: 'high',
					flagged: true,
				},
				now
			);
			expect(added).not.toBeNull();
			if (!added) return;

			expect(added.reminder.title).toBe('Buy winter gloves');
			expect(added.reminder.notes).toBe('Waterproof');
			expect(added.reminder.dueDate).toBe('2026-11-29');
			expect(added.reminder.flagged).toBe(true);
			expect(added.data.reminders).toHaveLength(initial.reminders.length + 1);

			const toggledDone = toggleReminderCompleted(added.data, added.reminder.id, now);
			const completedItem = toggledDone.reminders.find(r => r.id === added.reminder.id);
			expect(completedItem?.completed).toBe(true);
			expect(completedItem?.completedAt).toBe(now.toISOString());

			const toggledBack = toggleReminderCompleted(toggledDone, added.reminder.id, now);
			const reopenedItem = toggledBack.reminders.find(r => r.id === added.reminder.id);
			expect(reopenedItem?.completed).toBe(false);
			expect(reopenedItem?.completedAt).toBeNull();

			const unflagged = toggleReminderFlagged(toggledBack, added.reminder.id);
			expect(unflagged.reminders.find(r => r.id === added.reminder.id)?.flagged).toBe(false);

			const updated = updateReminder(unflagged, added.reminder.id, {
				title: 'Buy thermal gloves',
				notes: 'Size M',
				priority: 'low',
			});
			const editedItem = updated.reminders.find(r => r.id === added.reminder.id);
			expect(editedItem?.title).toBe('Buy thermal gloves');
			expect(editedItem?.notes).toBe('Size M');
			expect(editedItem?.priority).toBe('low');

			const deleted = deleteReminder(updated, added.reminder.id);
			expect(deleted.reminders.some(r => r.id === added.reminder.id)).toBe(false);

			const cleared = clearCompletedReminders(deleted);
			expect(cleared.reminders.some(r => r.completed)).toBe(false);
		});

		it('creates and deletes custom colored lists', () => {
			const initial = createFixtureData();
			expect(addReminderList(initial, { name: '   ', color: 'teal' })).toBeNull();

			const created = addReminderList(initial, { name: '  Reading  ', color: 'teal' });
			expect(created).not.toBeNull();
			if (!created) return;

			expect(created.list.name).toBe('Reading');
			expect(created.list.color).toBe('teal');
			expect(created.data.lists).toHaveLength(initial.lists.length + 1);

			const removed = deleteReminderList(created.data, 'list-work');
			expect(removed.lists.some(l => l.id === 'list-work')).toBe(false);
			expect(removed.reminders.some(r => r.listId === 'list-work')).toBe(false);
		});
	});

	describe('persistence, valid-empty, corrupted write lock, and storage failures', () => {
		it('distinguishes absent storage from valid-empty payloads', () => {
			const absent = loadRemindersResult(FIXED_TODAY);
			expect(absent.status).toBe('absent');
			expect(absent.data).toEqual(createDefaultRemindersData(FIXED_TODAY));

			const validEmpty: RemindersData = {
				lists: [{ id: 'list-personal', name: 'Personal', color: 'blue' }],
				reminders: [],
			};
			expect(saveReminders(validEmpty)).toBe(true);
			const reloaded = loadRemindersResult(FIXED_TODAY);
			expect(reloaded.status).toBe('ok');
			expect(reloaded.data).toEqual(validEmpty);
		});

		it('validates schema strictly and preserves invalid payloads untouched with write lock', () => {
			expect(decodeRemindersData(null)).toBeNull();
			expect(decodeRemindersData([])).toBeNull();
			expect(decodeRemindersData({ lists: [{ id: 'a', name: 'A', color: 'neon' }], reminders: [] })).toBeNull();
			expect(
				decodeRemindersData({
					lists: [{ id: 'a', name: 'A', color: 'blue' }],
					reminders: [
						{
							id: 'r1',
							listId: 'a',
							title: 'Bad date',
							notes: '',
							dueDate: '2026-02-31',
							priority: 'none',
							flagged: false,
							completed: false,
							completedAt: null,
							createdAt: '2026-11-27T00:00:00.000Z',
						},
					],
				})
			).toBeNull();

			const corruptRaw = '{not-valid-json';
			globalThis.localStorage.setItem(REMINDERS_STORAGE_KEY, corruptRaw);

			const loaded = loadRemindersResult(FIXED_TODAY);
			expect(loaded.status).toBe('invalid');
			expect(loaded.data).toEqual(createDefaultRemindersData(FIXED_TODAY));
			expect(globalThis.localStorage.getItem(REMINDERS_STORAGE_KEY)).toBe(corruptRaw);

			// Corrupted-storage write lock refuses to overwrite raw payload
			expect(saveReminders(loaded.data, { writeLocked: true })).toBe(false);
			expect(globalThis.localStorage.getItem(REMINDERS_STORAGE_KEY)).toBe(corruptRaw);
		});

		it('reports storage failures and unavailable storage without throwing', () => {
			vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation(() => {
				throw new DOMException('Quota exceeded', 'QuotaExceededError');
			});
			expect(saveReminders(createFixtureData())).toBe(false);

			vi.restoreAllMocks();
			const deniedWindow = {};
			Object.defineProperty(deniedWindow, 'localStorage', {
				get() {
					throw new DOMException('Denied', 'SecurityError');
				},
			});
			vi.stubGlobal('window', deniedWindow);

			const loaded = loadRemindersResult(FIXED_TODAY);
			expect(loaded.status).toBe('unavailable');
			expect(saveReminders(loaded.data)).toBe(false);
		});
	});
});
