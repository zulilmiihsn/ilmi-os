'use client';

import { useEffect, useSyncExternalStore } from 'react';

let activeDarkOverlayCount = 0;
const listeners = new Set<() => void>();

function notify(): void {
	for (const listener of listeners) {
		listener();
	}
}

export function subscribeDarkStatusBar(listener: () => void): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

export function isDarkStatusBarActive(): boolean {
	return activeDarkOverlayCount > 0;
}

export function acquireDarkStatusBar(): () => void {
	activeDarkOverlayCount += 1;
	if (activeDarkOverlayCount === 1) notify();
	let released = false;
	return () => {
		if (released) return;
		released = true;
		activeDarkOverlayCount = Math.max(0, activeDarkOverlayCount - 1);
		if (activeDarkOverlayCount === 0) notify();
	};
}

export function resetDarkStatusBarForTests(): void {
	activeDarkOverlayCount = 0;
	listeners.clear();
}

/**
 * Requests a dark iOS status bar + light home indicator while a full-screen
 * dark surface (PhotoViewer, Share Studio, Now Playing, Active Call, Satellite
 * Maps) is active in Light Mode. Ref-counted so nested modals restore cleanly.
 */
export function useDarkStatusBar(active = true): void {
	useEffect(() => {
		if (!active) return;
		return acquireDarkStatusBar();
	}, [active]);
}

export function useIsDarkStatusBarOverride(): boolean {
	return useSyncExternalStore(
		subscribeDarkStatusBar,
		isDarkStatusBarActive,
		() => false
	);
}
