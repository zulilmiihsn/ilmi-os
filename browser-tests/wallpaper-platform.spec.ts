import { expect, test } from '@playwright/test';
import {
	bootDesktop,
	bootMobile,
	DESKTOP_VIEWPORT,
	MOBILE_VIEWPORT,
	openMobileApp,
} from './helpers';

test.describe('desktop wallpaper gallery', () => {
	test.use({ viewport: DESKTOP_VIEWPORT });

	test('hides iOS-only presets while keeping desktop and gradient presets', async ({ page }) => {
		await bootDesktop(page);
		await page.getByRole('button', { name: 'Launch Settings' }).click();
		const settings = page.locator('.settings-app').first();
		await expect(settings).toBeVisible();
		await settings
			.getByRole('button', { name: /^Wallpaper$/ })
			.first()
			.click();
		await expect(settings.getByRole('heading', { name: 'Built-In Wallpapers' })).toBeVisible();
		const iosPresets = settings.locator('button img[alt^="iOS 26"]');
		await expect(iosPresets).toHaveCount(7);
		for (const image of await iosPresets.all()) await expect(image).toBeHidden();
		await expect(settings.locator('button img[alt="Tahoe Inspired"]')).toBeVisible();
		await expect(settings.getByText('Sunset', { exact: true })).toBeVisible();
	});
});

test.describe('iOS wallpaper gallery', () => {
	test.use({ viewport: MOBILE_VIEWPORT, hasTouch: true, isMobile: true });

	test('keeps iOS-only presets available', async ({ page }) => {
		await bootMobile(page);
		const settings = await openMobileApp(page, 'settings', '.settings-app');
		await settings
			.getByRole('button', { name: /Wallpaper/i })
			.first()
			.click();
		await expect(settings.getByRole('heading', { name: 'Built-In Wallpapers' })).toBeVisible();
		await expect(settings.getByRole('img', { name: 'iOS 26 1' })).toBeVisible();
	});
});
