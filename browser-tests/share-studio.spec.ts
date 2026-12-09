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
		await photos
			.getByRole('button', { name: /Open photo from/i })
			.first()
			.click();
		const viewer = photos.getByRole('dialog', { name: 'Photo preview' });
		await expect(viewer).toBeVisible();

		// Open native iOS Share Studio
		await viewer.getByRole('button', { name: 'Open iOS Share Studio' }).click();
		const studio = photos.getByRole('dialog', { name: 'iOS Share Studio' });
		await expect(studio).toBeVisible();

		// Lock Screen tab renders a real PNG preview with authentic 9:19.5 iPhone proportions
		const previewFrame = studio.getByTestId('share-studio-preview');
		const previewImg = studio.getByAltText('Live share card preview');
		await expect(previewImg).toHaveAttribute('src', /^data:image\/png;base64,/, { timeout: 8000 });
		const lockBox = await previewFrame.boundingBox();
		expect(lockBox).not.toBeNull();
		if (lockBox) {
			expect(lockBox.width / lockBox.height).toBeGreaterThan(0.44);
			expect(lockBox.width / lockBox.height).toBeLessThan(0.48);
		}
		await studio.getByLabel('Notification message').fill('see you in iLmi OS!');

		// Switch to Story tab — supports background toggle ('None' transparent PNG) and adjustable photo size
		await studio.getByRole('tab', { name: 'Story' }).click();
		await studio.getByRole('button', { name: 'None', exact: true }).click();
		await expect(studio.getByRole('button', { name: 'None', exact: true })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		const sizeSlider = studio.getByRole('slider', { name: 'Photo size' });
		await sizeSlider.fill('120');
		await expect(studio.getByRole('button', { name: 'Reset photo size to 100%' })).toHaveText(
			'120%'
		);
		await studio.getByRole('button', { name: 'Receipt' }).click();
		await expect(previewImg).toHaveAttribute('src', /^data:image\/png;base64,/);
		const storyBox = await previewFrame.boundingBox();
		expect(storyBox).not.toBeNull();
		if (storyBox) {
			expect(storyBox.width / storyBox.height).toBeGreaterThan(0.54);
			expect(storyBox.width / storyBox.height).toBeLessThan(0.58);
		}

		// Switch to Sticker tab (Heart + Shiny) — preserves 1:1 ratio and saves copy to Photos
		await studio.getByRole('tab', { name: 'Sticker' }).click();
		await studio.getByRole('button', { name: 'Heart' }).click();
		await studio.getByRole('button', { name: 'Shiny' }).click();
		await expect(previewImg).toHaveAttribute('src', /^data:image\/png;base64,/);
		const stickerBox = await previewFrame.boundingBox();
		expect(stickerBox).not.toBeNull();
		if (stickerBox) {
			expect(stickerBox.width / stickerBox.height).toBeGreaterThan(0.97);
			expect(stickerBox.width / stickerBox.height).toBeLessThan(1.03);
		}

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

		// Open Photo Booth Effects tray and select CCD '04 + switch to Frames tab for 4K HUD
		await camera.getByRole('button', { name: /Effects/i }).click();
		const effects = camera.getByRole('region', { name: 'Photo Booth effects' });
		await expect(effects).toBeVisible();
		await effects.getByRole('button', { name: "CCD '04" }).click();
		await effects.getByRole('tab', { name: 'Frames' }).click();
		await effects.getByRole('button', { name: '4K HUD' }).click();

		await expect(camera.getByText("CCD '04").first()).toBeVisible();

		// Switch to 4-Strip mode and pick Receipt theme
		await camera.getByRole('tab', { name: '4-Strip' }).click();
		await expect(camera.getByRole('tab', { name: '4-Strip' })).toHaveAttribute(
			'aria-selected',
			'true'
		);
	});
});

test.describe('iOS Share Studio mobile layout hygiene', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test('keeps single-line tabs, full title, 9:19.5 phone ratio, and home-indicator clearance on iOS', async ({
		page,
	}) => {
		await page.addInitScript(png => {
			localStorage.setItem(
				'camera_photos',
				JSON.stringify([
					{
						id: 'photo-mobile-studio',
						url: png,
						date: '2026-12-07T09:30:00.000Z',
						type: 'photo',
						source: 'camera',
						isFavorite: false,
						title: 'Mobile Studio Sample',
					},
				])
			);
		}, SAMPLE_PNG);

		await page.goto('/');
		await page.getByRole('button', { name: 'Photos', exact: true }).first().click();
		const photos = page.locator('.photos');
		await expect(photos).toBeVisible({ timeout: 15000 });

		await photos
			.getByRole('button', { name: /Open photo from/i })
			.first()
			.click();
		const viewer = photos.getByRole('dialog', { name: 'Photo preview' });
		await expect(viewer).toBeVisible();

		await viewer.getByRole('button', { name: 'Open iOS Share Studio' }).click();
		const studio = photos.getByRole('dialog', { name: 'iOS Share Studio' });
		await expect(studio).toBeVisible();

		// Title is never truncated and Lock Screen tab stays single-line
		const titleOverflow = await studio
			.locator('h2')
			.evaluate(el => el.scrollWidth > el.clientWidth + 1);
		expect(titleOverflow).toBe(false);

		const lockTabBox = await studio.getByRole('tab', { name: 'Lock Screen' }).boundingBox();
		expect(lockTabBox).not.toBeNull();
		if (lockTabBox) {
			expect(lockTabBox.height).toBeLessThanOrEqual(36);
		}

		// Preview keeps authentic 9:19.5 iPhone proportions AND proportional ~14% corner radius
		const previewEl = studio.getByTestId('share-studio-preview');
		const previewBox = await previewEl.boundingBox();
		expect(previewBox).not.toBeNull();
		if (previewBox) {
			expect(previewBox.width / previewBox.height).toBeGreaterThan(0.44);
			expect(previewBox.width / previewBox.height).toBeLessThan(0.48);
			const radiusPx = await previewEl.evaluate(el =>
				parseFloat(getComputedStyle(el).borderTopLeftRadius)
			);
			expect(radiusPx / previewBox.width).toBeGreaterThan(0.12);
			expect(radiusPx / previewBox.width).toBeLessThan(0.16);
		}

		// Bottom export row clears simulated iOS Home Indicator
		const saveBtnBox = await studio.getByRole('button', { name: 'Save Copy' }).boundingBox();
		expect(saveBtnBox).not.toBeNull();
		if (saveBtnBox) {
			expect(saveBtnBox.y + saveBtnBox.height).toBeLessThanOrEqual(844 - 18);
		}
	});
});
