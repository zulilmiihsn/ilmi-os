import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	acquireDarkStatusBar,
	isDarkStatusBarActive,
	resetDarkStatusBarForTests,
	subscribeDarkStatusBar,
} from './useDarkStatusBar';

describe('useDarkStatusBar ref-counted override', () => {
	afterEach(() => {
		resetDarkStatusBarForTests();
	});

	it('activates on first acquire, stays active for nested modals, and restores on last release', () => {
		const listener = vi.fn();
		const unsubscribe = subscribeDarkStatusBar(listener);

		expect(isDarkStatusBarActive()).toBe(false);

		const releaseOuter = acquireDarkStatusBar();
		expect(isDarkStatusBarActive()).toBe(true);
		expect(listener).toHaveBeenCalledTimes(1);

		const releaseInner = acquireDarkStatusBar();
		expect(isDarkStatusBarActive()).toBe(true);
		expect(listener).toHaveBeenCalledTimes(1);

		releaseInner();
		expect(isDarkStatusBarActive()).toBe(true);
		expect(listener).toHaveBeenCalledTimes(1);

		// Double-release is idempotent and must not decrement outer holder
		releaseInner();
		expect(isDarkStatusBarActive()).toBe(true);

		releaseOuter();
		expect(isDarkStatusBarActive()).toBe(false);
		expect(listener).toHaveBeenCalledTimes(2);

		unsubscribe();
	});
});
