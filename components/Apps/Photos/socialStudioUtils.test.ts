import { describe, expect, it } from 'vitest';
import {
	LOCK_HEIGHT,
	LOCK_WIDTH,
	MAX_STORY_SUBJECT_SCALE,
	MIN_STORY_SUBJECT_SCALE,
	STORY_HEIGHT,
	STORY_WIDTH,
	clampStorySubjectScale,
	computeContainRect,
	computeCoverCrop,
	computeScaledStoryBox,
	formatDefaultLockTime,
	sanitizeStudioText,
	wrapCanvasTextLines,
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

	it('clamps story subject scale and resizes photo strips proportionally without distortion', () => {
		expect(clampStorySubjectScale(undefined)).toBe(1);
		expect(clampStorySubjectScale(Number.NaN)).toBe(1);
		expect(clampStorySubjectScale(0.1)).toBe(MIN_STORY_SUBJECT_SCALE);
		expect(clampStorySubjectScale(3)).toBe(MAX_STORY_SUBJECT_SCALE);

		const stripW = 488;
		const stripH = 2248;
		const small = computeScaledStoryBox(stripW, stripH, 820, 1340, 0.6);
		const normal = computeScaledStoryBox(stripW, stripH, 820, 1340, 1);
		const large = computeScaledStoryBox(stripW, stripH, 820, 1340, 1.25);

		expect(small.h).toBeLessThan(normal.h);
		expect(large.h).toBeGreaterThan(normal.h);
		expect(large.h).toBeLessThanOrEqual(STORY_HEIGHT - 260);
		expect(small.w / small.h).toBeCloseTo(stripW / stripH, 2);
		expect(large.w / large.h).toBeCloseTo(stripW / stripH, 2);
	});

	it('wraps notification copy cleanly across multiple words on line 2 and truncates overflow with ellipsis', () => {
		const measure = (value: string) => value.length * 10;

		// Fits across 2 lines without dropping words on line 2
		const twoLines = wrapCanvasTextLines('hello world this fits', 110, 2, measure);
		expect(twoLines).toEqual(['hello world', 'this fits']);

		// Multiple words fit on line 2, and excess words truncate with an ellipsis within maxWidth
		const truncated = wrapCanvasTextLines(
			'wait you built this entire operating system inside a browser tab',
			160,
			2,
			measure
		);
		expect(truncated).toHaveLength(2);
		expect(truncated[0]).toBe('wait you built');
		expect(truncated[1]?.split(' ').length).toBeGreaterThan(1);
		expect(truncated[1]?.endsWith('…')).toBe(true);
		expect(measure(truncated[1] ?? '')).toBeLessThanOrEqual(160);

		// Empty input returns no lines
		expect(wrapCanvasTextLines('   ', 160, 2, measure)).toEqual([]);
	});
});
