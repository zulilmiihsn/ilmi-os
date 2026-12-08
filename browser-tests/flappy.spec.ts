import { test, expect } from '@playwright/test';

test.describe('Flappy iLmi arcade game', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test('launches from Launchpad, starts on Space, pauses/resumes, reaches Game Over, and restarts', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		await page.getByRole('button', { name: 'Launch Applications' }).click();
		await page.locator('[data-launchpad-app="flappy"]').click();

		const flappy = page.locator('.flappy-app');
		await expect(flappy).toBeVisible({ timeout: 10000 });
		const canvas = flappy.locator('canvas');
		await expect(canvas).toBeVisible();
		await expect(flappy.getByRole('complementary', { name: 'Live Leaderboard' })).toBeVisible();
		await expect(flappy.getByText('Tap or press Space to fly')).toBeVisible();

		// Canvas fills full stage width & height without pillarbox gaps on desktop
		const flappyBox = await flappy.boundingBox();
		const canvasBox = await canvas.boundingBox();
		expect(flappyBox).not.toBeNull();
		expect(canvasBox).not.toBeNull();
		if (flappyBox && canvasBox) {
			expect(Math.abs(canvasBox.height - flappyBox.height)).toBeLessThanOrEqual(2);
			expect(Math.abs(canvasBox.x - flappyBox.x)).toBeLessThanOrEqual(2);
		}

		// Mute sound for quiet headless run
		await flappy.getByRole('button', { name: 'Mute sound effects' }).click();
		await expect(flappy.getByRole('button', { name: 'Unmute sound effects' })).toBeVisible();

		// Start game via Space
		await flappy.focus();
		await page.keyboard.press('Space');
		await expect(flappy.getByText('Tap or press Space to fly')).toBeHidden();

		// Pause and resume
		await flappy.getByRole('button', { name: 'Pause game' }).click();
		await expect(flappy.getByRole('heading', { name: 'Paused' })).toBeVisible();
		await flappy.getByRole('button', { name: 'Resume', exact: true }).click();
		await expect(flappy.getByRole('heading', { name: 'Paused' })).toBeHidden();

		// Let gravity drop the bird to trigger Game Over cleanly
		await expect(flappy.getByText('Game Over')).toBeVisible({ timeout: 8000 });
		await flappy.getByRole('button', { name: 'Play Again' }).click();
		await expect(flappy.getByText('Tap or press Space to fly')).toBeVisible();
	});
});

test.describe('Flappy iLmi mobile full-bleed', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test('fills entire iOS viewport edge-to-edge behind translucent status bar with no black bars', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		await page.locator('[data-app-id="flappy"]').first().click();
		const flappy = page.locator('.flappy-app');
		await expect(flappy).toBeVisible({ timeout: 10000 });
		const canvas = flappy.locator('canvas');
		await expect(canvas).toBeVisible();

		await expect
			.poll(async () => {
				const box = await canvas.boundingBox();
				return box
					? {
							x: Math.round(box.x),
							y: Math.round(box.y),
							w: Math.round(box.width),
							h: Math.round(box.height),
						}
					: null;
			})
			.toEqual({ x: 0, y: 0, w: 390, h: 844 });
	});
});
