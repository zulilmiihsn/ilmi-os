import { describe, expect, it, vi } from 'vitest';
import { isDocumentFullscreen, toggleDocumentFullscreen } from './fullscreen';

describe('fullscreen helpers', () => {
	it('reports false when document is missing or not in fullscreen', () => {
		expect(isDocumentFullscreen(null)).toBe(false);
		expect(isDocumentFullscreen({ fullscreenElement: null })).toBe(false);
	});

	it('detects standard and webkit fullscreen elements', () => {
		const el = {};
		expect(isDocumentFullscreen({ fullscreenElement: el })).toBe(true);
		expect(
			isDocumentFullscreen({
				fullscreenElement: null,
				webkitFullscreenElement: el,
			})
		).toBe(true);
	});

	it('requests fullscreen when inactive and exits when active', async () => {
		const requestFullscreen = vi.fn().mockResolvedValue(undefined);
		const exitFullscreen = vi.fn().mockResolvedValue(undefined);
		const mockDoc = {
			fullscreenElement: null as object | null,
			documentElement: { requestFullscreen },
			exitFullscreen,
		};

		const entered = await toggleDocumentFullscreen(mockDoc);
		expect(entered).toBe(true);
		expect(requestFullscreen).toHaveBeenCalledTimes(1);

		mockDoc.fullscreenElement = {};
		const exited = await toggleDocumentFullscreen(mockDoc);
		expect(exited).toBe(false);
		expect(exitFullscreen).toHaveBeenCalledTimes(1);
	});

	it('falls back safely when requestFullscreen rejects', async () => {
		const mockDoc = {
			fullscreenElement: null,
			documentElement: {
				requestFullscreen: vi.fn().mockRejectedValue(new Error('Not allowed')),
			},
		};

		const result = await toggleDocumentFullscreen(mockDoc);
		expect(result).toBe(false);
	});
});
