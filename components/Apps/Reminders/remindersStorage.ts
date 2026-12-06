import { generateId } from '../../../utils/id';

export const REMINDERS_STORAGE_KEY = 'ilmi:reminders:v1';
export const REMINDERS_CHANGED_EVENT = 'ilmi:reminders-changed';

export const REMINDER_COLORS = [
	'blue',
	'red',
	'orange',
	'green',
	'teal',
	'pink',
	'indigo',
	'gray',
] as const;

export type ReminderColor = (typeof REMINDER_COLORS)[number];

export const REMINDER_PRIORITIES = ['none', 'low', 'medium', 'high'] as const;

export type ReminderPriority = (typeof REMINDER_PRIORITIES)[number];

export type SmartListId = 'today' | 'scheduled' | 'all' | 'flagged' | 'completed';

export type SelectedView =
	| { type: 'smart'; id: SmartListId }
	| { type: 'list'; id: string };

export interface ReminderList {
	id: string;
	name: string;
	color: ReminderColor;
}

export interface ReminderItem {
	id: string;
	listId: string;
	title: string;
	notes: string;
	dueDate: string | null;
	dueTime: string | null;
	priority: ReminderPriority;
	flagged: boolean;
	completed: boolean;
	completedAt: string | null;
	notifiedAt: string | null;
	createdAt: string;
}

export interface RemindersData {
	lists: ReminderList[];
	reminders: ReminderItem[];
}

export type RemindersLoadStatus = 'ok' | 'absent' | 'invalid' | 'unavailable';

export interface RemindersLoadResult {
	data: RemindersData;
	status: RemindersLoadStatus;
}

export interface SmartListCounts {
	today: number;
	scheduled: number;
	all: number;
	flagged: number;
	completed: number;
}

export interface NewReminderInput {
	listId: string;
	title: string;
	notes?: string;
	dueDate?: string | null;
	dueTime?: string | null;
	priority?: ReminderPriority;
	flagged?: boolean;
}

export interface ReminderUpdate {
	title?: string;
	notes?: string;
	dueDate?: string | null;
	dueTime?: string | null;
	priority?: ReminderPriority;
	flagged?: boolean;
	listId?: string;
}

export interface FilterRemindersOptions {
	view: SelectedView;
	showCompleted: boolean;
	searchQuery: string;
	today?: string;
}

export const REMINDER_COLOR_HEX: Record<ReminderColor, { light: string; dark: string; label: string }> = {
	blue: { light: '#007aff', dark: '#0a84ff', label: 'Blue' },
	red: { light: '#ff3b30', dark: '#ff453a', label: 'Red' },
	orange: { light: '#ff9500', dark: '#ff9f0a', label: 'Orange' },
	green: { light: '#34c759', dark: '#30d158', label: 'Green' },
	teal: { light: '#30b0c7', dark: '#40c8e0', label: 'Teal' },
	pink: { light: '#ff2d55', dark: '#ff375f', label: 'Pink' },
	indigo: { light: '#5856d6', dark: '#5e5ce6', label: 'Indigo' },
	gray: { light: '#636366', dark: '#8e8e93', label: 'Graphite' },
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const PRIORITY_WEIGHT: Record<ReminderPriority, number> = {
	high: 3,
	medium: 2,
	low: 1,
	none: 0,
};

export function formatLocalDate(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

export function getTodayDateString(now: Date = new Date()): string {
	return formatLocalDate(now);
}

export function addDaysToDateString(dateStr: string, days: number): string {
	const parsed = parseDateString(dateStr);
	if (!parsed) return dateStr;
	parsed.setDate(parsed.getDate() + days);
	return formatLocalDate(parsed);
}

export function parseDateString(value: string): Date | null {
	const match = DATE_RE.exec(value);
	if (!match) return null;
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const date = new Date(year, month - 1, day);
	if (
		date.getFullYear() !== year ||
		date.getMonth() !== month - 1 ||
		date.getDate() !== day
	) {
		return null;
	}
	return date;
}

export function isValidDateString(value: unknown): value is string {
	return typeof value === 'string' && parseDateString(value) !== null;
}

export function isValidTimeString(value: unknown): value is string {
	return typeof value === 'string' && TIME_RE.test(value);
}

export function formatDueTimeLabel(dueTime: string): string {
	const match = TIME_RE.exec(dueTime);
	if (!match) return dueTime;
	const hours24 = Number(match[1]);
	const minutes = match[2];
	const period = hours24 >= 12 ? 'PM' : 'AM';
	const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
	return `${hours12}:${minutes} ${period}`;
}

export function computeOffsetDateTime(
	minutesFromNow: number,
	now: Date = new Date()
): { dueDate: string; dueTime: string } {
	const target = new Date(now.getTime() + minutesFromNow * 60_000);
	const hh = String(target.getHours()).padStart(2, '0');
	const mm = String(target.getMinutes()).padStart(2, '0');
	return {
		dueDate: formatLocalDate(target),
		dueTime: `${hh}:${mm}`,
	};
}

export function getReminderDueTimestamp(
	dueDate: string | null,
	dueTime: string | null
): number | null {
	if (!dueDate || !dueTime) return null;
	const dateMatch = DATE_RE.exec(dueDate);
	const timeMatch = TIME_RE.exec(dueTime);
	if (!dateMatch || !timeMatch) return null;
	const date = new Date(
		Number(dateMatch[1]),
		Number(dateMatch[2]) - 1,
		Number(dateMatch[3]),
		Number(timeMatch[1]),
		Number(timeMatch[2]),
		0,
		0
	);
	return Number.isNaN(date.getTime()) ? null : date.getTime();
}

export function isReminderDueNow(
	reminder: ReminderItem,
	now: Date = new Date()
): boolean {
	if (reminder.completed || reminder.notifiedAt !== null) return false;
	const dueTs = getReminderDueTimestamp(reminder.dueDate, reminder.dueTime);
	if (dueTs === null) return false;
	return dueTs <= now.getTime();
}

export function isReminderOverdue(
	dueDate: string | null,
	completed: boolean,
	today: string = getTodayDateString(),
	dueTime: string | null = null,
	now: Date = new Date()
): boolean {
	if (completed || dueDate === null) return false;
	if (dueDate < today) return true;
	if (dueDate === today && dueTime !== null) {
		const dueTs = getReminderDueTimestamp(dueDate, dueTime);
		if (dueTs !== null) return dueTs < now.getTime();
	}
	return false;
}

export function isReminderDueTodayOrOverdue(
	dueDate: string | null,
	today: string = getTodayDateString()
): boolean {
	if (dueDate === null) return false;
	return dueDate <= today;
}

export function formatDueDateLabel(
	dueDate: string,
	today: string = getTodayDateString()
): string {
	if (dueDate === today) return 'Today';
	if (dueDate === addDaysToDateString(today, 1)) return 'Tomorrow';
	if (dueDate === addDaysToDateString(today, -1)) return 'Yesterday';
	const parsed = parseDateString(dueDate);
	const todayParsed = parseDateString(today);
	if (!parsed) return dueDate;
	const sameYear = todayParsed !== null && parsed.getFullYear() === todayParsed.getFullYear();
	return parsed.toLocaleDateString('en-US', {
		month: 'short',
		day: 'numeric',
		...(sameYear ? {} : { year: 'numeric' }),
	});
}

export function getPrioritySymbol(priority: ReminderPriority): string {
	switch (priority) {
		case 'low':
			return '!';
		case 'medium':
			return '!!';
		case 'high':
			return '!!!';
		case 'none':
			return '';
	}
}

export function createDefaultRemindersData(today: string = getTodayDateString()): RemindersData {
	const tomorrow = addDaysToDateString(today, 1);
	const inThreeDays = addDaysToDateString(today, 3);
	const yesterday = addDaysToDateString(today, -1);
	const createdAt = `${today}T09:00:00.000Z`;

	return {
		lists: [
			{ id: 'list-personal', name: 'Personal', color: 'blue' },
			{ id: 'list-work', name: 'Work', color: 'orange' },
			{ id: 'list-groceries', name: 'Groceries', color: 'green' },
		],
		reminders: [
			{
				id: 'rem-seed-1',
				listId: 'list-work',
				title: 'Review portfolio accessibility audit',
				notes: 'Verify focus traps and keyboard shortcuts across desktop apps',
				dueDate: today,
				dueTime: null,
				priority: 'high',
				flagged: true,
				completed: false,
				completedAt: null,
				notifiedAt: null,
				createdAt,
			},
			{
				id: 'rem-seed-2',
				listId: 'list-personal',
				title: 'Book dentist appointment',
				notes: 'Ask for morning slot next week',
				dueDate: today,
				dueTime: null,
				priority: 'low',
				flagged: false,
				completed: false,
				completedAt: null,
				notifiedAt: null,
				createdAt,
			},
			{
				id: 'rem-seed-3',
				listId: 'list-work',
				title: 'Prepare sprint demo notes',
				notes: 'Highlight cross-tab storage sync and responsive container queries',
				dueDate: tomorrow,
				dueTime: '10:00',
				priority: 'medium',
				flagged: true,
				completed: false,
				completedAt: null,
				notifiedAt: null,
				createdAt,
			},
			{
				id: 'rem-seed-4',
				listId: 'list-groceries',
				title: 'Coffee beans, oat milk, and sourdough',
				notes: 'Check local roaster before 6 PM',
				dueDate: inThreeDays,
				dueTime: null,
				priority: 'none',
				flagged: false,
				completed: false,
				completedAt: null,
				notifiedAt: null,
				createdAt,
			},
			{
				id: 'rem-seed-5',
				listId: 'list-personal',
				title: 'Renew domain registration',
				notes: 'Confirm auto-renew billing receipt',
				dueDate: yesterday,
				dueTime: null,
				priority: 'medium',
				flagged: false,
				completed: true,
				completedAt: `${yesterday}T16:30:00.000Z`,
				notifiedAt: null,
				createdAt,
			},
		],
	};
}

function isReminderColor(value: unknown): value is ReminderColor {
	return typeof value === 'string' && (REMINDER_COLORS as readonly string[]).includes(value);
}

function isReminderPriority(value: unknown): value is ReminderPriority {
	return (
		typeof value === 'string' && (REMINDER_PRIORITIES as readonly string[]).includes(value)
	);
}

function decodeReminderList(record: unknown): ReminderList | null {
	if (typeof record !== 'object' || record === null || Array.isArray(record)) return null;
	const item = record as Record<string, unknown>;
	if (typeof item.id !== 'string' || item.id.trim().length === 0) return null;
	if (typeof item.name !== 'string' || item.name.trim().length === 0) return null;
	if (!isReminderColor(item.color)) return null;
	return {
		id: item.id,
		name: item.name,
		color: item.color,
	};
}

function decodeReminderItem(record: unknown): ReminderItem | null {
	if (typeof record !== 'object' || record === null || Array.isArray(record)) return null;
	const item = record as Record<string, unknown>;
	if (typeof item.id !== 'string' || item.id.trim().length === 0) return null;
	if (typeof item.listId !== 'string' || item.listId.trim().length === 0) return null;
	if (typeof item.title !== 'string') return null;
	if (typeof item.notes !== 'string') return null;
	if (item.dueDate !== null && !isValidDateString(item.dueDate)) return null;
	const dueTimeRaw = item.dueTime === undefined ? null : item.dueTime;
	if (dueTimeRaw !== null && !isValidTimeString(dueTimeRaw)) return null;
	if (!isReminderPriority(item.priority)) return null;
	if (typeof item.flagged !== 'boolean') return null;
	if (typeof item.completed !== 'boolean') return null;
	if (item.completedAt !== null && typeof item.completedAt !== 'string') return null;
	const notifiedAtRaw = item.notifiedAt === undefined ? null : item.notifiedAt;
	if (notifiedAtRaw !== null && typeof notifiedAtRaw !== 'string') return null;
	if (typeof item.createdAt !== 'string' || item.createdAt.length === 0) return null;

	return {
		id: item.id,
		listId: item.listId,
		title: item.title,
		notes: item.notes,
		dueDate: item.dueDate,
		dueTime: item.dueDate ? dueTimeRaw : null,
		priority: item.priority,
		flagged: item.flagged,
		completed: item.completed,
		completedAt: item.completedAt,
		notifiedAt: notifiedAtRaw,
		createdAt: item.createdAt,
	};
}

/**
 * Strictly validate an unknown payload into `{ lists, reminders }`.
 * Empty arrays (`reminders: []`, `lists: []`) are valid and preserved.
 */
export function decodeRemindersData(payload: unknown): RemindersData | null {
	if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return null;
	const obj = payload as Record<string, unknown>;
	if (!Array.isArray(obj.lists) || !Array.isArray(obj.reminders)) return null;

	const lists: ReminderList[] = [];
	const seenListIds = new Set<string>();
	for (const entry of obj.lists) {
		const decoded = decodeReminderList(entry);
		if (!decoded || seenListIds.has(decoded.id)) return null;
		seenListIds.add(decoded.id);
		lists.push(decoded);
	}

	const reminders: ReminderItem[] = [];
	const seenReminderIds = new Set<string>();
	for (const entry of obj.reminders) {
		const decoded = decodeReminderItem(entry);
		if (!decoded || seenReminderIds.has(decoded.id)) return null;
		seenReminderIds.add(decoded.id);
		reminders.push(decoded);
	}

	return { lists, reminders };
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

/**
 * Load reminders from localStorage while distinguishing absent, valid-empty,
 * invalid/corrupted (untouched in storage), and unavailable storage.
 */
export function loadRemindersResult(today: string = getTodayDateString()): RemindersLoadResult {
	const storage = getStorage();
	if (!storage) {
		return { data: createDefaultRemindersData(today), status: 'unavailable' };
	}

	let raw: string | null = null;
	try {
		raw = storage.getItem(REMINDERS_STORAGE_KEY);
	} catch {
		return { data: createDefaultRemindersData(today), status: 'unavailable' };
	}

	if (raw === null) {
		return { data: createDefaultRemindersData(today), status: 'absent' };
	}

	try {
		const parsed: unknown = JSON.parse(raw);
		const decoded = decodeRemindersData(parsed);
		if (decoded) {
			return { data: decoded, status: 'ok' };
		}
		return { data: createDefaultRemindersData(today), status: 'invalid' };
	} catch {
		return { data: createDefaultRemindersData(today), status: 'invalid' };
	}
}

/**
 * Persist reminders to localStorage.
 * Refuses to write when `writeLocked` is true (corrupted-storage lock).
 * Returns an observable boolean indicating whether persistence succeeded.
 */
export function saveReminders(
	data: RemindersData,
	options?: { writeLocked?: boolean }
): boolean {
	if (options?.writeLocked) return false;
	const storage = getStorage();
	if (!storage) return false;
	try {
		storage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(data));
		if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
			window.dispatchEvent(new CustomEvent(REMINDERS_CHANGED_EVENT));
		}
		return true;
	} catch (error) {
		console.warn('[Reminders] failed to persist reminders', error);
		return false;
	}
}

export function getSmartListCounts(
	reminders: readonly ReminderItem[],
	today: string = getTodayDateString()
): SmartListCounts {
	let todayCount = 0;
	let scheduledCount = 0;
	let allCount = 0;
	let flaggedCount = 0;
	let completedCount = 0;

	for (const reminder of reminders) {
		if (reminder.completed) {
			completedCount += 1;
			continue;
		}
		allCount += 1;
		if (reminder.dueDate !== null) {
			scheduledCount += 1;
			if (isReminderDueTodayOrOverdue(reminder.dueDate, today)) {
				todayCount += 1;
			}
		}
		if (reminder.flagged) {
			flaggedCount += 1;
		}
	}

	return {
		today: todayCount,
		scheduled: scheduledCount,
		all: allCount,
		flagged: flaggedCount,
		completed: completedCount,
	};
}

export function getListIncompleteCount(
	reminders: readonly ReminderItem[],
	listId: string
): number {
	let count = 0;
	for (const reminder of reminders) {
		if (!reminder.completed && reminder.listId === listId) {
			count += 1;
		}
	}
	return count;
}

export function getViewCompletedCount(
	reminders: readonly ReminderItem[],
	view: SelectedView,
	searchQuery: string,
	today: string = getTodayDateString()
): number {
	const query = searchQuery.trim().toLowerCase();
	if (query.length > 0) {
		let count = 0;
		for (const reminder of reminders) {
			if (
				reminder.completed &&
				(reminder.title.toLowerCase().includes(query) ||
					reminder.notes.toLowerCase().includes(query))
			) {
				count += 1;
			}
		}
		return count;
	}

	if (view.type === 'list') {
		let count = 0;
		for (const reminder of reminders) {
			if (reminder.completed && reminder.listId === view.id) {
				count += 1;
			}
		}
		return count;
	}

	let count = 0;
	for (const reminder of reminders) {
		if (!reminder.completed) continue;
		switch (view.id) {
			case 'completed':
			case 'all':
				count += 1;
				break;
			case 'today':
				if (isReminderDueTodayOrOverdue(reminder.dueDate, today)) {
					count += 1;
				}
				break;
			case 'scheduled':
				if (reminder.dueDate !== null) {
					count += 1;
				}
				break;
			case 'flagged':
				if (reminder.flagged) {
					count += 1;
				}
				break;
		}
	}
	return count;
}

function sortReminders(items: ReminderItem[], isCompletedView: boolean): ReminderItem[] {
	return [...items].sort((a, b) => {
		if (isCompletedView) {
			const aTime = a.completedAt ?? a.createdAt;
			const bTime = b.completedAt ?? b.createdAt;
			return bTime.localeCompare(aTime);
		}
		if (a.completed !== b.completed) {
			return a.completed ? 1 : -1;
		}
		if (a.dueDate !== b.dueDate) {
			if (a.dueDate === null) return 1;
			if (b.dueDate === null) return -1;
			return a.dueDate.localeCompare(b.dueDate);
		}
		const priorityDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
		if (priorityDiff !== 0) return priorityDiff;
		return b.createdAt.localeCompare(a.createdAt);
	});
}

export function filterReminders(
	reminders: readonly ReminderItem[],
	options: FilterRemindersOptions
): ReminderItem[] {
	const today = options.today ?? getTodayDateString();
	const query = options.searchQuery.trim().toLowerCase();

	if (query.length > 0) {
		const matched = reminders.filter(reminder => {
			if (!options.showCompleted && reminder.completed) return false;
			return (
				reminder.title.toLowerCase().includes(query) ||
				reminder.notes.toLowerCase().includes(query)
			);
		});
		return sortReminders(matched, false);
	}

	const { view, showCompleted } = options;

	if (view.type === 'smart') {
		switch (view.id) {
			case 'completed':
				return sortReminders(
					reminders.filter(r => r.completed),
					true
				);
			case 'today':
				return sortReminders(
					reminders.filter(
						r =>
							isReminderDueTodayOrOverdue(r.dueDate, today) &&
							(!r.completed || showCompleted)
					),
					false
				);
			case 'scheduled':
				return sortReminders(
					reminders.filter(r => r.dueDate !== null && (!r.completed || showCompleted)),
					false
				);
			case 'flagged':
				return sortReminders(
					reminders.filter(r => r.flagged && (!r.completed || showCompleted)),
					false
				);
			case 'all':
				return sortReminders(
					reminders.filter(r => !r.completed || showCompleted),
					false
				);
		}
	}

	return sortReminders(
		reminders.filter(r => r.listId === view.id && (!r.completed || showCompleted)),
		false
	);
}

export function addReminder(
	data: RemindersData,
	input: NewReminderInput,
	now: Date = new Date()
): { data: RemindersData; reminder: ReminderItem } | null {
	const title = input.title.trim();
	if (title.length === 0) return null;

	const fallbackListId = data.lists[0]?.id ?? null;
	const targetListId = data.lists.some(l => l.id === input.listId)
		? input.listId
		: fallbackListId;
	if (!targetListId) return null;

	const dueTime =
		input.dueTime && isValidTimeString(input.dueTime) ? input.dueTime : null;
	const dueDate =
		input.dueDate && isValidDateString(input.dueDate)
			? input.dueDate
			: dueTime !== null
				? getTodayDateString(now)
				: null;

	const reminder: ReminderItem = {
		id: generateId('rem'),
		listId: targetListId,
		title,
		notes: (input.notes ?? '').trim(),
		dueDate,
		dueTime: dueDate !== null ? dueTime : null,
		priority: input.priority ?? 'none',
		flagged: Boolean(input.flagged),
		completed: false,
		completedAt: null,
		notifiedAt: null,
		createdAt: now.toISOString(),
	};

	return {
		reminder,
		data: {
			lists: data.lists,
			reminders: [reminder, ...data.reminders],
		},
	};
}

export function toggleReminderCompleted(
	data: RemindersData,
	id: string,
	now: Date = new Date()
): RemindersData {
	return {
		lists: data.lists,
		reminders: data.reminders.map(reminder => {
			if (reminder.id !== id) return reminder;
			const nextCompleted = !reminder.completed;
			return {
				...reminder,
				completed: nextCompleted,
				completedAt: nextCompleted ? now.toISOString() : null,
				notifiedAt: nextCompleted ? reminder.notifiedAt : null,
			};
		}),
	};
}

export function toggleReminderFlagged(data: RemindersData, id: string): RemindersData {
	return {
		lists: data.lists,
		reminders: data.reminders.map(reminder =>
			reminder.id === id ? { ...reminder, flagged: !reminder.flagged } : reminder
		),
	};
}

export function updateReminder(
	data: RemindersData,
	id: string,
	updates: ReminderUpdate
): RemindersData {
	return {
		lists: data.lists,
		reminders: data.reminders.map(reminder => {
			if (reminder.id !== id) return reminder;
			const nextTitle =
				updates.title !== undefined ? updates.title.trim() || reminder.title : reminder.title;
			const nextNotes = updates.notes !== undefined ? updates.notes.trim() : reminder.notes;
			const nextDueTimeInput =
				updates.dueTime === undefined
					? reminder.dueTime
					: updates.dueTime === null || updates.dueTime === ''
						? null
						: isValidTimeString(updates.dueTime)
							? updates.dueTime
							: reminder.dueTime;
			const nextDueDate =
				updates.dueDate === undefined
					? reminder.dueDate ?? (nextDueTimeInput !== null ? getTodayDateString() : null)
					: updates.dueDate === null || updates.dueDate === ''
						? null
						: isValidDateString(updates.dueDate)
							? updates.dueDate
							: reminder.dueDate;
			const nextDueTime = nextDueDate !== null ? nextDueTimeInput : null;
			const scheduleChanged =
				nextDueDate !== reminder.dueDate || nextDueTime !== reminder.dueTime;
			const nextListId =
				updates.listId !== undefined && data.lists.some(l => l.id === updates.listId)
					? updates.listId
					: reminder.listId;
			return {
				...reminder,
				title: nextTitle,
				notes: nextNotes,
				dueDate: nextDueDate,
				dueTime: nextDueTime,
				notifiedAt: scheduleChanged ? null : reminder.notifiedAt,
				priority: updates.priority ?? reminder.priority,
				flagged: updates.flagged ?? reminder.flagged,
				listId: nextListId,
			};
		}),
	};
}

export function deleteReminder(data: RemindersData, id: string): RemindersData {
	return {
		lists: data.lists,
		reminders: data.reminders.filter(reminder => reminder.id !== id),
	};
}

export function clearCompletedReminders(data: RemindersData): RemindersData {
	return {
		lists: data.lists,
		reminders: data.reminders.filter(reminder => !reminder.completed),
	};
}

export function addReminderList(
	data: RemindersData,
	input: { name: string; color: ReminderColor }
): { data: RemindersData; list: ReminderList } | null {
	const name = input.name.trim();
	if (name.length === 0) return null;
	const list: ReminderList = {
		id: generateId('list'),
		name,
		color: input.color,
	};
	return {
		list,
		data: {
			lists: [...data.lists, list],
			reminders: data.reminders,
		},
	};
}

export function markRemindersNotified(
	data: RemindersData,
	ids: readonly string[],
	now: Date = new Date()
): RemindersData {
	if (ids.length === 0) return data;
	const idSet = new Set(ids);
	const stamp = now.toISOString();
	return {
		lists: data.lists,
		reminders: data.reminders.map(reminder =>
			idSet.has(reminder.id) ? { ...reminder, notifiedAt: stamp } : reminder
		),
	};
}

export function deleteReminderList(data: RemindersData, listId: string): RemindersData {
	return {
		lists: data.lists.filter(list => list.id !== listId),
		reminders: data.reminders.filter(reminder => reminder.listId !== listId),
	};
}
