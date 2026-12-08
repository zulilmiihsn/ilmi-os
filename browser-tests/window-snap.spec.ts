import { test, expect, type Page, type Locator } from '@playwright/test';
import { DESKTOP_VIEWPORT, bootDesktop } from './helpers';

async function waitForWindowReady(header: Locator) {
	await expect(header).toBeVisible({ timeout: 10000 });
	let prev: { x: number; y: number; width: number; height: number } | null = null;
	await expect
		.poll(
			async () => {
				const box = await header.boundingBox();
				if (!box || box.width <= 0 || box.height <= 0) {
					prev = null;
					return false;
				}
				const settled =
					prev !== null &&
					Math.abs(box.x - prev.x) < 1 &&
					Math.abs(box.y - prev.y) < 1 &&
					Math.abs(box.width - prev.width) < 1 &&
					Math.abs(box.height - prev.height) < 1;
				prev = box;
				return settled;
			},
			{ timeout: 5000, intervals: [50, 100, 100] }
		)
		.toBe(true);
}

async function dragHeaderTo(page: Page, header: Locator, targetX: number, targetY: number) {
	await waitForWindowReady(header);
	const box = await header.boundingBox();
	expect(box).not.toBeNull();
	if (!box) return;
	const startX = box.x + box.width / 2;
	const startY = box.y + box.height / 2;
	await page.mouse.move(startX, startY);
	await page.mouse.down();
	await page.mouse.move(targetX, targetY, { steps: 12 });
}

test.describe('window snapping', () => {
	test.use({ viewport: DESKTOP_VIEWPORT });

	test('drags Finder to left edge and snaps to left half', async ({ page }) => {
		await bootDesktop(page);
		await page.getByRole('button', { name: 'Launch Finder' }).click();
		await expect(page.locator('.finder')).toBeVisible({ timeout: 10000 });

		const finderHeader = page.locator('.window-header', { hasText: 'Finder' });
		const finderWindow = finderHeader.locator('..');

		await dragHeaderTo(page, finderHeader, 8, 300);
		await expect(page.locator('.snap-preview[data-snap-zone="left"]')).toBeVisible({
			timeout: 3000,
		});
		await page.mouse.up();
		await expect(page.locator('.snap-preview')).toHaveCount(0, { timeout: 3000 });

		await expect
			.poll(
				async () => {
					const box = await finderWindow.boundingBox();
					if (!box) return false;
					return box.x < 20 && box.y >= 28 && box.width > 680 && box.width < 740;
				},
				{ timeout: 5000 }
			)
			.toBe(true);
	});

	test('tiles Finder left and Notes right without overlap', async ({ page }) => {
		await bootDesktop(page);
		await page.getByRole('button', { name: 'Launch Finder' }).click();
		await expect(page.locator('.finder')).toBeVisible({ timeout: 10000 });

		const finderHeader = page.locator('.window-header', { hasText: 'Finder' });
		const finderWindow = finderHeader.locator('..');

		await dragHeaderTo(page, finderHeader, 8, 300);
		await expect(page.locator('.snap-preview[data-snap-zone="left"]')).toBeVisible({
			timeout: 3000,
		});
		await page.mouse.up();
		await expect(page.locator('.snap-preview')).toHaveCount(0, { timeout: 3000 });
		await expect
			.poll(
				async () => {
					const box = await finderWindow.boundingBox();
					return box !== null && box.x < 20 && box.width > 680 && box.width < 740;
				},
				{ timeout: 5000 }
			)
			.toBe(true);

		await page.getByRole('button', { name: 'Launch Notes' }).click();
		await expect(page.locator('.notes-app')).toBeVisible({ timeout: 10000 });

		const notesHeader = page.locator('.window-header', { hasText: 'Notes' });
		const notesWindow = notesHeader.locator('..');

		await dragHeaderTo(page, notesHeader, 1432, 300);
		await expect(page.locator('.snap-preview[data-snap-zone="right"]')).toBeVisible({
			timeout: 3000,
		});
		await page.mouse.up();
		await expect(page.locator('.snap-preview')).toHaveCount(0, { timeout: 3000 });

		await expect
			.poll(
				async () => {
					const finderBox = await finderWindow.boundingBox();
					const notesBox = await notesWindow.boundingBox();
					if (!finderBox || !notesBox) return false;
					return notesBox.x > 700 && finderBox.x + finderBox.width <= notesBox.x;
				},
				{ timeout: 5000 }
			)
			.toBe(true);
	});

	test('drags Finder to top edge and maximizes window', async ({ page }) => {
		await bootDesktop(page);
		await page.getByRole('button', { name: 'Launch Finder' }).click();
		await expect(page.locator('.finder')).toBeVisible({ timeout: 10000 });

		const finderHeader = page.locator('.window-header', { hasText: 'Finder' });
		const finderWindow = finderHeader.locator('..');

		await dragHeaderTo(page, finderHeader, 720, 12);
		await expect(page.locator('.snap-preview[data-snap-zone="top"]')).toBeVisible({
			timeout: 3000,
		});
		await page.mouse.up();
		await expect(page.locator('.snap-preview')).toHaveCount(0, { timeout: 3000 });

		await expect
			.poll(
				async () => {
					const box = await finderWindow.boundingBox();
					return box !== null && box.width >= 1400;
				},
				{ timeout: 5000 }
			)
			.toBe(true);
	});
});
