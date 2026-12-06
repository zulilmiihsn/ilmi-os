/**
 * Voice Memos pure data & persistence helpers.
 *
 * Follows AGENTS.md §2 data-integrity rules:
 * - Distinguishes absent (seed defaults), valid-empty (`[]` stays empty),
 *   invalid/corrupted (defaults in memory, stored payload untouched), and
 *   unavailable/throwing storage.
 * - `saveMemos` returns an observable boolean and never silently claims success
 *   when localStorage fails.
 */

import { generateId } from '../../../utils/id';

export const VOICE_MEMOS_STORAGE_KEY = 'ilmi:voicememos:v1';

export const WAVEFORM_BAR_COUNT = 48;
export const MIN_PEAK = 0.08;
export const MAX_PEAK = 1;

export interface VoiceMemo {
	id: string;
	title: string;
	createdAt: string;
	durationSec: number;
	peaks: number[];
	audioDataUrl?: string | null;
}

export interface LoadMemosResult {
	data: VoiceMemo[];
	corrupted: boolean;
}

export interface NewMemoInput {
	id?: string;
	title?: string;
	createdAt?: string;
	durationSec: number;
	peaks: readonly number[];
	audioDataUrl?: string | null;
}

const SAFE_AUDIO_DATA_URL_RE = /^data:audio\/[a-zA-Z0-9.+-]+(?:;[a-zA-Z0-9=._+-]+)*;base64,[A-Za-z0-9+/=]+$/;

const SEED_PEAKS_ARCHITECTURE: readonly number[] = [
	0.14, 0.22, 0.36, 0.58, 0.74, 0.62, 0.45, 0.31,
	0.18, 0.26, 0.52, 0.84, 0.96, 0.78, 0.66, 0.41,
	0.24, 0.16, 0.33, 0.61, 0.88, 0.92, 0.71, 0.54,
	0.38, 0.21, 0.15, 0.29, 0.49, 0.76, 0.85, 0.68,
	0.52, 0.34, 0.19, 0.28, 0.64, 0.91, 0.82, 0.63,
	0.47, 0.35, 0.25, 0.42, 0.56, 0.39, 0.22, 0.12,
];

const SEED_PEAKS_SAMARINDA: readonly number[] = [
	0.12, 0.19, 0.41, 0.67, 0.82, 0.59, 0.34, 0.21,
	0.15, 0.38, 0.72, 0.94, 0.86, 0.64, 0.48, 0.29,
	0.17, 0.24, 0.55, 0.79, 0.68, 0.44, 0.27, 0.16,
	0.32, 0.61, 0.88, 0.91, 0.73, 0.52, 0.36, 0.22,
	0.14, 0.28, 0.57, 0.74, 0.62, 0.46, 0.31, 0.19,
	0.25, 0.49, 0.66, 0.53, 0.37, 0.24, 0.16, 0.11,
];

export function createDefaultMemos(): VoiceMemo[] {
	return [
		{
			id: 'memo-seed-architecture',
			title: 'iLmi OS Architecture Note',
			createdAt: '2026-11-26T09:15:00.000Z',
			durationSec: 14,
			peaks: [...SEED_PEAKS_ARCHITECTURE],
			audioDataUrl: null,
		},
		{
			id: 'memo-seed-samarinda',
			title: 'Samarinda Voice Note',
			createdAt: '2026-11-25T16:40:00.000Z',
			durationSec: 8,
			peaks: [...SEED_PEAKS_SAMARINDA],
			audioDataUrl: null,
		},
	];
}

export function clampPeak(value: number): number {
	if (!Number.isFinite(value)) return MIN_PEAK;
	const clamped = Math.min(MAX_PEAK, Math.max(MIN_PEAK, value));
	return Math.round(clamped * 1000) / 1000;
}

export function normalizePeaks(
	samples: readonly number[],
	barCount: number = WAVEFORM_BAR_COUNT
): number[] {
	const count = Math.max(1, Math.floor(barCount));
	if (samples.length === 0) {
		return Array.from({ length: count }, (_, i) => {
			const wave = 0.16 + 0.12 * Math.abs(Math.sin(i * 0.45));
			return clampPeak(wave);
		});
	}

	if (samples.length === count) {
		return samples.map(clampPeak);
	}

	const result: number[] = [];
	if (samples.length > count) {
		const bucketSize = samples.length / count;
		for (let i = 0; i < count; i++) {
			const start = Math.floor(i * bucketSize);
			const end = Math.max(start + 1, Math.floor((i + 1) * bucketSize));
			let peak = MIN_PEAK;
			for (let j = start; j < end && j < samples.length; j++) {
				const sample = samples[j];
				if (sample !== undefined && Number.isFinite(sample) && sample > peak) {
					peak = sample;
				}
			}
			result.push(clampPeak(peak));
		}
		return result;
	}

	// Upsample via linear interpolation when fewer samples than bars exist.
	const lastIndex = samples.length - 1;
	for (let i = 0; i < count; i++) {
		const pos = count === 1 ? 0 : (i / (count - 1)) * lastIndex;
		const low = Math.floor(pos);
		const high = Math.min(lastIndex, Math.ceil(pos));
		const frac = pos - low;
		const lowVal = samples[low] ?? MIN_PEAK;
		const highVal = samples[high] ?? lowVal;
		result.push(clampPeak(lowVal + (highVal - lowVal) * frac));
	}
	return result;
}

function getStorage(): Storage | null {
	if (typeof window === 'undefined') return null;
	try {
		const storage = window.localStorage;
		if (!storage) return null;
		return storage;
	} catch {
		return null;
	}
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidIsoDate(value: unknown): value is string {
	if (typeof value !== 'string' || value.trim().length === 0) return false;
	return !Number.isNaN(Date.parse(value));
}

function isValidAudioDataUrl(value: unknown): value is string | null | undefined {
	if (value === undefined || value === null) return true;
	if (typeof value !== 'string') return false;
	if (value.length === 0) return false;
	return SAFE_AUDIO_DATA_URL_RE.test(value);
}

export function isValidVoiceMemo(value: unknown): value is VoiceMemo {
	if (!isPlainObject(value)) return false;
	if (typeof value.id !== 'string' || value.id.trim().length === 0) return false;
	if (typeof value.title !== 'string' || value.title.trim().length === 0) return false;
	if (!isValidIsoDate(value.createdAt)) return false;
	if (
		typeof value.durationSec !== 'number' ||
		!Number.isFinite(value.durationSec) ||
		value.durationSec < 0
	) {
		return false;
	}
	if (!Array.isArray(value.peaks) || value.peaks.length === 0) return false;
	const peaksValid = value.peaks.every(
		peak => typeof peak === 'number' && Number.isFinite(peak) && peak >= 0 && peak <= 1
	);
	if (!peaksValid) return false;
	if (!isValidAudioDataUrl(value.audioDataUrl)) return false;
	return true;
}

export function isValidVoiceMemoList(value: unknown): value is VoiceMemo[] {
	return Array.isArray(value) && value.every(isValidVoiceMemo);
}

export function loadMemosResult(): LoadMemosResult {
	const storage = getStorage();
	if (!storage) {
		return { data: createDefaultMemos(), corrupted: false };
	}

	let raw: string | null;
	try {
		raw = storage.getItem(VOICE_MEMOS_STORAGE_KEY);
	} catch {
		return { data: createDefaultMemos(), corrupted: false };
	}

	if (raw === null) {
		return { data: createDefaultMemos(), corrupted: false };
	}

	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return { data: createDefaultMemos(), corrupted: true };
	}

	if (!isValidVoiceMemoList(parsed)) {
		return { data: createDefaultMemos(), corrupted: true };
	}

	const normalized: VoiceMemo[] = parsed.map(memo => ({
		id: memo.id,
		title: memo.title.trim(),
		createdAt: memo.createdAt,
		durationSec: memo.durationSec,
		peaks: memo.peaks.map(clampPeak),
		audioDataUrl: memo.audioDataUrl ?? null,
	}));

	return { data: normalized, corrupted: false };
}

export function saveMemos(memos: readonly VoiceMemo[]): boolean {
	const storage = getStorage();
	if (!storage) return false;

	const serialized = JSON.stringify(memos);
	try {
		storage.setItem(VOICE_MEMOS_STORAGE_KEY, serialized);
		return true;
	} catch {
		// If audio payload pushed storage over quota, retry with metadata + peaks only.
		const hasAudioPayload = memos.some(
			memo => typeof memo.audioDataUrl === 'string' && memo.audioDataUrl.length > 0
		);
		if (!hasAudioPayload) {
			return false;
		}
		try {
			const stripped: VoiceMemo[] = memos.map(memo => ({
				...memo,
				audioDataUrl: null,
			}));
			storage.setItem(VOICE_MEMOS_STORAGE_KEY, JSON.stringify(stripped));
			return true;
		} catch {
			return false;
		}
	}
}

export function formatMemoDuration(sec: number): string {
	const safeSec = Number.isFinite(sec) && sec > 0 ? Math.floor(sec) : 0;
	const hours = Math.floor(safeSec / 3600);
	const minutes = Math.floor((safeSec % 3600) / 60);
	const seconds = safeSec % 60;
	const paddedSeconds = String(seconds).padStart(2, '0');
	if (hours > 0) {
		const paddedMinutes = String(minutes).padStart(2, '0');
		return `${hours}:${paddedMinutes}:${paddedSeconds}`;
	}
	return `${minutes}:${paddedSeconds}`;
}

export function formatRecordTimer(ms: number): string {
	const safeMs = Number.isFinite(ms) && ms > 0 ? Math.floor(ms) : 0;
	const totalSeconds = Math.floor(safeMs / 1000);
	const centiseconds = Math.floor((safeMs % 1000) / 10);
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centiseconds).padStart(2, '0')}`;
}

export function formatMemoDate(isoString: string, now: Date = new Date()): string {
	const date = new Date(isoString);
	if (Number.isNaN(date.getTime())) return '';

	const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
	const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
	const dayDiff = Math.round((startOfToday - startOfTarget) / 86_400_000);

	if (dayDiff === 0) {
		return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
	}
	if (dayDiff === 1) {
		return 'Yesterday';
	}
	if (date.getFullYear() === now.getFullYear()) {
		return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	}
	return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function nextRecordingTitle(memos: readonly VoiceMemo[]): string {
	const existing = new Set(memos.map(memo => memo.title.trim().toLowerCase()));
	const base = 'New Recording';
	if (!existing.has(base.toLowerCase())) {
		return base;
	}
	let index = 2;
	while (existing.has(`${base} ${index}`.toLowerCase())) {
		index += 1;
	}
	return `${base} ${index}`;
}

export function addMemo(memos: readonly VoiceMemo[], input: NewMemoInput): VoiceMemo[] {
	const trimmedTitle = input.title?.trim() ?? '';
	const title = trimmedTitle.length > 0 ? trimmedTitle : nextRecordingTitle(memos);
	const createdAt =
		input.createdAt && isValidIsoDate(input.createdAt)
			? input.createdAt
			: new Date().toISOString();
	const durationSec =
		Number.isFinite(input.durationSec) && input.durationSec > 0
			? Math.round(input.durationSec)
			: 1;
	const audioDataUrl =
		typeof input.audioDataUrl === 'string' && SAFE_AUDIO_DATA_URL_RE.test(input.audioDataUrl)
			? input.audioDataUrl
			: null;

	const memo: VoiceMemo = {
		id: input.id && input.id.trim().length > 0 ? input.id.trim() : generateId('memo'),
		title,
		createdAt,
		durationSec,
		peaks: normalizePeaks(input.peaks, WAVEFORM_BAR_COUNT),
		audioDataUrl,
	};

	return [memo, ...memos];
}

export function renameMemo(
	memos: readonly VoiceMemo[],
	id: string,
	title: string
): VoiceMemo[] {
	const trimmed = title.trim();
	if (trimmed.length === 0) return [...memos];
	return memos.map(memo => (memo.id === id ? { ...memo, title: trimmed } : memo));
}

export function deleteMemo(memos: readonly VoiceMemo[], id: string): VoiceMemo[] {
	return memos.filter(memo => memo.id !== id);
}

export function deleteMemos(
	memos: readonly VoiceMemo[],
	ids: ReadonlySet<string> | readonly string[]
): VoiceMemo[] {
	const idSet = ids instanceof Set ? ids : new Set(ids);
	if (idSet.size === 0) return [...memos];
	return memos.filter(memo => !idSet.has(memo.id));
}

export function filterMemos(memos: readonly VoiceMemo[], query: string): VoiceMemo[] {
	const normalized = query.trim().toLowerCase();
	if (normalized.length === 0) return [...memos];
	return memos.filter(memo => memo.title.toLowerCase().includes(normalized));
}
