import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareOrDownloadDataUrl } from './shareFile';

describe('shareOrDownloadDataUrl', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	function stubDocumentAnchor() {
		const anchor = { href: '', download: '', click: vi.fn() };
		const createElement = vi.fn(() => anchor);
		vi.stubGlobal('document', { createElement });
		return { anchor, createElement };
	}

	it('uses Web Share API with sanitized filename and returns shared on success', async () => {
		const { createElement } = stubDocumentAnchor();
		const blob = new Blob(['png-bytes'], { type: 'image/png' });
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ blob: vi.fn().mockResolvedValue(blob) }));
		const canShare = vi.fn().mockReturnValue(true);
		const share = vi.fn().mockResolvedValue(undefined);
		vi.stubGlobal('navigator', { canShare, share });

		const result = await shareOrDownloadDataUrl(
			'data:image/png;base64,AAAA',
			'my photo / 1!.png',
			'My Photo'
		);

		expect(result).toBe('shared');
		expect(canShare).toHaveBeenCalledTimes(1);
		expect(share).toHaveBeenCalledTimes(1);
		const shareArg = share.mock.calls[0]?.[0] as { files: File[]; title: string } | undefined;
		expect(shareArg?.title).toBe('My Photo');
		expect(shareArg?.files[0]?.name).toBe('my-photo---1-.png');
		expect(createElement).not.toHaveBeenCalled();
	});

	it('returns cancelled without triggering download fallback on AbortError', async () => {
		const { createElement } = stubDocumentAnchor();
		const blob = new Blob(['png-bytes'], { type: 'image/png' });
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ blob: vi.fn().mockResolvedValue(blob) }));
		const abortErr = new DOMException('User cancelled', 'AbortError');
		vi.stubGlobal('navigator', {
			canShare: vi.fn().mockReturnValue(true),
			share: vi.fn().mockRejectedValue(abortErr),
		});

		const result = await shareOrDownloadDataUrl('data:image/png;base64,AAAA', 'story.png', 'Story');

		expect(result).toBe('cancelled');
		expect(createElement).not.toHaveBeenCalled();
	});

	it('falls back to anchor download when navigator.share is unavailable', async () => {
		const { anchor, createElement } = stubDocumentAnchor();
		vi.stubGlobal('navigator', {});

		const result = await shareOrDownloadDataUrl(
			'data:image/png;base64,BBBB',
			'flappy score:12.png',
			'Score'
		);

		expect(result).toBe('downloaded');
		expect(createElement).toHaveBeenCalledWith('a');
		expect(anchor.href).toBe('data:image/png;base64,BBBB');
		expect(anchor.download).toBe('flappy-score-12.png');
		expect(anchor.click).toHaveBeenCalledTimes(1);
	});

	it('falls back to anchor download when Web Share fails with a non-abort error', async () => {
		const { anchor } = stubDocumentAnchor();
		const blob = new Blob(['png-bytes'], { type: 'image/png' });
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ blob: vi.fn().mockResolvedValue(blob) }));
		vi.stubGlobal('navigator', {
			canShare: vi.fn().mockReturnValue(true),
			share: vi.fn().mockRejectedValue(new Error('NotAllowedError')),
		});

		const result = await shareOrDownloadDataUrl('data:image/png;base64,CCCC', 'card.png', 'Card');

		expect(result).toBe('downloaded');
		expect(anchor.download).toBe('card.png');
		expect(anchor.click).toHaveBeenCalledTimes(1);
	});
});
