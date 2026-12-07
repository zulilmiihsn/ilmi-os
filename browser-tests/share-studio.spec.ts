import { test, expect } from '@playwright/test';

// Valid 1x1 blue PNG data URL for deterministic offline studio tests.
const SAMPLE_PNG =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test.describe('iOS Share Studio & Camera Photo Booth upgrades', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test('Photos iOS Share Studio renders Lock Screen, Story Frame, and Foil Sticker previews and saves copy', async ({
		page,
	}) => {
		await page.addInitScript(png => {
			localStorage.setItem(
				'camera_photos',
				JSON.stringify([
					{
						id: 'photo-studio-test',
						url: png,
						date: '2026-12-07T09:30:00.000Z',
						type: 'photo',
						source: 'camera',
						isFavorite: false,
						title: 'Studio Sample',
					},
				])
			);
		}, SAMPLE_PNG);

		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		await page.getByRole('button', { name: 'Launch Photos' }).click();
		const photos = page.locator('.photos');
		await expect(photos).toBeVisible({ timeout: 10000 });

		// Open seeded photo in PhotoViewerModal
		await photos.getByRole('button', { name: /Open photo from/i }).first().click();
		const viewer = photos.getByRole('dialog', { name: 'Photo preview' });
		await expect(viewer).toBeVisible();

		// Open native iOS Share Studio
		await viewer.getByRole('button', { name: 'Open iOS Share Studio' }).click();
		const studio = photos.getByRole('dialog', { name: 'iOS Share Studio' });
		await expect(studio).toBeVisible();

		// Lock Screen tab renders a real PNG preview & accepts custom notification text
		const previewImg = studio.getByAltText('Live share card preview');
		await expect(previewImg).toHaveAttribute('src', /^data:image\/png;base64,/, { timeout: 8000 });
		await studio.getByLabel('Notification message').fill('see you in iLmi OS!');

		// Switch to Story tab (iPhone Frame & Receipt)
		await studio.getByRole('tab', { name: 'Story' }).click();
		await studio.getByRole('button', { name: 'Receipt' }).click();
		await expect(previewImg).toHaveAttribute('src', /^data:image\/png;base64,/);

		// Switch to Sticker tab (Heart + Foil) and save copy to Photos
		await studio.getByRole('tab', { name: 'Sticker' }).click();
		await studio.getByRole('button', { name: 'Heart' }).click();
		await studio.getByRole('button', { name: 'Foil' }).click();
		await expect(previewImg).toHaveAttribute('src', /^data:image\/png;base64,/);

		await studio.getByRole('button', { name: 'Save Copy' }).click();
		await expect(studio.getByRole('status')).toContainText('Saved iOS Sticker to Photos.');

		// Escape closes Share Studio while keeping Photo preview open
		await page.keyboard.press('Escape');
		await expect(studio).toBeHidden();
		await expect(viewer).toBeVisible();
	});

	test('Camera exposes CCD/35mm filters, frame overlays, and 4-Strip themes cleanly', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		await page.getByRole('button', { name: 'Launch Applications' }).click();
		await page.locator('[data-launchpad-app="camera"]').click();

		const camera = page.locator('.camera-app');
		await expect(camera).toBeVisible({ timeout: 10000 });

		// Open Photo Booth Effects tray and select CCD '04 + 4K HUD frame
		await camera.getByRole('button', { name: /Effects/i }).click();
		const effects = camera.getByRole('region', { name: 'Photo Booth effects' });
		await expect(effects).toBeVisible();
		await effects.getByRole('button', { name: "CCD '04" }).click();
		await effects.getByRole('button', { name: '4K HUD' }).click();

		await expect(camera.getByText("CCD '04").first()).toBeVisible();

		// Switch to 4-Strip mode and pick Receipt theme
		await camera.getByRole('tab', { name: '4-Strip' }).click();
		await expect(camera.getByRole('tab', { name: '4-Strip' })).toHaveAttribute('aria-selected', 'true');
	});
});
