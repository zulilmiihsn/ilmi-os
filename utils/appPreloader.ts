import type { AppComponentName } from '@/types';
import type { NetworkInformation } from '@/types/navigator';
import { isValidComponentName } from './componentNames';

export type PreloadableAppName = Exclude<AppComponentName, 'placeholder'>;
export type AppModuleLoader = () => Promise<unknown>;

/**
 * Core apps preloaded during browser idle on macOS Desktop.
 * Remaining apps preload on hover/focus/touchstart intent so initial memory,
 * CPU parse time, and bandwidth stay minimal.
 */
export const DESKTOP_IDLE_PRELOAD_ORDER: readonly PreloadableAppName[] = [
	'Finder',
	'Safari',
	'Notes',
	'Settings',
	'Music',
];

/**
 * Core apps preloaded during browser idle on iOS HomeScreen.
 * Remaining apps preload on touch/pointer intent to keep mobile RAM lean.
 */
export const IOS_IDLE_PRELOAD_ORDER: readonly PreloadableAppName[] = [
	'Safari',
	'Settings',
	'Notes',
	'Music',
	'Messages',
];

export interface IdlePreloadOptions {
	initialDelayMs?: number;
	stepDelayMs?: number;
	idleTimeoutMs?: number;
}

export interface NavigatorWithConnection {
	connection?: Pick<NetworkInformation, 'saveData' | 'effectiveType'>;
	mozConnection?: Pick<NetworkInformation, 'saveData' | 'effectiveType'>;
	webkitConnection?: Pick<NetworkInformation, 'saveData' | 'effectiveType'>;
}

export function shouldSkipIdlePreload(nav?: NavigatorWithConnection): boolean {
	const currentNav = nav ?? (typeof navigator !== 'undefined' ? navigator : undefined);
	if (!currentNav) return false;
	const conn = currentNav.connection ?? currentNav.mozConnection ?? currentNav.webkitConnection;
	if (!conn) return false;
	if (conn.saveData) return true;
	return conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
}

export function createAppPreloader(loaders: Readonly<Record<PreloadableAppName, AppModuleLoader>>) {
	const loadedOrPending = new Set<PreloadableAppName>();

	const preload = (componentName: AppComponentName | string): void => {
		if (!isValidComponentName(componentName)) return;
		if (loadedOrPending.has(componentName)) return;

		const loader = loaders[componentName];
		loadedOrPending.add(componentName);
		void loader().catch(() => {
			// Allow retry later if a transient network error occurred.
			loadedOrPending.delete(componentName);
		});
	};

	const preloadAsync = (componentName: PreloadableAppName): Promise<void> => {
		if (loadedOrPending.has(componentName)) return Promise.resolve();

		const loader = loaders[componentName];
		loadedOrPending.add(componentName);
		return loader()
			.then(() => undefined)
			.catch(() => {
				loadedOrPending.delete(componentName);
			});
	};

	/**
	 * Staggers background preloads one chunk per idle window so animations
	 * (Desktop transitions, HomeScreen swipes, Dock magnification) never drop frames.
	 */
	const scheduleIdlePreload = (
		names: readonly PreloadableAppName[],
		options?: IdlePreloadOptions
	): (() => void) => {
		if (typeof window === 'undefined' || names.length === 0 || shouldSkipIdlePreload()) {
			return () => {};
		}

		const initialDelayMs = options?.initialDelayMs ?? 2200;
		const stepDelayMs = options?.stepDelayMs ?? 350;
		const idleTimeoutMs = options?.idleTimeoutMs ?? 1500;

		let cancelled = false;
		let waitingForVisible = false;
		let index = 0;
		let timerId: ReturnType<typeof setTimeout> | null = null;
		let idleId: number | null = null;

		const scheduleNext = (delayMs: number) => {
			if (cancelled || index >= names.length) return;
			if (typeof document !== 'undefined' && document.hidden) {
				waitingForVisible = true;
				return;
			}
			timerId = setTimeout(() => {
				timerId = null;
				if (cancelled) return;

				const runStep = () => {
					idleId = null;
					if (cancelled) return;
					if (typeof document !== 'undefined' && document.hidden) {
						waitingForVisible = true;
						return;
					}
					while (index < names.length) {
						const nextName = names[index];
						index += 1;
						if (nextName && !loadedOrPending.has(nextName)) {
							void preloadAsync(nextName).finally(() => {
								scheduleNext(stepDelayMs);
							});
							return;
						}
					}
				};

				if (typeof window.requestIdleCallback === 'function') {
					idleId = window.requestIdleCallback(runStep, { timeout: idleTimeoutMs });
				} else {
					runStep();
				}
			}, delayMs);
		};

		const onVisibilityChange = () => {
			if (cancelled || !waitingForVisible) return;
			if (typeof document !== 'undefined' && !document.hidden) {
				waitingForVisible = false;
				scheduleNext(stepDelayMs);
			}
		};

		if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
			document.addEventListener('visibilitychange', onVisibilityChange);
		}

		scheduleNext(initialDelayMs);

		return () => {
			cancelled = true;
			if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
				document.removeEventListener('visibilitychange', onVisibilityChange);
			}
			if (timerId !== null) {
				clearTimeout(timerId);
				timerId = null;
			}
			if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
				window.cancelIdleCallback(idleId);
				idleId = null;
			}
		};
	};

	return { preload, scheduleIdlePreload };
}
