import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	createAppPreloader,
	DESKTOP_IDLE_PRELOAD_ORDER,
	IOS_IDLE_PRELOAD_ORDER,
	shouldSkipIdlePreload,
	type AppModuleLoader,
	type PreloadableAppName,
} from './appPreloader';

function makeMockLoaders(
	overrides?: Partial<Record<PreloadableAppName, AppModuleLoader>>
): Record<PreloadableAppName, ReturnType<typeof vi.fn<AppModuleLoader>>> {
	const allNames: PreloadableAppName[] = [
		'Calculator',
		'Notes',
		'Finder',
		'Files',
		'Terminal',
		'Settings',
		'Photos',
		'Clock',
		'Camera',
		'Calendar',
		'Mail',
		'Maps',
		'Messages',
		'Music',
		'Phone',
		'Safari',
		'Weather',
		'Reminders',
		'TextEdit',
		'ActivityMonitor',
		'Contacts',
		'VoiceMemos',
		'Compass',
		'Flappy',
	];

	const map = {} as Record<PreloadableAppName, ReturnType<typeof vi.fn<AppModuleLoader>>>;
	for (const name of allNames) {
		const impl = overrides?.[name] ?? (async () => ({ default: () => null }));
		map[name] = vi.fn<AppModuleLoader>(impl);
	}
	return map;
}

describe('appPreloader', () => {
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('excludes heavy Maps and Camera chunks from default idle preload orders', () => {
		expect(DESKTOP_IDLE_PRELOAD_ORDER).not.toContain('Maps');
		expect(DESKTOP_IDLE_PRELOAD_ORDER).not.toContain('Camera');
		expect(IOS_IDLE_PRELOAD_ORDER).not.toContain('Maps');
		expect(IOS_IDLE_PRELOAD_ORDER).not.toContain('Camera');
	});

	it('deduplicates repeated preload calls and ignores unknown or placeholder names', () => {
		const loaders = makeMockLoaders();
		const preloader = createAppPreloader(loaders);

		preloader.preload('Safari');
		preloader.preload('Safari');
		preloader.preload('placeholder');
		preloader.preload('NotARealApp');

		expect(loaders.Safari).toHaveBeenCalledTimes(1);
	});

	it('allows retry after a failed chunk load', async () => {
		let shouldFail = true;
		const loaders = makeMockLoaders({
			Notes: async () => {
				if (shouldFail) throw new Error('offline');
				return { default: () => null };
			},
		});
		const preloader = createAppPreloader(loaders);

		preloader.preload('Notes');
		await Promise.resolve();
		await Promise.resolve();

		shouldFail = false;
		preloader.preload('Notes');
		expect(loaders.Notes).toHaveBeenCalledTimes(2);
	});

	it('detects saveData and 2g connections via shouldSkipIdlePreload', () => {
		expect(shouldSkipIdlePreload({ connection: { saveData: true, effectiveType: '4g' } })).toBe(
			true
		);
		expect(shouldSkipIdlePreload({ connection: { saveData: false, effectiveType: '2g' } })).toBe(
			true
		);
		expect(
			shouldSkipIdlePreload({ connection: { saveData: false, effectiveType: 'slow-2g' } })
		).toBe(true);
		expect(shouldSkipIdlePreload({ connection: { saveData: false, effectiveType: '4g' } })).toBe(
			false
		);
	});

	it('uses requestIdleCallback when available and cancels it on cleanup', async () => {
		vi.useFakeTimers();
		const scheduledCallbacks: Array<() => void> = [];
		const requestIdleCallback = vi.fn((cb: () => void) => {
			scheduledCallbacks.push(cb);
			return scheduledCallbacks.length;
		});
		const cancelIdleCallback = vi.fn();
		vi.stubGlobal('window', { requestIdleCallback, cancelIdleCallback });
		vi.stubGlobal('navigator', { connection: { saveData: false, effectiveType: '4g' } });

		const loaders = makeMockLoaders();
		const preloader = createAppPreloader(loaders);

		const cancel = preloader.scheduleIdlePreload(['Finder', 'Safari'], {
			initialDelayMs: 100,
			stepDelayMs: 50,
			idleTimeoutMs: 500,
		});

		await vi.advanceTimersByTimeAsync(100);
		expect(requestIdleCallback).toHaveBeenCalledTimes(1);
		expect(loaders.Finder).not.toHaveBeenCalled();

		// Cancel while an idle callback is pending
		cancel();
		expect(cancelIdleCallback).toHaveBeenCalledWith(1);

		// Invoking a stale callback after cancel must be a no-op
		scheduledCallbacks[0]?.();
		expect(loaders.Finder).not.toHaveBeenCalled();
	});

	it('staggers idle preloads one by one and stops cleanly on cancel', async () => {
		vi.useFakeTimers();
		vi.stubGlobal('window', {});
		vi.stubGlobal('navigator', { connection: { saveData: false, effectiveType: '4g' } });

		const loaders = makeMockLoaders();
		const preloader = createAppPreloader(loaders);

		const cancel = preloader.scheduleIdlePreload(['Finder', 'Safari', 'Notes'], {
			initialDelayMs: 500,
			stepDelayMs: 100,
		});

		expect(loaders.Finder).not.toHaveBeenCalled();

		await vi.advanceTimersByTimeAsync(500);
		expect(loaders.Finder).toHaveBeenCalledTimes(1);
		expect(loaders.Safari).not.toHaveBeenCalled();

		await vi.advanceTimersByTimeAsync(100);
		expect(loaders.Safari).toHaveBeenCalledTimes(1);
		expect(loaders.Notes).not.toHaveBeenCalled();

		cancel();
		await vi.advanceTimersByTimeAsync(500);
		expect(loaders.Notes).not.toHaveBeenCalled();
	});

	it('skips idle preloading when saveData is enabled', async () => {
		vi.useFakeTimers();
		vi.stubGlobal('window', {});
		vi.stubGlobal('navigator', { connection: { saveData: true, effectiveType: '4g' } });

		const loaders = makeMockLoaders();
		const preloader = createAppPreloader(loaders);

		preloader.scheduleIdlePreload(['Finder', 'Safari'], { initialDelayMs: 10, stepDelayMs: 10 });
		await vi.advanceTimersByTimeAsync(200);

		expect(loaders.Finder).not.toHaveBeenCalled();
		expect(loaders.Safari).not.toHaveBeenCalled();
	});
});
