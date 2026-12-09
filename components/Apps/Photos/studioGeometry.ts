import { computeCoverCrop, sanitizeCanvasText } from '@/utils/canvasUtils';

export const LOCK_WIDTH = 1080;
export const LOCK_HEIGHT = 2340;
export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

export type LockClockFont = 'classic' | 'bold' | 'editorial' | 'mono';
export type LockNotifApp = 'Messages' | 'Mail' | 'Calendar' | 'Flappy iLmi';

export interface LockScreenOptions {
	clockFont: LockClockFont;
	clockColor: string;
	timeText: string;
	dateText: string;
	showNotif: boolean;
	notifApp: LockNotifApp;
	notifTitle: string;
	notifBody: string;
	notifTime: string;
	showWatermark: boolean;
}

export type StoryFrameStyle = 'iphone' | 'story' | 'polaroid' | 'receipt';
export type StoryBackgroundMode = 'none' | 'photo' | 'blur' | 'dark' | 'light';

export const MIN_STORY_SUBJECT_SCALE = 0.55;
export const MAX_STORY_SUBJECT_SCALE = 1.25;

export interface StoryFrameOptions {
	style: StoryFrameStyle;
	caption: string;
	showDate: boolean;
	showWatermark: boolean;
	/** Canvas backdrop mode ('none' produces a transparent PNG with only the framed subject). */
	background?: StoryBackgroundMode;
	/** Scale multiplier for the primary photo / photo strip focal point (0.55 - 1.25). */
	subjectScale?: number;
}

export type StickerShape = 'rounded' | 'circle' | 'heart' | 'star' | 'stamp';
export type StickerEffect = 'classic' | 'puffy' | 'foil' | 'outline';

export interface StickerOptions {
	shape: StickerShape;
	effect: StickerEffect;
	label: string;
}

export const LOCK_CLOCK_COLORS: { id: string; label: string; value: string }[] = [
	{ id: 'white', label: 'Pure White', value: '#ffffff' },
	{ id: 'cream', label: 'Warm Cream', value: '#fef3c7' },
	{ id: 'sky', label: 'Ice Blue', value: '#bae6fd' },
	{ id: 'rose', label: 'Soft Rose', value: '#fecdd3' },
	{ id: 'mint', label: 'Mint Glass', value: '#bbf7d0' },
];

export const NOTIF_ICON_PATH: Record<LockNotifApp, string> = {
	Messages: '/media/Message.webp',
	Mail: '/media/Mail.webp',
	Calendar: '/media/Calendar.webp',
	'Flappy iLmi': '/media/Flappy.svg?v=2',
};

export { computeCoverCrop };

export function sanitizeStudioText(raw: string, maxLen: number): string {
	return sanitizeCanvasText(raw, maxLen);
}

export function formatDefaultLockTime(date: Date = new Date()): {
	timeText: string;
	dateText: string;
} {
	const hh = String(date.getHours()).padStart(2, '0');
	const mm = String(date.getMinutes()).padStart(2, '0');
	const dateText = date.toLocaleDateString('en-US', {
		weekday: 'long',
		month: 'long',
		day: 'numeric',
	});
	return { timeText: `${hh}:${mm}`, dateText };
}

export function computeContainRect(
	srcW: number,
	srcH: number,
	boxW: number,
	boxH: number
): { w: number; h: number } {
	if (srcW <= 0 || srcH <= 0 || boxW <= 0 || boxH <= 0) {
		return { w: Math.max(1, boxW), h: Math.max(1, boxH) };
	}
	const scale = Math.min(boxW / srcW, boxH / srcH);
	return {
		w: Math.max(1, Math.round(srcW * scale)),
		h: Math.max(1, Math.round(srcH * scale)),
	};
}

export function clampStorySubjectScale(scale?: number): number {
	if (typeof scale !== 'number' || !Number.isFinite(scale)) return 1;
	return Math.max(MIN_STORY_SUBJECT_SCALE, Math.min(MAX_STORY_SUBJECT_SCALE, scale));
}

export function computeScaledStoryBox(
	srcW: number,
	srcH: number,
	baseBoxW: number,
	baseBoxH: number,
	scale?: number,
	maxW = STORY_WIDTH - 72,
	maxH = STORY_HEIGHT - 260
): { w: number; h: number } {
	const clampedScale = clampStorySubjectScale(scale);
	const targetW = Math.min(maxW, Math.round(baseBoxW * clampedScale));
	const targetH = Math.min(maxH, Math.round(baseBoxH * clampedScale));
	return computeContainRect(srcW, srcH, targetW, targetH);
}

function truncateLineWithEllipsis(
	text: string,
	maxWidth: number,
	measureWidth: (value: string) => number
): string {
	const ellipsis = '…';
	let trimmed = text.trimEnd();
	while (trimmed.length > 0 && measureWidth(`${trimmed}${ellipsis}`) > maxWidth) {
		trimmed = trimmed.slice(0, -1).trimEnd();
	}
	return trimmed.length > 0 ? `${trimmed}${ellipsis}` : ellipsis;
}

/**
 * Wraps text cleanly across up to `maxLines` lines using the caller's width measurer,
 * appending an ellipsis on the final line when content overflows.
 */
export function wrapCanvasTextLines(
	text: string,
	maxWidth: number,
	maxLines: number,
	measureWidth: (value: string) => number
): string[] {
	const clean = text.trim();
	if (!clean || maxLines <= 0 || maxWidth <= 0) return [];

	const words = clean.split(/\s+/);
	const lines: string[] = [];
	let current = '';

	for (let i = 0; i < words.length; i += 1) {
		const word = words[i];
		if (!word) continue;

		const isLastLine = lines.length === maxLines - 1;
		const candidate = current ? `${current} ${word}` : word;

		if (measureWidth(candidate) <= maxWidth) {
			current = candidate;
			continue;
		}

		if (isLastLine) {
			const base = current || word;
			lines.push(truncateLineWithEllipsis(base, maxWidth, measureWidth));
			return lines;
		}

		if (current) {
			lines.push(current);
			current = word;
		} else {
			lines.push(truncateLineWithEllipsis(word, maxWidth, measureWidth));
			current = '';
		}
	}

	if (current) {
		if (measureWidth(current) > maxWidth) {
			lines.push(truncateLineWithEllipsis(current, maxWidth, measureWidth));
		} else {
			lines.push(current);
		}
	}

	return lines.slice(0, maxLines);
}
