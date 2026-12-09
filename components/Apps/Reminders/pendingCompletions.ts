import { toggleReminderCompleted, type RemindersData } from './remindersStorage';

/**
 * Commit any reminders currently in the delayed-completion grace window.
 * Idempotent: skips unknown IDs and reminders already marked completed.
 */
export function applyPendingCompletions(
	data: RemindersData,
	pendingIds: Iterable<string>
): RemindersData {
	let latest = data;
	for (const id of pendingIds) {
		const item = latest.reminders.find(r => r.id === id);
		if (item && !item.completed) {
			latest = toggleReminderCompleted(latest, id);
		}
	}
	return latest;
}
