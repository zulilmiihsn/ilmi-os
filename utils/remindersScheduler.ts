import {
	formatDueTimeLabel,
	isReminderDueNow,
	loadRemindersResult,
	markRemindersNotified,
	saveReminders,
	type ReminderItem,
} from '../components/Apps/Reminders/remindersStorage';
import { useNotificationsStore } from '../stores/notifications';

const DEFAULT_POLL_INTERVAL_MS = 5000;

/**
 * Scan persisted reminders for any incomplete, un-notified items whose
 * scheduled date+time has arrived, mark them notified in storage, and
 * dispatch live macOS/iOS notifications (banner + Notification Center).
 */
export function processDueReminders(now: Date = new Date()): ReminderItem[] {
	const loaded = loadRemindersResult();
	// Only process when storage is cleanly readable (never overwrite corrupted data
	// and never auto-fire notifications on uninitialized default seeds).
	if (loaded.status !== 'ok') return [];

	const dueItems = loaded.data.reminders.filter(item => isReminderDueNow(item, now));
	if (dueItems.length === 0) return [];

	const updated = markRemindersNotified(
		loaded.data,
		dueItems.map(item => item.id),
		now
	);
	const saved = saveReminders(updated);
	if (!saved) return [];

	const addNotification = useNotificationsStore.getState().addNotification;
	for (const item of dueItems) {
		const timeLabel = item.dueTime ? formatDueTimeLabel(item.dueTime) : '';
		const detail = item.notes.trim();
		const message = detail
			? timeLabel
				? `${timeLabel} — ${detail}`
				: detail
			: timeLabel
				? `Scheduled for ${timeLabel}`
				: 'Reminder is due now.';

		addNotification({
			appId: 'reminders',
			appName: 'Reminders',
			appIcon: '/media/Reminders.webp',
			title: item.title,
			message,
			time: 'now',
			unread: true,
		});
	}

	return dueItems;
}

export function startRemindersScheduler(intervalMs: number = DEFAULT_POLL_INTERVAL_MS): () => void {
	if (typeof window === 'undefined') return () => {};

	processDueReminders();
	const timer = window.setInterval(() => {
		processDueReminders();
	}, intervalMs);

	return () => {
		window.clearInterval(timer);
	};
}
