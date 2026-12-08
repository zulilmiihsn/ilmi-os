import type { AppComponentName } from '@/types';
import type { NetworkInformation } from '@/types/navigator';
import { isValidComponentName } from './componentNames';

export type PreloadableAppName = Exclude<AppComponentName, 'placeholder'>;
export type AppModuleLoader = () => Promise<unknown>;

/**
 * Lightweight apps preloaded during browser idle on macOS Desktop.
 * Heavy WebGL/media apps (`Maps` ~1MB MapLibre GL, `Camera`) stay intent-only
 * (preloaded on hover/focus/touchstart) to protect bandwidth and memory.
 */
export const DESKTOP_IDLE_PRELOAD_ORDER: readonly PreloadableAppName[] = [
	'Finder',
	'Safari',
	'Messages',
	'Mail',
	'Notes',
	'Photos',
	'Calendar',
	'Music',
	'Settings',
	'Calculator',
	'Clock',
	'Weather',
	'Reminders',
	'Terminal',
	'TextEdit',
	'ActivityMonitor',
	'Flappy',
];

/**
 * Lightweight apps preloaded during browser idle on iOS HomeScreen.
 * Excludes `Maps` and `Camera` so mobile RAM and cellular data stay lean.
 */
export const IOS_IDLE_PRELOAD_ORDER: readonly PreloadableAppName[] = [
	'Safari',
	'Music',
	'Messages',
	'Phone',
	'Photos',
	'Mail',
	'Notes',
	'Settings',
	'Calendar',
	'Clock',
	'Calculator',
	'Files',
	'Weather',
	'Reminders',
	'Contacts',
	'VoiceMemos',
	'Compass',
	'Flappy',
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

		const initialDelayMs = options?.initialDelayMs ?? 1200;
		const stepDelayMs = options?.stepDelayMs ?? 180;
		const idleTimeoutMs = options?.idleTimeoutMs ?? 1500;

		let cancelled = false;
		let index = 0;
		let timerId: ReturnType<typeof setTimeout> | null = null;
		let idleId: number | null = null;

		const scheduleNext = (delayMs: number) => {
			if (cancelled || index >= names.length) return;
			timerId = setTimeout(() => {
				timerId = null;
				if (cancelled) return;

				const runStep = () => {
					idleId = null;
					if (cancelled) return;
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

		scheduleNext(initialDelayMs);

		return () => {
			cancelled = true;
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
