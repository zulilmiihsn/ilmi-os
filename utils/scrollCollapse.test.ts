import { describe, expect, it } from 'vitest';
import { nextTabBarCollapsed } from './scrollCollapse';

describe('nextTabBarCollapsed', () => {
	it('stays expanded near the top regardless of scroll direction', () => {
		expect(nextTabBarCollapsed(true, 0, 120)).toBe(false);
		expect(nextTabBarCollapsed(true, 16, 40)).toBe(false);
		expect(nextTabBarCollapsed(false, 12, 0)).toBe(false);
	});

	it('collapses when scrolling down past the threshold', () => {
		expect(nextTabBarCollapsed(false, 60, 20)).toBe(true);
	});

	it('expands immediately when scrolling upward past deadzone', () => {
		expect(nextTabBarCollapsed(true, 80, 100)).toBe(false);
	});

	it('holds previous state inside small jitter deadzone', () => {
		expect(nextTabBarCollapsed(false, 50, 45)).toBe(false);
		expect(nextTabBarCollapsed(true, 95, 100)).toBe(true);
	});

	it('handles non-finite values safely by staying expanded', () => {
		expect(nextTabBarCollapsed(true, Number.NaN, 50)).toBe(false);
	});
});
