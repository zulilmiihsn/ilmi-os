import { describe, expect, it } from 'vitest';
import { computeStripLayout, STRIP_SHOT_COUNT } from './photoStrip';

describe('photoStrip layout math', () => {
	it('computes 4 vertical non-overlapping frame positions with archival footer', () => {
		const layout = computeStripLayout(640, 480);
		expect(layout.frameY).toHaveLength(STRIP_SHOT_COUNT);
		expect(layout.frameWidth).toBe(440);
		expect(layout.frameHeight).toBe(330);
		expect(layout.canvasWidth).toBe(488);
		expect(layout.frameY[0]).toBe(24);
		expect(layout.frameY[1]).toBe(24 + 330 + 16);
		expect(layout.canvasHeight).toBeGreaterThan((layout.frameY[3] ?? 0) + layout.frameHeight);
	});

	it('clamps extreme aspect ratios safely', () => {
		const wide = computeStripLayout(2000, 200, 4);
		expect(wide.frameHeight).toBe(Math.round(wide.frameWidth * 0.55));
		const fallback = computeStripLayout(0, 0, 2);
		expect(fallback.frameY).toHaveLength(2);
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
});
