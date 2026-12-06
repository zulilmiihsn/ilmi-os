import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	MIN_PEAK,
	MAX_PEAK,
	VOICE_MEMOS_STORAGE_KEY,
	WAVEFORM_BAR_COUNT,
	addMemo,
	createDefaultMemos,
	deleteMemo,
	deleteMemos,
	filterMemos,
	formatMemoDate,
	formatMemoDuration,
	formatRecordTimer,
	loadMemosResult,
	nextRecordingTitle,
	normalizePeaks,
	renameMemo,
	saveMemos,
	type VoiceMemo,
} from './memosStorage';

function createMemoryStorage(overrides?: Partial<Storage>): {
	map: Map<string, string>;
	storage: Storage;
} {
	const map = new Map<string, string>();
	const storage: Storage = {
		getItem: (key: string) => map.get(key) ?? null,
		setItem: (key: string, value: string) => {
			map.set(key, value);
		},
		removeItem: (key: string) => {
			map.delete(key);
		},
		clear: () => {
			map.clear();
		},
		key: (index: number) => Array.from(map.keys())[index] ?? null,
		get length() {
			return map.size;
		},
		...overrides,
	};
	return { map, storage };
}

function installStorage(storage: Storage) {
	vi.stubGlobal('localStorage', storage);
	vi.stubGlobal('window', { localStorage: storage });
}

describe('memosStorage', () => {
	let backingMap: Map<string, string>;

	beforeEach(() => {
		const mem = createMemoryStorage();
		backingMap = mem.map;
		installStorage(mem.storage);
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	describe('loadMemosResult', () => {
		it('seeds 2 realistic default memos when storage key is absent', () => {
			const result = loadMemosResult();
			expect(result.corrupted).toBe(false);
			expect(result.data).toHaveLength(2);
			expect(result.data[0]?.title).toBe('iLmi OS Architecture Note');
			expect(result.data[0]?.durationSec).toBe(14);
			expect(result.data[0]?.peaks).toHaveLength(WAVEFORM_BAR_COUNT);
			expect(result.data[1]?.title).toBe('Samarinda Voice Note');
			expect(result.data[1]?.durationSec).toBe(8);
			expect(result.data[1]?.peaks).toHaveLength(WAVEFORM_BAR_COUNT);
			for (const memo of result.data) {
				for (const peak of memo.peaks) {
					expect(peak).toBeGreaterThanOrEqual(MIN_PEAK);
					expect(peak).toBeLessThanOrEqual(MAX_PEAK);
				}
			}
		});

		it('preserves valid empty array without reseeding defaults', () => {
			backingMap.set(VOICE_MEMOS_STORAGE_KEY, '[]');
			const result = loadMemosResult();
			expect(result.corrupted).toBe(false);
			expect(result.data).toEqual([]);
		});

		it('returns persisted valid memos cleanly', () => {
			const stored: VoiceMemo[] = [
				{
					id: 'memo-1',
					title: 'Standup Notes',
					createdAt: '2026-11-27T10:00:00.000Z',
					durationSec: 22,
					peaks: [0.2, 0.5, 0.9, 0.3],
					audioDataUrl: 'data:audio/webm;base64,GkXfo59ChoEB',
				},
			];
			backingMap.set(VOICE_MEMOS_STORAGE_KEY, JSON.stringify(stored));
			const result = loadMemosResult();
			expect(result.corrupted).toBe(false);
			expect(result.data).toEqual(stored);
		});

		it('returns defaults with corrupted=true on malformed JSON and leaves payload untouched', () => {
			const raw = '{not-valid-json';
			backingMap.set(VOICE_MEMOS_STORAGE_KEY, raw);
			const result = loadMemosResult();
			expect(result.corrupted).toBe(true);
			expect(result.data).toHaveLength(2);
			expect(backingMap.get(VOICE_MEMOS_STORAGE_KEY)).toBe(raw);
		});

		it('returns defaults with corrupted=true on invalid schema and leaves payload untouched', () => {
			const raw = JSON.stringify([
				{
					id: 'bad-1',
					title: 'Missing peaks',
					createdAt: '2026-11-27T10:00:00.000Z',
					durationSec: 10,
					peaks: [],
				},
			]);
			backingMap.set(VOICE_MEMOS_STORAGE_KEY, raw);
			const result = loadMemosResult();
			expect(result.corrupted).toBe(true);
			expect(result.data).toHaveLength(2);
			expect(backingMap.get(VOICE_MEMOS_STORAGE_KEY)).toBe(raw);
		});

		it('rejects non-audio data URLs in stored payload as corrupted', () => {
			const raw = JSON.stringify([
				{
					id: 'bad-url',
					title: 'Unsafe payload',
					createdAt: '2026-11-27T10:00:00.000Z',
					durationSec: 5,
					peaks: [0.2, 0.4],
					audioDataUrl: 'data:text/html;base64,PHNjcmlwdD4=',
				},
			]);
			backingMap.set(VOICE_MEMOS_STORAGE_KEY, raw);
			const result = loadMemosResult();
			expect(result.corrupted).toBe(true);
			expect(backingMap.get(VOICE_MEMOS_STORAGE_KEY)).toBe(raw);
		});

		it('handles throwing localStorage.getItem without crashing', () => {
			const failing = createMemoryStorage({
				getItem: () => {
					throw new Error('SecurityError');
				},
			});
			installStorage(failing.storage);
			const result = loadMemosResult();
			expect(result.corrupted).toBe(false);
			expect(result.data).toHaveLength(2);
		});
	});

	describe('saveMemos', () => {
		it('persists memos and returns true', () => {
			const memos = createDefaultMemos();
			expect(saveMemos(memos)).toBe(true);
			const raw = backingMap.get(VOICE_MEMOS_STORAGE_KEY);
			expect(raw).toBeTruthy();
			expect(loadMemosResult()).toEqual({ data: memos, corrupted: false });
		});

		it('returns false when localStorage.setItem throws', () => {
			const failing = createMemoryStorage({
				setItem: () => {
					throw new Error('QuotaExceededError');
				},
			});
			installStorage(failing.storage);
			expect(saveMemos(createDefaultMemos())).toBe(false);
		});

		it('retries without audioDataUrl when large audio payload exceeds quota', () => {
			const mem = createMemoryStorage({
				setItem: (key: string, value: string) => {
					if (value.length > 500) {
						throw new Error('QuotaExceededError');
					}
					mem.map.set(key, value);
				},
			});
			installStorage(mem.storage);

			const hugeAudio = `data:audio/webm;base64,${'A'.repeat(1000)}`;
			const memos: VoiceMemo[] = [
				{
					id: 'memo-big',
					title: 'Long Recording',
					createdAt: '2026-11-27T10:00:00.000Z',
					durationSec: 45,
					peaks: [0.3, 0.6, 0.8],
					audioDataUrl: hugeAudio,
				},
			];

			expect(saveMemos(memos)).toBe(true);
			const reloaded = loadMemosResult();
			expect(reloaded.corrupted).toBe(false);
			expect(reloaded.data[0]?.title).toBe('Long Recording');
			expect(reloaded.data[0]?.audioDataUrl).toBeNull();
		});

		it('returns false when window is undefined', () => {
			vi.stubGlobal('window', undefined);
			expect(saveMemos(createDefaultMemos())).toBe(false);
		});
	});

	describe('formatting helpers', () => {
		it('formats memo durations accurately', () => {
			expect(formatMemoDuration(0)).toBe('0:00');
			expect(formatMemoDuration(14)).toBe('0:14');
			expect(formatMemoDuration(65)).toBe('1:05');
			expect(formatMemoDuration(599)).toBe('9:59');
			expect(formatMemoDuration(3661)).toBe('1:01:01');
			expect(formatMemoDuration(-5)).toBe('0:00');
			expect(formatMemoDuration(Number.NaN)).toBe('0:00');
		});

		it('formats live record timers with centiseconds', () => {
			expect(formatRecordTimer(0)).toBe('00:00.00');
			expect(formatRecordTimer(4280)).toBe('00:04.28');
			expect(formatRecordTimer(65090)).toBe('01:05.09');
			expect(formatRecordTimer(-100)).toBe('00:00.00');
			expect(formatRecordTimer(Number.NaN)).toBe('00:00.00');
		});

		it('formats memo dates relative to now', () => {
			const now = new Date('2026-11-28T15:00:00.000Z');
			expect(formatMemoDate('2026-11-27T12:00:00.000Z', now)).toBe('Yesterday');
			expect(formatMemoDate('2026-10-12T12:00:00.000Z', now)).toBe('Oct 12');
			expect(formatMemoDate('2025-08-04T12:00:00.000Z', now)).toBe('Aug 4, 2025');
			expect(formatMemoDate('invalid-date', now)).toBe('');
		});
	});

	describe('nextRecordingTitle', () => {
		it('returns incremental New Recording titles and fills gaps', () => {
			const baseMemo = (title: string): VoiceMemo => ({
				id: `id-${title}`,
				title,
				createdAt: '2026-11-27T10:00:00.000Z',
				durationSec: 5,
				peaks: [0.4],
			});

			expect(nextRecordingTitle([])).toBe('New Recording');
			expect(nextRecordingTitle([baseMemo('New Recording')])).toBe('New Recording 2');
			expect(
				nextRecordingTitle([baseMemo('New Recording'), baseMemo('New Recording 2')])
			).toBe('New Recording 3');
			expect(
				nextRecordingTitle([baseMemo('New Recording'), baseMemo('New Recording 3')])
			).toBe('New Recording 2');
			expect(nextRecordingTitle([baseMemo('new recording')])).toBe('New Recording 2');
		});
	});

	describe('CRUD, peaks normalization, and search filtering', () => {
		it('adds a new memo at the top with normalized peaks and auto title', () => {
			const initial = createDefaultMemos();
			const updated = addMemo(initial, {
				durationSec: 6.4,
				peaks: [0, 0.5, 1.8],
			});

			expect(updated).toHaveLength(initial.length + 1);
			const created = updated[0];
			expect(created?.title).toBe('New Recording');
			expect(created?.durationSec).toBe(6);
			expect(created?.peaks).toHaveLength(WAVEFORM_BAR_COUNT);
			expect(created?.peaks.every(p => p >= MIN_PEAK && p <= MAX_PEAK)).toBe(true);
		});

		it('renames a memo and ignores whitespace-only titles', () => {
			const memos = createDefaultMemos();
			const targetId = memos[0]?.id ?? '';
			const renamed = renameMemo(memos, targetId, '  Sprint Review Recap  ');
			expect(renamed[0]?.title).toBe('Sprint Review Recap');
			expect(renamed[1]?.title).toBe(memos[1]?.title);

			const unchanged = renameMemo(renamed, targetId, '   ');
			expect(unchanged[0]?.title).toBe('Sprint Review Recap');
		});

		it('deletes single and multiple memos cleanly', () => {
			const memos = createDefaultMemos();
			const firstId = memos[0]?.id ?? '';
			const secondId = memos[1]?.id ?? '';

			const afterOne = deleteMemo(memos, firstId);
			expect(afterOne).toHaveLength(1);
			expect(afterOne[0]?.id).toBe(secondId);

			const afterAll = deleteMemos(memos, new Set([firstId, secondId]));
			expect(afterAll).toEqual([]);
		});

		it('filters memos case-insensitively by title', () => {
			const memos = createDefaultMemos();
			expect(filterMemos(memos, '')).toHaveLength(2);
			expect(filterMemos(memos, '   ')).toHaveLength(2);
			expect(filterMemos(memos, 'samarinda').map(m => m.id)).toEqual(['memo-seed-samarinda']);
			expect(filterMemos(memos, 'ARCHITECTURE').map(m => m.id)).toEqual([
				'memo-seed-architecture',
			]);
			expect(filterMemos(memos, 'nonexistent')).toEqual([]);
		});

		it('normalizes empty, upsampled, and downsampled peak arrays to bounds', () => {
			const empty = normalizePeaks([], 16);
			expect(empty).toHaveLength(16);
			expect(empty.every(p => p >= MIN_PEAK && p <= MAX_PEAK)).toBe(true);

			const downsampled = normalizePeaks(
				Array.from({ length: 120 }, (_, i) => (i % 10 === 0 ? 0.95 : 0.02)),
				24
			);
			expect(downsampled).toHaveLength(24);
			expect(downsampled.every(p => p >= MIN_PEAK && p <= MAX_PEAK)).toBe(true);
		});
	});
});
