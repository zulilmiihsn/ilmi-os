import { test, expect } from '@playwright/test';

// Mobile shell gestures: drag/drop shift, page flick isolation, and background long-press.
test.describe('mobile shell gestures', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

	test('drop commits shift semantics: neighbours stay put', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		const orderOf = () =>
			page.evaluate(() =>
				Array.from(document.querySelectorAll('.ios-app-grid-page [data-app-id]')).map(el =>
					el.getAttribute('data-app-id')
				)
			);
		const before = await orderOf();
		// Enter edit mode via deliberate iOS long-press (~550ms) on the first icon,
		// wait for the edit-mode grid shift to settle, then drop over the third icon.
		const first = page.locator('.ios-app-grid-page [data-app-id]').first();
		const from = await first.boundingBox();
		expect(from).not.toBeNull();
		if (!from) return;
		await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
		await page.mouse.down();
		await expect(page.locator('.ios-jiggle, .ios-jiggle-reverse').first()).toBeVisible({
			timeout: 3000,
		});
		await page.waitForTimeout(350);
		const third = page.locator('.ios-app-grid-page [data-app-id]').nth(2);
		const to = await third.boundingBox();
		expect(to).not.toBeNull();
		if (!to) return;
		await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
		await page.mouse.up();
		await page.waitForTimeout(800);

		const after = await orderOf();
		// The dragged icon moved and nothing was lost or duplicated.
		expect(after).toHaveLength(before.length);
		expect(new Set(after).size).toBe(after.length);
		expect(after).toEqual(expect.arrayContaining(before));
		expect(after.indexOf(before[0] ?? '')).toBeGreaterThan(0);
		// Layout stays settled afterwards (no post-drop snap or jump).
		await page.waitForTimeout(1500);
		expect(await orderOf()).toEqual(after);
		await page.keyboard.press('Escape');
	});

	test('casual mouse slide across icons flips page without triggering jiggle mode', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		const icon = page.locator('.ios-app-grid-page [data-app-id]').first();
		const box = await icon.boundingBox();
		expect(box).not.toBeNull();
		if (!box) return;
		const sx = box.x + box.width / 2;
		const sy = box.y + box.height / 2;
		await page.mouse.move(sx, sy);
		await page.mouse.down();
		await page.mouse.move(sx - 120, sy, { steps: 6 });
		await page.mouse.up();
		await page.waitForTimeout(500);
		// Authentic iOS: sliding horizontally flips to page 1, never enters jiggle mode or opens app.
		const transform = await page.evaluate(() => {
			const el = document.querySelector('.ios-homescreen div[class*="200vw"]');
			return el ? (el as HTMLElement).style.transform : 'missing';
		});
		expect(transform).toContain('-100vw');
		await expect(page.locator('.ios-jiggle, .ios-jiggle-reverse')).toHaveCount(0);
		await expect(page.locator('.ios-app')).toHaveCount(0);
	});

	test('fast touch flick flips pages smoothly without entering edit mode', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		const flick = async (x: number, y: number, dx: number) => {
			const cdp = await page.context().newCDPSession(page);
			const point = (px: number, py: number) => ({ x: Math.round(px), y: Math.round(py), id: 1 });
			await cdp.send('Input.dispatchTouchEvent', {
				type: 'touchStart',
				touchPoints: [point(x, y)],
			});
			await cdp.send('Input.dispatchTouchEvent', {
				type: 'touchMove',
				touchPoints: [point(x + dx, y)],
			});
			// touchEnd must carry the released point: the handler reads it
			// from changedTouches, like a real finger lift.
			await cdp.send('Input.dispatchTouchEvent', {
				type: 'touchEnd',
				touchPoints: [point(x + dx, y)],
			});
			await cdp.detach();
		};
		const sliderTransform = () =>
			page.evaluate(() => {
				const el = document.querySelector('.ios-homescreen div[class*="200vw"]');
				return el ? (el as HTMLElement).style.transform : 'missing';
			});

		// Flick starting on an icon outside edit mode flips cleanly to page 1 without jiggle.
		const icon = page.locator('.ios-app-grid-page [data-app-id]').first();
		const box = await icon.boundingBox();
		expect(box).not.toBeNull();
		if (!box) return;
		await flick(box.x + box.width / 2, box.y + box.height / 2, -120);
		await page.waitForTimeout(600);
		expect(await sliderTransform()).toMatch(/^translate(?:X\(-100vw\)|3d\(-100vw, 0px, 0px\))$/);
		await expect(page.locator('.ios-jiggle, .ios-jiggle-reverse')).toHaveCount(0);

		// Flick back to page 0.
		await flick(195, 320, 120);
		await page.waitForTimeout(600);
		expect(await sliderTransform()).toMatch(/^translate(?:X\(0vw\)|3d\(0(?:vw|px), 0px, 0px\))$/);
		await expect(page.locator('.ios-jiggle, .ios-jiggle-reverse')).toHaveCount(0);
	});

	test('long-press on empty area enters edit mode, tap exits', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		// Find a background point inside the grid that hits no icon or button,
		// clear of the top strip (y<=90 belongs to the panel tracking).
		const point = await page.evaluate(() => {
			const blocked = Array.from(
				document.querySelectorAll('.ios-app-grid-page [data-app-id], .ios-app-grid-page button')
			).map(el => el.getBoundingClientRect());
			const grid = document.querySelector('.ios-app-grid-page')?.getBoundingClientRect();
			if (!grid) return null;
			for (let y = Math.max(grid.top + 20, 130); y < grid.bottom - 20; y += 25) {
				for (let x = grid.left + 20; x < grid.right - 20; x += 25) {
					if (!blocked.some(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) {
						return { x, y };
					}
				}
			}
			return null;
		});
		expect(point).not.toBeNull();
		if (!point) return;

		// Hold: edit mode engages with jiggle + Done, like iOS long-press.
		await page.mouse.move(point.x, point.y);
		await page.mouse.down();
		await page.waitForTimeout(700);
		await page.mouse.up();
		await expect(page.locator('.ios-jiggle, .ios-jiggle-reverse').first()).toBeVisible({
			timeout: 5000,
		});
		await expect(page.getByRole('button', { name: 'Done editing home screen' })).toBeVisible();

		// Quick tap on empty background leaves edit mode.
		await page.mouse.move(point.x, point.y);
		await page.mouse.down();
		await page.mouse.up();
		await expect(page.locator('.ios-jiggle, .ios-jiggle-reverse')).toHaveCount(0, {
			timeout: 5000,
		});
		await expect(page.getByRole('button', { name: 'Done editing home screen' })).toBeHidden();
	});

	test('top swipe-down tracks Notification Center and Control Center visibly mid-drag', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		const cdp = await page.context().newCDPSession(page);
		const pt = (x: number, y: number) => ({ x: Math.round(x), y: Math.round(y), id: 1 });

		// Top-left pull down -> Notification Center must be visible during drag, then stay open
		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchStart',
			touchPoints: [pt(60, 20)],
		});
		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchMove',
			touchPoints: [pt(60, 220)],
		});
		const ncDuringDrag = await page.locator('.ios-cover-sheet').evaluate(el => {
			const s = getComputedStyle(el);
			return { visibility: s.visibility, opacity: Number(s.opacity) };
		});
		expect(ncDuringDrag.visibility).toBe('visible');
		expect(ncDuringDrag.opacity).toBeGreaterThan(0.5);

		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchEnd',
			touchPoints: [pt(60, 220)],
		});
		await expect(page.getByRole('dialog', { name: 'Notification Center' })).toBeVisible({
			timeout: 3000,
		});
		await page.waitForTimeout(450);

		// Swipe up to dismiss Notification Center
		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchStart',
			touchPoints: [pt(195, 700)],
		});
		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchMove',
			touchPoints: [pt(195, 520)],
		});
		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchEnd',
			touchPoints: [pt(195, 520)],
		});
		await expect(page.getByRole('dialog', { name: 'Notification Center' })).toBeHidden({
			timeout: 3000,
		});

		// Top-right pull down -> Control Center must be visible during drag, then stay open
		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchStart',
			touchPoints: [pt(330, 20)],
		});
		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchMove',
			touchPoints: [pt(330, 220)],
		});
		const ccDuringDrag = await page.locator('.ios-control-center').evaluate(el => {
			const s = getComputedStyle(el);
			return { visibility: s.visibility };
		});
		expect(ccDuringDrag.visibility).toBe('visible');

		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchEnd',
			touchPoints: [pt(330, 220)],
		});
		await expect(page.getByRole('dialog', { name: 'Control Center' })).toBeVisible({
			timeout: 3000,
		});
		await page.waitForTimeout(450);

		// Swipe up to dismiss Control Center
		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchStart',
			touchPoints: [pt(195, 700)],
		});
		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchMove',
			touchPoints: [pt(195, 520)],
		});
		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchEnd',
			touchPoints: [pt(195, 520)],
		});
		await expect(page.getByRole('dialog', { name: 'Control Center' })).toBeHidden({
			timeout: 3000,
		});
		await cdp.detach();
	});
});
