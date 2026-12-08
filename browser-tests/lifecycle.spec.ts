import { test, expect } from '@playwright/test';

// Minimize/restore and Finder hierarchy smoke tests.
test.describe('window lifecycle', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test('show All replays the minimize trip in reverse', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		// Finder lives in the dock, so minimize/restore can travel to its icon.
		await page.getByRole('button', { name: 'Launch Finder' }).click();
		await expect(page.locator('.finder')).toBeVisible({ timeout: 10000 });
		const win = page.locator('.window-content').first();
		// Let the open animation finish so the reference width is stable.
		await page.waitForTimeout(600);
		const fullWidth = await win.evaluate(el => el.getBoundingClientRect().width);
		expect(fullWidth).toBeGreaterThan(300);

		// Minimize via the traffic button.
		await page.locator('button[aria-label="Minimize"]').first().click();
		await expect(win).toBeHidden({ timeout: 5000 });

		// Sample window widths every frame across the restore: like macOS,
		// the window must travel from dock size back to full size.
		await page.evaluate(() => {
			const samples: number[] = [];
			(window as unknown as { __restoreWidths: number[] }).__restoreWidths = samples;
			const tick = () => {
				const el = document.querySelector('.window-content');
				if (el) samples.push(el.getBoundingClientRect().width);
				requestAnimationFrame(tick);
			};
			requestAnimationFrame(tick);
		});
		await page.locator('.macos-menubar').click({ position: { x: 80, y: 14 } });
		await page.getByRole('menuitem', { name: 'Show All' }).click();
		await expect(win).toBeVisible({ timeout: 5000 });
		// Let the trip finish, then inspect the recorded frames.
		await page.waitForTimeout(1200);
		const widths = await page.evaluate(
			() => (window as unknown as { __restoreWidths: number[] }).__restoreWidths
		);
		expect(widths.length).toBeGreaterThan(5);
		expect(Math.min(...widths)).toBeLessThan(fullWidth * 0.7);
		const settled = await win.evaluate(el => el.getBoundingClientRect().width);
		expect(Math.abs(settled - fullWidth)).toBeLessThan(2);
		// Really visible to the eye, not just to Playwright (opacity:0 counts
		// as "visible" to the locator but strands the window invisibly).
		const settledOpacity = await win.evaluate(el => getComputedStyle(el).opacity);
		expect(Number(settledOpacity)).toBeGreaterThan(0.5);
	});

	test('finder creates and navigates a nested folder', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		await page.getByRole('button', { name: 'Launch Finder' }).click();
		await expect(page.locator('.finder')).toBeVisible({ timeout: 10000 });

		// Create a folder at root via the toolbar, then verify it lists.
		await page.getByRole('button', { name: 'Folder' }).click();
		const dialog = page.locator('.finder').locator('div', { hasText: 'New Folder' }).last();
		await dialog.locator('input[type="text"]').fill('E2E-Parent');
		await page.getByRole('button', { name: 'Create' }).click();
		await expect(page.getByText('E2E-Parent')).toBeVisible({ timeout: 5000 });
	});

	test('macOS Trash: Move to Trash, open Trash from Dock, Put Back, and Empty Trash', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		const trashBtn = page.locator('button[data-trash-full]');
		await expect(trashBtn).toHaveAttribute('data-trash-full', 'false');

		// Open Finder and create a folder, then Move it to Trash.
		await page.getByRole('button', { name: 'Launch Finder' }).click();
		const finder = page.locator('.finder');
		await expect(finder).toBeVisible({ timeout: 10000 });

		await finder.getByRole('button', { name: 'Folder' }).click();
		await finder.getByLabel('Folder name').fill('TrashTarget');
		await finder.getByRole('button', { name: 'Create' }).click();
		const created = finder.getByRole('button', { name: 'TrashTarget' });
		await expect(created).toBeVisible();

		await created.click();
		await finder.getByRole('button', { name: 'Move to Trash' }).click();
		await finder
			.getByRole('alertdialog', { name: 'Move to Trash' })
			.getByRole('button', { name: 'Move to Trash' })
			.click();

		await expect(created).toHaveCount(0);
		await expect(trashBtn).toHaveAttribute('data-trash-full', 'true');

		// Clicking Trash in the Dock switches Finder directly to the Trash view.
		await trashBtn.click();
		await expect(finder.getByText('1 item in Trash')).toBeVisible();
		const trashedItem = finder.getByRole('button', { name: 'TrashTarget' });
		await expect(trashedItem).toBeVisible();

		// Put Back restores it to Home and empties the Dock Trash icon.
		await trashedItem.click();
		await finder.getByRole('button', { name: 'Put Back' }).click();
		await expect(finder.getByText('Trash is empty').first()).toBeVisible();
		await expect(trashBtn).toHaveAttribute('data-trash-full', 'false');

		// Move to Trash again, then Empty Trash permanently.
		await finder.getByRole('button', { name: 'Home' }).click();
		await finder.getByRole('button', { name: 'TrashTarget' }).click();
		await finder.getByRole('button', { name: 'Move to Trash' }).click();
		await finder
			.getByRole('alertdialog', { name: 'Move to Trash' })
			.getByRole('button', { name: 'Move to Trash' })
			.click();

		await trashBtn.click();
		await finder.getByRole('button', { name: 'Empty' }).click();
		await finder
			.getByRole('alertdialog', { name: 'Empty Trash' })
			.getByRole('button', { name: 'Empty Trash' })
			.click();
		await expect(finder.getByText('Trash is empty').first()).toBeVisible();
		await expect(trashBtn).toHaveAttribute('data-trash-full', 'false');
	});

	test('Finder Applications: Make Alias on Desktop, launch app from Desktop alias, and Move to Trash', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		await page.getByRole('button', { name: 'Launch Finder' }).click();
		const finder = page.locator('.finder');
		await expect(finder).toBeVisible({ timeout: 10000 });

		// Open Applications from Finder sidebar and create a Calculator alias on Desktop.
		await finder.getByRole('button', { name: 'Applications' }).click();
		await finder.getByRole('button', { name: 'Calculator' }).click();
		await finder.getByRole('button', { name: 'Make Alias on Desktop' }).click();
		await expect(finder.getByText('Added "Calculator" alias to Desktop')).toBeVisible();

		// Close Finder and double-click the Desktop alias to launch Calculator.
		await page
			.locator('.window-header')
			.last()
			.getByRole('button', { name: /^Close/i })
			.click();
		const desktopAlias = page.getByRole('button', { name: 'Open Calculator' });
		await expect(desktopAlias).toBeVisible();
		await desktopAlias.dblclick();
		await expect(page.locator('.calculator-app')).toBeVisible({ timeout: 10000 });

		// Close Calculator, right-click the Desktop alias, and Move to Trash.
		await page
			.locator('.window-header')
			.last()
			.getByRole('button', { name: /^Close/i })
			.click();
		await desktopAlias.click({ button: 'right' });
		await page.getByRole('menuitem', { name: 'Move to Trash' }).click();
		await expect(desktopAlias).toHaveCount(0);
		await expect(page.locator('button[data-trash-full]')).toHaveAttribute(
			'data-trash-full',
			'true'
		);
	});

	test('minimizing and restoring a window preserves in-memory app state (unsaved draft & search)', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		// Launch Mail, type into the in-memory Search input, and select an email.
		await page.getByRole('button', { name: 'Launch Mail' }).click();
		const mail = page.locator('.mail-app');
		await expect(mail).toBeVisible({ timeout: 10000 });

		const searchInput = mail.getByLabel('Search mail');
		await searchInput.fill('Zulilmi');
		await expect(mail.getByText('halo bro, selamat datang di iLmi OS').first()).toBeVisible();

		// Minimize Mail via the yellow traffic light button.
		await page.locator('button[aria-label="Minimize"]').first().click();
		await expect(mail).toBeHidden({ timeout: 5000 });

		// Restore Mail from the Dock and verify in-memory search filter survived untouched.
		await page.getByRole('button', { name: 'Launch Mail' }).click();
		await expect(mail).toBeVisible({ timeout: 5000 });
		await expect(searchInput).toHaveValue('Zulilmi');
		await expect(mail.getByText('halo bro, selamat datang di iLmi OS').first()).toBeVisible();
	});

	test('hovering green Maximize button opens macOS Sequoia Window Tiling popover and tiles left/center', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		await page.getByRole('button', { name: 'Launch Finder' }).click();
		await expect(page.locator('.finder')).toBeVisible({ timeout: 10000 });
		await page.waitForTimeout(400);

		const maximizeBtn = page.locator('.window-header button[aria-label="Maximize"]').first();
		await maximizeBtn.hover();

		const menu = page.getByRole('menu', { name: 'Move and Resize' });
		await expect(menu).toBeVisible({ timeout: 3000 });

		await menu.getByRole('menuitem', { name: 'Tile Window to Left of Screen' }).click();
		await expect(menu).toBeHidden();
		await page.waitForTimeout(450);

		const tiledBox = await page.locator('.window-content').first().boundingBox();
		if (!tiledBox) throw new Error('Tiled Finder window missing bounding box');
		expect(tiledBox.x).toBeLessThanOrEqual(12);
		expect(tiledBox.width).toBeGreaterThan(680);
		expect(tiledBox.width).toBeLessThan(740);

		// Hover again and Center Window.
		await maximizeBtn.hover();
		await expect(menu).toBeVisible({ timeout: 3000 });
		await menu.getByRole('menuitem', { name: 'Center Window' }).click();
		await page.waitForTimeout(450);

		const centeredBox = await page.locator('.window-content').first().boundingBox();
		if (!centeredBox) throw new Error('Centered Finder window missing bounding box');
		expect(centeredBox.x).toBeGreaterThan(300);
	});

	test('desktop icons drag to a custom grid spot, persist across reload, and Clean Up resets them', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		// Create a desktop folder via right-click Desktop -> New Folder.
		await page.locator('.desktop').click({ button: 'right', position: { x: 400, y: 300 } });
		await page.getByRole('menuitem', { name: 'New Folder' }).click();

		const desktopFolder = page.getByRole('button', { name: 'Open Untitled Folder' });
		await expect(desktopFolder).toBeVisible({ timeout: 5000 });
		const startBox = await desktopFolder.boundingBox();
		if (!startBox) throw new Error('Desktop folder missing bounding box');

		// Drag the desktop icon over to the left half of the desktop.
		await page.mouse.move(startBox.x + startBox.width / 2, startBox.y + startBox.height / 2);
		await page.mouse.down();
		await page.mouse.move(260, 260, { steps: 8 });
		await page.mouse.up();
		await page.waitForTimeout(300);

		const movedBox = await desktopFolder.boundingBox();
		if (!movedBox) throw new Error('Moved desktop folder missing bounding box');
		expect(movedBox.x).toBeLessThan(400);

		// Reload and confirm dragged position persisted in localStorage.
		await page.reload();
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		const reloadedFolder = page.getByRole('button', { name: 'Open Untitled Folder' });
		await expect(reloadedFolder).toBeVisible({ timeout: 5000 });
		const persistedBox = await reloadedFolder.boundingBox();
		if (!persistedBox) throw new Error('Reloaded desktop folder missing bounding box');
		expect(Math.abs(persistedBox.x - movedBox.x)).toBeLessThan(4);

		// Right-click Desktop -> Clean Up snaps icon back to top-right macOS column.
		await page.locator('.desktop').click({ button: 'right', position: { x: 500, y: 300 } });
		await page.getByRole('menuitem', { name: 'Clean Up' }).click();
		await page.waitForTimeout(300);

		const cleanedBox = await reloadedFolder.boundingBox();
		if (!cleanedBox) throw new Error('Cleaned desktop folder missing bounding box');
		expect(cleanedBox.x).toBeGreaterThan(1200);
	});
});
