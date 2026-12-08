import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { computeStorageBreakdown, formatStorageSummary } from './storageMetrics';
import { PHOTO_STORAGE_KEY } from '@/utils/photoStorage';
import { installMemoryStorage } from '@/utils/testStorage';

describe('storageMetrics', () => {
	let restoreStorage: (() => void) | null = null;

	beforeEach(() => {
		({ restore: restoreStorage } = installMemoryStorage());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		restoreStorage?.();
		restoreStorage = null;
		vi.restoreAllMocks();
	});

	it('aggregates real byte sizes and counts across Files, Photos, Notes, and Other', () => {
		localStorage.setItem(
			PHOTO_STORAGE_KEY,
			JSON.stringify([
				{
					id: 'p1',
					url: 'data:image/jpeg;base64,AAAA',
					date: '2026-11-25T10:00:00.000Z',
					type: 'photo',
				},
			])
		);
		localStorage.setItem('ilmi:notes:v1', JSON.stringify([{ id: 'n1', title: 'Test' }]));
		localStorage.setItem('settings-storage', JSON.stringify({ state: { darkMode: true } }));

		const breakdown = computeStorageBreakdown();
		expect(breakdown.categories.map(c => c.id)).toEqual(['files', 'photos', 'notes', 'other']);
		expect(breakdown.categories.find(c => c.id === 'photos')?.itemCount).toBe(1);
		expect(breakdown.categories.find(c => c.id === 'notes')?.itemCount).toBe(1);
		expect(breakdown.categories.find(c => c.id === 'other')?.itemCount).toBe(1);
		expect(breakdown.totalBytes).toBeGreaterThan(0);
		expect(formatStorageSummary(breakdown)).toContain('items ·');
	});

	it('unwraps versioned { version: 1, data: [...] } Notes payloads accurately', () => {
		localStorage.setItem(
			'ilmi:notes:v1',
			JSON.stringify({
				version: 1,
				data: [
					{ id: 'n1', title: 'First' },
					{ id: 'n2', title: 'Second' },
				],
			})
		);

		const breakdown = computeStorageBreakdown();
		const notesCategory = breakdown.categories.find(c => c.id === 'notes');
		expect(notesCategory?.itemCount).toBe(2);
		expect(notesCategory?.bytes).toBeGreaterThan(0);

		localStorage.setItem('ilmi:notes:v1', JSON.stringify({ version: 1, data: [] }));
		expect(computeStorageBreakdown().categories.find(c => c.id === 'notes')?.itemCount).toBe(0);

		const corruptedPayload = '{invalid';
		localStorage.setItem('ilmi:notes:v1', corruptedPayload);
		const corruptedNotes = computeStorageBreakdown().categories.find(c => c.id === 'notes');
		expect(corruptedNotes?.itemCount).toBe(0);
		expect(corruptedNotes?.bytes).toBe(corruptedPayload.length * 2);
	});
});
