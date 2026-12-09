export const MAX_RECENT_IOS_APPS = 8;

/** Pushes an app to the front of the MRU multitasking stack (deduplicated, capped). */
export function pushRecentApp(
	recent: readonly string[],
	appId: string,
	max = MAX_RECENT_IOS_APPS
): string[] {
	if (!appId) return [...recent];
	const next = [appId, ...recent.filter(id => id !== appId)];
	return next.slice(0, Math.max(1, max));
}

/** Removes a closed/swiped-away app from the multitasking stack. */
export function removeRecentApp(recent: readonly string[], appId: string): string[] {
	return recent.filter(id => id !== appId);
}

export interface BottomSwipeDecisionInput {
	swipeUpPx: number;
	elapsedMs: number;
	minDistancePx?: number;
	minHoldMs?: number;
	maxFlickVelocity?: number;
}

/**
 * Distinguishes iOS "swipe up and pause" (App Switcher) from a quick upward
 * flick home (zoom back into app icon).
 */
export function shouldOpenAppSwitcherOnBottomSwipe({
	swipeUpPx,
	elapsedMs,
	minDistancePx = 52,
	minHoldMs = 260,
	maxFlickVelocity = 0.55,
}: BottomSwipeDecisionInput): boolean {
	if (swipeUpPx < minDistancePx) return false;
	if (elapsedMs < minHoldMs) return false;
	const velocity = swipeUpPx / Math.max(1, elapsedMs);
	return velocity < maxFlickVelocity;
}
