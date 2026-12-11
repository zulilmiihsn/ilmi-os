import { describe, it, expect, vi } from 'vitest';
import type { AppMetadata } from '@/types';
import { collectBootAssetEntries, preloadBootAssets, INITIAL_BOOT_PROGRESS } from './bootPreload';

const SAMPLE_APPS: AppMetadata[] = [
	{
		id: 'finder',
		name: 'Finder',
		icon: '/media/Finder.svg',
		component: 'Finder',
		platform: 'macos',
		showInDock: true,
		showOnDesktop: false,
	},
	{
		id: 'safari',
		name: 'Safari',
		icon: '/media/Safari.webp',
		component: 'Safari',
		platform: 'both',
		showInDock: true,
		showOnDesktop: false,
	},
	{
		id: 'files',
		name: 'Files',
		icon: '/media/Files.webp',
		component: 'Files',
		platform: 'ios',
		showInDock: false,
		showOnDesktop: true,
	},
	{
		id: 'dup-safari',
		name: 'Safari Copy',
		icon: '/media/Safari.webp',
		component: 'Safari',
		platform: 'both',
		showInDock: false,
		showOnDesktop: false,
	},
];

describe('collectBootAssetEntries', () => {
	it('places image wallpaper first and filters icons by platform with deduplication', () => {
		const iosEntries = collectBootAssetEntries('ios', '/media/ios-26-1.webp', SAMPLE_APPS);
		expect(iosEntries.map(e => e.url)).toEqual([
			'/media/ios-26-1.webp',
			'/media/Safari.webp',
			'/media/Files.webp',
		]);
		expect(iosEntries[0]?.weight).toBeGreaterThan(iosEntries[1]?.weight ?? 0);

		const macEntries = collectBootAssetEntries('macos', '/media/macos-tahoe.webp', SAMPLE_APPS);
		expect(macEntries.map(e => e.url)).toEqual([
			'/media/macos-tahoe.webp',
			'/media/Finder.svg',
			'/media/Safari.webp',
		]);
	});

	it('skips CSS gradient wallpapers', () => {
		const entries = collectBootAssetEntries(
			'ios',
			'linear-gradient(135deg, #111 0%, #222 100%)',
			SAMPLE_APPS
		);
		expect(entries.map(e => e.url)).toEqual(['/media/Safari.webp', '/media/Files.webp']);
	});
});

describe('preloadBootAssets', () => {
	it('reports monotonic progress from initial floor to 1 and survives image errors', async () => {
		const progressValues: number[] = [];
		const loadImage = vi.fn(async (url: string) => {
			if (url.includes('Files')) throw new Error('network error');
			return { src: url };
		});

		const result = await preloadBootAssets({
			platform: 'ios',
			wallpaper: '/media/ios-26-1.webp',
			apps: SAMPLE_APPS,
			loadShell: async () => 'HomeScreenModule',
			loadImage,
			onProgress: p => progressValues.push(p),
			timeoutMs: 1000,
		});

		expect(result.shell).toBe('HomeScreenModule');
		expect(result.timedOut).toBe(false);
		expect(result.images).toHaveLength(2);
		expect(progressValues.length).toBeGreaterThanOrEqual(3);
		expect(progressValues[0]).toBeGreaterThan(INITIAL_BOOT_PROGRESS);
		expect(progressValues[progressValues.length - 1]).toBe(1);
		for (let i = 1; i < progressValues.length; i++) {
			expect(progressValues[i]).toBeGreaterThanOrEqual(progressValues[i - 1] ?? 0);
		}
	});

	it('completes cleanly on timeout when an image stalls', async () => {
		const result = await preloadBootAssets({
			platform: 'macos',
			wallpaper: '/media/macos-tahoe.webp',
			apps: SAMPLE_APPS,
			loadShell: async () => 'DesktopModule',
			loadImage: () => new Promise(() => {}),
			timeoutMs: 30,
		});

		expect(result.shell).toBe('DesktopModule');
		expect(result.timedOut).toBe(true);
	});
});
