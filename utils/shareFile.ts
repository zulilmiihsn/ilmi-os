export type ShareDataUrlResult = 'shared' | 'cancelled' | 'downloaded';

function isShareAbortError(err: unknown): boolean {
	if (
		typeof DOMException !== 'undefined' &&
		err instanceof DOMException &&
		err.name === 'AbortError'
	) {
		return true;
	}
	return err instanceof Error && err.name === 'AbortError';
}

/** Share via native mobile Share Sheet when supported, otherwise trigger instant download. */
export async function shareOrDownloadDataUrl(
	dataUrl: string,
	filename: string,
	title: string
): Promise<ShareDataUrlResult> {
	const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '-');
	if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
		try {
			const res = await fetch(dataUrl);
			const blob = await res.blob();
			const file = new File([blob], safeName, { type: blob.type || 'image/png' });
			if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
				await navigator.share({ files: [file], title });
				return 'shared';
			}
		} catch (err) {
			// User cancelled native share sheet -> do not force fallback download
			if (isShareAbortError(err)) {
				return 'cancelled';
			}
		}
	}

	const link = document.createElement('a');
	link.href = dataUrl;
	link.download = safeName;
	link.click();
	return 'downloaded';
}
