import { describe, expect, it } from 'vitest';
import { shouldCommitEdgeSwipeBack } from './useEdgeSwipeBack';

describe('shouldCommitEdgeSwipeBack', () => {
	it('commits on a deliberate rightward swipe starting from the left edge', () => {
		expect(shouldCommitEdgeSwipeBack({ startX: 14, dx: 82, dy: 12, elapsedMs: 260 })).toBe(true);
	});

	it('commits on a quick rightward flick from the left edge', () => {
		expect(shouldCommitEdgeSwipeBack({ startX: 8, dx: 42, dy: 6, elapsedMs: 80 })).toBe(true);
	});

	it('rejects swipes starting outside the left edge zone', () => {
		expect(shouldCommitEdgeSwipeBack({ startX: 48, dx: 120, dy: 4, elapsedMs: 180 })).toBe(false);
	});

	it('rejects vertical scrolls or leftward swipes', () => {
		expect(shouldCommitEdgeSwipeBack({ startX: 10, dx: 50, dy: 70, elapsedMs: 180 })).toBe(false);
		expect(shouldCommitEdgeSwipeBack({ startX: 10, dx: -80, dy: 0, elapsedMs: 180 })).toBe(false);
	});

	it('rejects short slow drags below threshold', () => {
		expect(shouldCommitEdgeSwipeBack({ startX: 10, dx: 28, dy: 2, elapsedMs: 240 })).toBe(false);
	});
});
