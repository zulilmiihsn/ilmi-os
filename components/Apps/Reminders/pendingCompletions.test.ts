import { describe, expect, it } from 'vitest';
import { applyPendingCompletions } from './pendingCompletions';
import type { RemindersData } from './remindersStorage';

function makeData(): RemindersData {
	return {
		lists: [{ id: 'list-1', name: 'Personal', color: 'blue' }],
		reminders: [
			{
				id: 'r-1',
				listId: 'list-1',
				title: 'Buy milk',
				notes: '',
				dueDate: null,
				dueTime: null,
				priority: 'none',
				flagged: false,
				completed: false,
				completedAt: null,
				notifiedAt: null,
				createdAt: '2026-01-01T00:00:00.000Z',
			},
			{
				id: 'r-2',
				listId: 'list-1',
				title: 'Already done',
				notes: '',
				dueDate: null,
				dueTime: null,
				priority: 'none',
				flagged: false,
				completed: true,
				completedAt: '2026-01-02T00:00:00.000Z',
				notifiedAt: null,
				createdAt: '2026-01-01T00:00:00.000Z',
			},
		],
	};
}

describe('applyPendingCompletions', () => {
	it('marks pending incomplete reminders as completed without toggling already-completed ones', () => {
		const initial = makeData();
		const next = applyPendingCompletions(initial, ['r-1', 'r-2', 'missing']);
		expect(next.reminders.find(r => r.id === 'r-1')?.completed).toBe(true);
		expect(next.reminders.find(r => r.id === 'r-2')?.completed).toBe(true);
	});

	it('returns the original reference when pendingIds is empty', () => {
		const initial = makeData();
		expect(applyPendingCompletions(initial, [])).toBe(initial);
	});
});
