import type { AppMetadata } from '@/types';
import { isIosApp, isMacosApp } from '@/types';
import { isImageWallpaper } from '@/stores/settings';

export type BootPlatform = 'macos' | 'ios';

export interface BootAssetEntry {
	url: string;
	weight: number;
}

export const INITIAL_BOOT_PROGRESS = 0.08;
const DEFAULT_BOOT_TIMEOUT_MS = 4500;
const WALLPAPER_WEIGHT = 4;
const SHELL_CHUNK_WEIGHT = 3;
const ICON_WEIGHT = 1;

/**
 * Collect deduplicated visual assets required for first-frame paint on the target shell.
 * Image wallpaper comes first with higher weight; platform icons follow.
 */
export function collectBootAssetEntries(
	platform: BootPlatform,
	wallpaper: string,
	apps: readonly AppMetadata[]
): BootAssetEntry[] {
	const seen = new Set<string>();
	const entries: BootAssetEntry[] = [];

	if (isImageWallpaper(wallpaper) && !seen.has(wallpaper)) {
		seen.add(wallpaper);
		entries.push({ url: wallpaper, weight: WALLPAPER_WEIGHT });
	}

	const matchesPlatform = platform === 'ios' ? isIosApp : isMacosApp;
	for (const app of apps) {
		if (!matchesPlatform(app)) continue;
		if (!app.icon.startsWith('/') || app.icon.startsWith('//')) continue;
		if (seen.has(app.icon)) continue;
		seen.add(app.icon);
		entries.push({ url: app.icon, weight: ICON_WEIGHT });
	}

	return entries;
}

export type ImageLoader = (url: string) => Promise<unknown>;

function defaultLoadImage(url: string): Promise<HTMLImageElement | null> {
	if (typeof window === 'undefined' || typeof window.Image === 'undefined') {
		return Promise.resolve(null);
	}

	return new Promise(resolve => {
		const img = new window.Image();
		img.decoding = 'async';

		let settled = false;
		const finish = (result: HTMLImageElement | null) => {
			if (settled) return;
			settled = true;
			img.onload = null;
			img.onerror = null;
			resolve(result);
		};

		img.onload = () => {
			if (typeof img.decode === 'function') {
				img.decode().then(
					() => finish(img),
					() => finish(img)
				);
			} else {
				finish(img);
			}
		};
		img.onerror = () => finish(null);
		img.src = url;

		if (img.complete && img.naturalWidth > 0) {
			if (typeof img.decode === 'function') {
				img.decode().then(
					() => finish(img),
					() => finish(img)
				);
			} else {
				finish(img);
			}
		}
	});
}

export interface PreloadBootOptions<TShell> {
	platform: BootPlatform;
	wallpaper: string;
	apps: readonly AppMetadata[];
	loadShell: () => Promise<TShell>;
	onProgress?: (progress: number) => void;
	timeoutMs?: number;
	loadImage?: ImageLoader;
}

export interface PreloadBootResult<TShell> {
	shell: TShell;
	images: unknown[];
	timedOut: boolean;
}

/**
 * Preload the target shell module together with the active wallpaper and visible app icons.
 * Always resolves (even if individual images fail or exceed timeoutMs) once the shell loads.
 */
export async function preloadBootAssets<TShell>(
	options: PreloadBootOptions<TShell>
): Promise<PreloadBootResult<TShell>> {
	const {
		platform,
		wallpaper,
		apps,
		loadShell,
		onProgress,
		timeoutMs = DEFAULT_BOOT_TIMEOUT_MS,
		loadImage = defaultLoadImage,
	} = options;

	const assets = collectBootAssetEntries(platform, wallpaper, apps);
	const totalWeight = SHELL_CHUNK_WEIGHT + assets.reduce((sum, entry) => sum + entry.weight, 0);
	let completedWeight = 0;

	const report = (delta: number) => {
		completedWeight = Math.min(totalWeight, completedWeight + delta);
		if (!onProgress) return;
		const scaled =
			INITIAL_BOOT_PROGRESS + (completedWeight / totalWeight) * (1 - INITIAL_BOOT_PROGRESS);
		onProgress(Math.min(1, scaled));
	};

	const images: unknown[] = [];

	const shellPromise = loadShell().then(shell => {
		report(SHELL_CHUNK_WEIGHT);
		return shell;
	});

	const assetsPromise = Promise.all(
		assets.map(entry =>
			loadImage(entry.url)
				.then(img => {
					if (img) images.push(img);
					report(entry.weight);
				})
				.catch(() => {
					report(entry.weight);
				})
		)
	);

	let timedOut = false;
	let timerId: ReturnType<typeof setTimeout> | null = null;
	const timeoutPromise = new Promise<void>(resolve => {
		timerId = setTimeout(() => {
			timedOut = true;
			resolve();
		}, timeoutMs);
	});

	// Always wait for the shell chunk so we have a renderable component,
	// while capping visual asset waiting at timeoutMs so slow/offline networks never hang boot.
	const shell = await shellPromise;
	await Promise.race([assetsPromise, timeoutPromise]);
	if (timerId !== null) {
		clearTimeout(timerId);
	}

	onProgress?.(1);
	return { shell, images, timedOut };
}
