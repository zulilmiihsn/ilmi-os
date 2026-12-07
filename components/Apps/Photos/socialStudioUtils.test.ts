import { describe, expect, it } from 'vitest';
import {
	LOCK_HEIGHT,
	LOCK_WIDTH,
	STORY_HEIGHT,
	STORY_WIDTH,
	computeContainRect,
	computeCoverCrop,
	formatDefaultLockTime,
	sanitizeStudioText,
} from './socialStudioUtils';

describe('socialStudioUtils', () => {
	it('computes centered cover crop rectangles for wide and tall sources', () => {
		const wide = computeCoverCrop(1600, 900, 1080, 1920);
		expect(wide.sh).toBe(900);
		expect(wide.sy).toBe(0);
		expect(wide.sw).toBeCloseTo(506.25, 1);
		expect(wide.sx).toBeCloseTo((1600 - 506.25) / 2, 1);

		const tall = computeCoverCrop(488, 1500, 900, 900);
		expect(tall.sw).toBe(488);
		expect(tall.sh).toBe(488);
		expect(tall.sx).toBe(0);
		expect(tall.sy).toBeCloseTo((1500 - 488) / 2, 1);
	});

	it('computes aspect-preserving contain rects inside target boxes', () => {
		const strip = computeContainRect(488, 1450, 860, 1380);
		expect(strip.h).toBe(1380);
		expect(strip.w).toBeLessThan(860);

		const landscape = computeContainRect(1600, 900, 800, 1000);
		expect(landscape.w).toBe(800);
		expect(landscape.h).toBe(450);
	});

	it('sanitizes control characters and enforces studio label lengths', () => {
		expect(sanitizeStudioText('  Hello\n\u0000World  ', 20)).toBe('Hello World');
		expect(sanitizeStudioText('a'.repeat(50), 12)).toHaveLength(12);
	});

	it('formats default lock screen time cleanly', () => {
		const out = formatDefaultLockTime(new Date('2026-12-07T09:05:00'));
		expect(out.timeText).toBe('09:05');
		expect(out.dateText).toContain('December');
	});

	it('uses authentic 9:19.5 iPhone lock screen dimensions and 9:16 story dimensions', () => {
		expect(LOCK_WIDTH / LOCK_HEIGHT).toBeCloseTo(9 / 19.5, 3);
		expect(STORY_WIDTH / STORY_HEIGHT).toBeCloseTo(9 / 16, 3);
	});
});
