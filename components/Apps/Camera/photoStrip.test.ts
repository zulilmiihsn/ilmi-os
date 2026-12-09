import { describe, expect, it } from 'vitest';
import { computeStripCoverCrop, computeStripLayout, STRIP_SHOT_COUNT } from './photoStrip';

describe('photoStrip layout math', () => {
	it('computes 4 vertical non-overlapping frame positions with archival footer', () => {
		const layout = computeStripLayout(640, 480);
		expect(layout.frameRects).toHaveLength(STRIP_SHOT_COUNT);
		expect(layout.frameWidth).toBe(440);
		expect(layout.frameHeight).toBe(330);
		expect(layout.canvasWidth).toBe(488);
		expect(layout.frameRects[0]?.y).toBe(24);
		expect(layout.frameRects[1]?.y).toBe(24 + 330 + 16);
		expect(layout.canvasHeight).toBeGreaterThan(
			(layout.frameRects[3]?.y ?? 0) + layout.frameHeight
		);
	});

	it('clamps extreme aspect ratios and zero/negative dimensions safely', () => {
		const wide = computeStripLayout(2000, 200, 4);
		expect(wide.frameHeight).toBe(Math.round(wide.frameWidth * 0.55));
		const fallback = computeStripLayout(0, 0, 2);
		expect(fallback.frameRects).toHaveLength(2);
		expect(fallback.frameHeight).toBe(Math.round(fallback.frameWidth * 0.75));
		const negative = computeStripLayout(-640, -480, 0);
		expect(negative.frameRects).toHaveLength(1);
		expect(negative.frameHeight).toBe(Math.round(negative.frameWidth * 0.75));
	});

	it('supports 2x2 polaroid grid and thermal receipt strip themes', () => {
		const grid = computeStripLayout(640, 480, 4, 'polaroid2x2');
		expect(grid.frameRects).toHaveLength(4);
		expect(grid.frameRects[0]?.x).toBeLessThan(grid.frameRects[1]?.x ?? 0);
		expect(grid.frameRects[0]?.y).toBe(grid.frameRects[1]?.y);
		expect(grid.frameRects[2]?.y).toBeGreaterThan(grid.frameRects[0]?.y ?? 0);

		const receipt = computeStripLayout(640, 480, 4, 'receipt');
		const film = computeStripLayout(640, 480, 4, 'film');
		expect(receipt.canvasHeight).toBeGreaterThan(film.canvasHeight);
	});

	it('center-crops mismatched aspect ratios with object-cover math instead of squishing frames', () => {
		// Tall 9:16 portrait mobile selfie into clamped 440x528 slot
		const portraitLayout = computeStripLayout(720, 1280, 4, 'film');
		const portraitCrop = computeStripCoverCrop(
			720,
			1280,
			portraitLayout.frameWidth,
			portraitLayout.frameHeight
		);
		expect(portraitCrop.sx).toBe(0);
		expect(portraitCrop.sw).toBe(720);
		expect(portraitCrop.sy).toBeGreaterThan(0);
		expect(portraitCrop.sw / portraitCrop.sh).toBeCloseTo(
			portraitLayout.frameWidth / portraitLayout.frameHeight,
			4
		);

		// Ultrawide 21:9 shot into clamped 440x242 slot
		const wideLayout = computeStripLayout(2100, 900, 4, 'film');
		const wideCrop = computeStripCoverCrop(
			2100,
			900,
			wideLayout.frameWidth,
			wideLayout.frameHeight
		);
		expect(wideCrop.sy).toBe(0);
		expect(wideCrop.sh).toBe(900);
		expect(wideCrop.sx).toBeGreaterThan(0);
		expect(wideCrop.sw / wideCrop.sh).toBeCloseTo(
			wideLayout.frameWidth / wideLayout.frameHeight,
			4
		);

		// Matching 4:3 shot needs zero cropping
		expect(computeStripCoverCrop(640, 480, 440, 330)).toEqual({
			sx: 0,
			sy: 0,
			sw: 640,
			sh: 480,
		});

		// Zero and negative source/destination dimensions return safe non-negative rects
		expect(computeStripCoverCrop(0, 0, 440, 330)).toEqual({ sx: 0, sy: 0, sw: 0, sh: 0 });
		expect(computeStripCoverCrop(-320, -240, 440, 330)).toEqual({ sx: 0, sy: 0, sw: 0, sh: 0 });
		expect(computeStripCoverCrop(640, 480, 0, -100)).toEqual({ sx: 0, sy: 0, sw: 640, sh: 480 });
	});
});
