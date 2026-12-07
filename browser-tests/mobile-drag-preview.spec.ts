import { test, expect, type Locator, type Page } from '@playwright/test';

async function rectOf(icon: Locator) {
	const rect = await icon.boundingBox();
	if (!rect) throw new Error('Expected a visible home screen icon');
	return rect;
}

function orderOf(icons: Locator) {
	return icons.evaluateAll(els => els.map(el => el.getAttribute('data-app-id')));
}

function sampleXs(icon: Locator, duration: number) {
	return icon.evaluate(
		(el, ms) =>
			new Promise<number[]>(resolve => {
				const xs: number[] = [];
				const start = performance.now();
				const tick = () => {
					xs.push(el.getBoundingClientRect().x);
					if (performance.now() - start < ms) requestAnimationFrame(tick);
					else resolve(xs);
				};
				requestAnimationFrame(tick);
			}),
		duration
	);
}

async function expectSettledGrid(page: Page) {
	await expect
		.poll(() =>
			page
				.locator('.ios-app-grid-page')
				.first()
				.evaluate(el => {
					const expected =
						6 * Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
					return Math.abs(el.getBoundingClientRect().top - expected);
				})
		)
		.toBeLessThan(1);
}

test.describe('mobile drag preview', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

	for (const input of ['mouse', 'touch'] as const) {
		for (const alreadyEditing of [false, true]) {
			const scenario = alreadyEditing
				? 'in edit mode and cancel restores'
				: 'from normal mode and drop commits';
			test(`${input}: neighbours move while held ${scenario}`, async ({ page }) => {
				await page.goto('/');
				await expect(page.locator('.ios-homescreen')).toBeVisible();
				const icons = page.locator('.ios-app-grid-page').first().locator('[data-app-id]');
				const before = await orderOf(icons);
				// Track identities, not DOM indices that change when sorting commits.
				const [activeId, neighbourId, targetId] = before.slice(4, 7);
				if (!activeId || !neighbourId || !targetId) throw new Error('Missing drag fixture icons');
				const grid = page.locator('.ios-app-grid-page').first();
				const active = grid.locator(`[data-app-id="${activeId}"]`);
				const neighbour = grid.locator(`[data-app-id="${neighbourId}"]`);
				const target = grid.locator(`[data-app-id="${targetId}"]`);
				if (alreadyEditing) {
					await page.mouse.move(80, 150);
					await page.mouse.down();
					await expect(
						page.getByRole('button', { name: 'Done editing home screen' })
					).toBeVisible();
					await page.mouse.up();
					await expectSettledGrid(page);
				}
				const cdp = input === 'touch' ? await page.context().newCDPSession(page) : null;
				const from = await rectOf(active);
				if (cdp) {
					await cdp.send('Input.dispatchTouchEvent', {
						type: 'touchStart',
						touchPoints: [{ x: from.x + 10, y: from.y + 10, id: 1 }],
					});
				} else {
					await page.mouse.move(from.x + 10, from.y + 10);
					await page.mouse.down();
					if (alreadyEditing) {
						await page.mouse.move(from.x + 18, from.y + 10);
					}
				}
				await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('hidden');
				await expectSettledGrid(page);
				const neighbourBefore = await rectOf(neighbour);
				const to = await rectOf(target);
				const sampling = sampleXs(neighbour, 650);
				// Even at the centre of the insertion gap, a held drag is a reorder.
				const x = to.x + to.width / 2;
				const y = to.y + to.height / 2;
				if (cdp) {
					await cdp.send('Input.dispatchTouchEvent', {
						type: 'touchMove',
						touchPoints: [{ x, y, id: 1 }],
					});
				} else {
					await page.mouse.move(x, y, { steps: 8 });
				}
				const xs = await sampling;
				const during = await rectOf(neighbour);
				// Assert before release; stationary neighbours must fail the test.
				expect(neighbourBefore.x - during.x).toBeGreaterThan(60);
				expect(Math.abs(during.x - from.x)).toBeLessThan(5);
				expect(
					xs.filter(value => value < neighbourBefore.x - 10 && value > during.x + 10).length
				).toBeGreaterThan(1);
				expect(await orderOf(icons)).toEqual(before);
				const settling = sampleXs(neighbour, 450);
				if (alreadyEditing) await page.keyboard.press('Escape');
				if (cdp) {
					await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
					await cdp.detach();
				} else {
					await page.mouse.up();
				}
				const expectedOrder = [...before];
				if (!alreadyEditing) {
					expectedOrder.splice(4, 1);
					expectedOrder.splice(6, 0, activeId);
				}
				await expect.poll(() => orderOf(icons)).toEqual(expectedOrder);
				await expect
					.poll(async () =>
						Math.abs((await rectOf(neighbour)).x - (alreadyEditing ? neighbourBefore.x : during.x))
					)
					.toBeLessThan(5);
				const settledXs = await settling;
				if (!alreadyEditing) {
					expect(Math.max(...settledXs.map(value => Math.abs(value - during.x)))).toBeLessThan(5);
					expect(Math.abs((await rectOf(active)).x - to.x)).toBeLessThan(5);
				}
				expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
			});
		}
	}

	for (const area of ['grid', 'dock'] as const) {
		test(`centre drop after prolonged preview reorders in ${area}`, async ({ page }) => {
			await page.goto('/');
			await expect(page.locator('.ios-homescreen')).toBeVisible();
			const container = page.locator(area === 'grid' ? '.ios-app-grid-page' : '.ios-dock').first();
			const icons = container.locator('[data-app-id]');
			const before = await orderOf(icons);
			const [activeId, neighbourId, targetId] = before;
			if (!activeId || !neighbourId || !targetId) throw new Error('Missing drag fixture icons');
			const active = container.locator(`[data-app-id="${activeId}"]`);
			const neighbour = container.locator(`[data-app-id="${neighbourId}"]`);
			const target = container.locator(`[data-app-id="${targetId}"]`);
			const from = await rectOf(active);
			await page.mouse.move(from.x + 10, from.y + 10);
			await page.mouse.down();
			await page.mouse.move(from.x + 16, from.y + 10);
			await expect(page.getByRole('button', { name: 'Done editing home screen' })).toBeVisible();
			await expectSettledGrid(page);
			const neighbourBefore = await rectOf(neighbour);
			const to = await rectOf(target);
			await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
			await expect
				.poll(async () => neighbourBefore.x - (await rectOf(neighbour)).x)
				.toBeGreaterThan(60);
			await page.waitForTimeout(900);
			expect(Math.abs((await rectOf(neighbour)).x - from.x)).toBeLessThan(5);
			await page.mouse.up();
			const expectedOrder = [...before];
			expectedOrder.splice(0, 1);
			expectedOrder.splice(2, 0, activeId);
			await expect.poll(() => orderOf(icons)).toEqual(expectedOrder);
			expect(new Set(await orderOf(icons)).size).toBe(before.length);
			await expect(page.locator('[data-folder-id]')).toHaveCount(0);
			await expect(page.getByText(/Release to (create|add to) folder/)).toHaveCount(0);
		});
	}

	test('dropping onto an empty slot leaves neighbouring apps in the same row untouched', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible();
		const page0 = page.locator('.ios-app-grid-page').first();
		const icons = page0.locator('[data-app-id]');
		const before = await orderOf(icons);
		const activeId = before[4];
		const siblingId = before[5];
		if (!activeId || !siblingId) throw new Error('Missing fixture icons');

		const active = page0.locator(`[data-app-id="${activeId}"]`);
		const sibling = page0.locator(`[data-app-id="${siblingId}"]`);
		const emptySlot = page0.locator('[data-empty-slot]').first();
		await expect(emptySlot).toBeAttached();

		// Enter edit mode via empty-space long-press so drag starts immediately.
		await page.mouse.move(80, 150);
		await page.mouse.down();
		await expect(page.getByRole('button', { name: 'Done editing home screen' })).toBeVisible();
		await page.mouse.up();
		await expectSettledGrid(page);

		const from = await rectOf(active);
		const siblingBefore = await rectOf(sibling);
		const emptyRect = await rectOf(emptySlot);

		await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
		await page.mouse.down();
		await page.mouse.move(emptyRect.x + emptyRect.width / 2, emptyRect.y + emptyRect.height / 2, {
			steps: 10,
		});
		await page.waitForTimeout(250);

		// Sibling in the same row must NOT shift while hovering over empty space.
		const siblingDuring = await rectOf(sibling);
		expect(Math.abs(siblingDuring.x - siblingBefore.x)).toBeLessThan(4);
		expect(Math.abs(siblingDuring.y - siblingBefore.y)).toBeLessThan(4);

		await page.mouse.up();

		// After drop: active icon landed in the exact empty cell, sibling never moved.
		await expect
			.poll(async () => Math.abs((await rectOf(active)).x - emptyRect.x))
			.toBeLessThan(6);
		await expect
			.poll(async () => Math.abs((await rectOf(active)).y - emptyRect.y))
			.toBeLessThan(6);
		const siblingAfter = await rectOf(sibling);
		expect(Math.abs(siblingAfter.x - siblingBefore.x)).toBeLessThan(4);
		expect(Math.abs(siblingAfter.y - siblingBefore.y)).toBeLessThan(4);
	});

	test('dragging an app to Page 2 Column 3 lands in Column 3 (never snaps to Column 1)', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible();
		const page0 = page.locator('.ios-app-grid-page').nth(0);
		const page1 = page.locator('.ios-app-grid-page').nth(1);
		const before = await orderOf(page0.locator('[data-app-id]'));
		const activeId = before[4];
		if (!activeId) throw new Error('Missing fixture icon');

		// Enter edit mode first
		await page.mouse.move(80, 150);
		await page.mouse.down();
		await expect(page.getByRole('button', { name: 'Done editing home screen' })).toBeVisible();
		await page.mouse.up();
		await expectSettledGrid(page);

		const active = page0.locator(`[data-app-id="${activeId}"]`);
		const from = await rectOf(active);

		// Pick up icon, hold at right edge to auto-scroll to Page 2
		await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
		await page.mouse.down();
		await page.mouse.move(375, from.y + from.height / 2, { steps: 10 });

		// Wait for Page 2 slider to settle on screen (page1 left ~= 0)
		await expect
			.poll(() => page1.evaluate(el => Math.abs(el.getBoundingClientRect().left)), {
				timeout: 5000,
			})
			.toBeLessThan(2);

		// Drop directly onto Page 2 Row 1, Column 3 (`empty-1-2`)
		const col3Slot = page1.locator('[data-empty-slot="empty-1-2"]');
		const col3Rect = await rectOf(col3Slot);
		await page.mouse.move(col3Rect.x + col3Rect.width / 2, col3Rect.y + col3Rect.height / 2, {
			steps: 8,
		});
		await page.mouse.up();

		// Icon must now be mounted on Page 2 right at Column 3's X and Y coordinates.
		const movedOnPage2 = page1.locator(`[data-app-id="${activeId}"]`);
		await expect(movedOnPage2).toBeVisible({ timeout: 4000 });
		const landed = await rectOf(movedOnPage2);
		expect(Math.abs(landed.x - col3Rect.x)).toBeLessThan(8);
		expect(Math.abs(landed.y - col3Rect.y)).toBeLessThan(8);
	});

	test('dropping onto an occupied icon shifts toward the nearest empty gap without rippling unrelated rows', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible();
		const page0 = page.locator('.ios-app-grid-page').first();
		const icons = page0.locator('[data-app-id]');
		const before = await orderOf(icons);
		// Row 3: before[4..7], Row 4: before[8..11]
		const [r3c1, , r3c3, r3c4, r4c1, , r4c3] = before.slice(4, 11);
		if (!r3c1 || !r3c3 || !r3c4 || !r4c1 || !r4c3) throw new Error('Missing fixture icons');

		// Enter edit mode
		await page.mouse.move(80, 150);
		await page.mouse.down();
		await expect(page.getByRole('button', { name: 'Done editing home screen' })).toBeVisible();
		await page.mouse.up();
		await expectSettledGrid(page);

		// First vacate Row 3 Col 1 (slot 4) into an empty slot at the bottom
		const r3c1El = page0.locator(`[data-app-id="${r3c1}"]`);
		const emptyBottom = page0.locator('[data-empty-slot="empty-0-18"]');
		const from1 = await rectOf(r3c1El);
		const to1 = await rectOf(emptyBottom);
		await page.mouse.move(from1.x + from1.width / 2, from1.y + from1.height / 2);
		await page.mouse.down();
		await page.mouse.move(to1.x + to1.width / 2, to1.y + to1.height / 2, { steps: 8 });
		await page.mouse.up();
		await expect.poll(async () => Math.abs((await rectOf(r3c1El)).y - to1.y)).toBeLessThan(8);

		// Now drag Row 4 Col 3 (r4c3) onto Row 3 Col 3 (r3c3). Nearest gap is slot 4 (left, dist 2).
		// Row 3 Col 4 (r3c4) and Row 4 Col 1 (r4c1) must NOT ripple across rows!
		const r3c4Before = await rectOf(page0.locator(`[data-app-id="${r3c4}"]`));
		const r4c1Before = await rectOf(page0.locator(`[data-app-id="${r4c1}"]`));
		const srcRect = await rectOf(page0.locator(`[data-app-id="${r4c3}"]`));
		const dstRect = await rectOf(page0.locator(`[data-app-id="${r3c3}"]`));

		await page.mouse.move(srcRect.x + srcRect.width / 2, srcRect.y + srcRect.height / 2);
		await page.mouse.down();
		await page.mouse.move(dstRect.x + dstRect.width / 2, dstRect.y + dstRect.height / 2, {
			steps: 10,
		});
		await page.waitForTimeout(300);

		// During hover: r3c3 glides LEFT toward the gap; r3c4 & r4c1 stay completely still!
		const r3c3During = await rectOf(page0.locator(`[data-app-id="${r3c3}"]`));
		const r3c4During = await rectOf(page0.locator(`[data-app-id="${r3c4}"]`));
		const r4c1During = await rectOf(page0.locator(`[data-app-id="${r4c1}"]`));
		expect(dstRect.x - r3c3During.x).toBeGreaterThan(60);
		expect(Math.abs(r3c4During.x - r3c4Before.x)).toBeLessThan(4);
		expect(Math.abs(r4c1During.x - r4c1Before.x)).toBeLessThan(4);

		await page.mouse.up();

		// After drop: r4c3 took dstRect, r3c4 & r4c1 stayed put!
		await expect
			.poll(async () => Math.abs((await rectOf(page0.locator(`[data-app-id="${r4c3}"]`))).x - dstRect.x))
			.toBeLessThan(8);
		const r3c4After = await rectOf(page0.locator(`[data-app-id="${r3c4}"]`));
		const r4c1After = await rectOf(page0.locator(`[data-app-id="${r4c1}"]`));
		expect(Math.abs(r3c4After.x - r3c4Before.x)).toBeLessThan(4);
		expect(Math.abs(r4c1After.x - r4c1Before.x)).toBeLessThan(4);
	});
});
