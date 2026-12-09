import { describe, expect, it, vi } from 'vitest';
import {
	computeCoverCrop,
	drawBarcodeBars,
	sanitizeCanvasText,
	type BarcodeCanvasContext,
} from './canvasUtils';

describe('canvasUtils', () => {
	describe('computeCoverCrop', () => {
		it('trims left/right evenly when source is wider than destination', () => {
			const crop = computeCoverCrop(1600, 900, 1080, 1920);
			expect(crop.sy).toBe(0);
			expect(crop.sh).toBe(900);
			expect(crop.sw).toBeCloseTo(506.25, 2);
			expect(crop.sx).toBeCloseTo((1600 - 506.25) / 2, 2);
		});

		it('trims top/bottom evenly when source is taller than destination', () => {
			const crop = computeCoverCrop(488, 1500, 900, 900);
			expect(crop.sx).toBe(0);
			expect(crop.sw).toBe(488);
			expect(crop.sh).toBe(488);
			expect(crop.sy).toBeCloseTo((1500 - 488) / 2, 2);
		});

		it('returns full frame without cropping when aspect ratios match', () => {
			expect(computeCoverCrop(640, 480, 440, 330)).toEqual({
				sx: 0,
				sy: 0,
				sw: 640,
				sh: 480,
			});
		});

		it('handles zero and negative dimensions safely without NaN or Infinity', () => {
			expect(computeCoverCrop(0, 480, 440, 330)).toEqual({ sx: 0, sy: 0, sw: 0, sh: 480 });
			expect(computeCoverCrop(-100, -50, 440, 330)).toEqual({ sx: 0, sy: 0, sw: 0, sh: 0 });
			expect(computeCoverCrop(640, 480, 0, 330)).toEqual({ sx: 0, sy: 0, sw: 640, sh: 480 });
			expect(computeCoverCrop(640, 480, 440, -10)).toEqual({ sx: 0, sy: 0, sw: 640, sh: 480 });
		});
	});

	describe('sanitizeCanvasText', () => {
		it('strips control characters, collapses whitespace, and caps length', () => {
			expect(sanitizeCanvasText('  Hello\n\t\u0000World\u007f  ', 20)).toBe('Hello World');
			expect(sanitizeCanvasText('abcdefghij', 5)).toBe('abcde');
			expect(sanitizeCanvasText('test', 0)).toBe('');
			expect(sanitizeCanvasText('test', -4)).toBe('');
		});
	});

	describe('drawBarcodeBars', () => {
		it('draws deterministic bars with configured count, min width, and fill style', () => {
			const fillRect = vi.fn();
			const ctx: BarcodeCanvasContext = {
				fillStyle: '',
				fillRect,
			};

			drawBarcodeBars(ctx, 10, 20, 200, 40, {
				bars: 10,
				minBarWidth: 2,
				fillStyle: '#18181b',
			});

			expect(ctx.fillStyle).toBe('#18181b');
			expect(fillRect).toHaveBeenCalledTimes(10);
			const firstCall = fillRect.mock.calls[0];
			expect(firstCall?.[0]).toBe(10);
			expect(firstCall?.[1]).toBe(20);
			expect(firstCall?.[2]).toBeGreaterThanOrEqual(2);
			expect(firstCall?.[3]).toBe(40);
		});

		it('does nothing when width or height is non-positive', () => {
			const fillRect = vi.fn();
			const ctx: BarcodeCanvasContext = { fillStyle: '', fillRect };
			drawBarcodeBars(ctx, 0, 0, 0, 40);
			drawBarcodeBars(ctx, 0, 0, 100, -5);
			expect(fillRect).not.toHaveBeenCalled();
		});
	});
});
