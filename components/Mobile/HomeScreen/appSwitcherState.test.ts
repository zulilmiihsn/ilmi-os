import { describe, expect, it } from 'vitest';
import {
	pushRecentApp,
	removeRecentApp,
	shouldOpenAppSwitcherOnBottomSwipe,
} from './appSwitcherState';

describe('appSwitcherState', () => {
	it('maintains deduplicated MRU order and respects cap', () => {
		let stack: string[] = [];
		stack = pushRecentApp(stack, 'notes', 3);
		stack = pushRecentApp(stack, 'music', 3);
		stack = pushRecentApp(stack, 'settings', 3);
		expect(stack).toEqual(['settings', 'music', 'notes']);

		// Re-opening moves to front without duplicate
		stack = pushRecentApp(stack, 'notes', 3);
		expect(stack).toEqual(['notes', 'settings', 'music']);

		// Pushing beyond cap evicts oldest
		stack = pushRecentApp(stack, 'safari', 3);
		expect(stack).toEqual(['safari', 'notes', 'settings']);
	});

	it('removes swiped-away apps cleanly', () => {
		expect(removeRecentApp(['safari', 'notes', 'music'], 'notes')).toEqual(['safari', 'music']);
		expect(removeRecentApp(['safari'], 'unknown')).toEqual(['safari']);
	});

	it('opens App Switcher on deliberate swipe-up + pause and keeps quick flick for Home', () => {
		// Deliberate drag up + pause
		expect(shouldOpenAppSwitcherOnBottomSwipe({ swipeUpPx: 80, elapsedMs: 360 })).toBe(true);
		// Quick flick up -> zoom straight back to Home icon
		expect(shouldOpenAppSwitcherOnBottomSwipe({ swipeUpPx: 90, elapsedMs: 120 })).toBe(false);
		// Fast fling even if slightly longer -> Home
		expect(shouldOpenAppSwitcherOnBottomSwipe({ swipeUpPx: 260, elapsedMs: 280 })).toBe(false);
		// Too short -> snap back open
		expect(shouldOpenAppSwitcherOnBottomSwipe({ swipeUpPx: 30, elapsedMs: 400 })).toBe(false);
	});
});
