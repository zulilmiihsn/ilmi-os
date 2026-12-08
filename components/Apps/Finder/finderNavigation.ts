const FINDER_NAVIGATE_EVENT = 'ilmi:finder-navigate';

let pendingFolderId: string | null | undefined = undefined;

export function requestFinderNavigation(folderId: string | null): void {
	pendingFolderId = folderId;
	if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
		window.dispatchEvent(
			new CustomEvent<string | null>(FINDER_NAVIGATE_EVENT, { detail: folderId })
		);
	}
}

export function consumePendingFinderFolder(): string | null | undefined {
	const value = pendingFolderId;
	pendingFolderId = undefined;
	return value;
}

export function subscribeFinderNavigation(listener: (folderId: string | null) => void): () => void {
	if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
		return () => {};
	}
	const handler = (event: Event) => {
		const target = (event as CustomEvent<string | null>).detail ?? null;
		pendingFolderId = undefined;
		listener(target);
	};
	window.addEventListener(FINDER_NAVIGATE_EVENT, handler);
	return () => window.removeEventListener(FINDER_NAVIGATE_EVENT, handler);
}
