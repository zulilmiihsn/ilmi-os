import { test, expect, type Page } from '@playwright/test';

async function bootMobile(page: Page) {
	await page.goto('/');
	await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });
}

async function openMobileApp(page: Page, appId: string, rootSelector: string) {
	await page.locator(`[data-app-id="${appId}"]`).first().tap();
	const app = page.locator(rootSelector);
	await expect(app).toBeVisible({ timeout: 10000 });
	return app;
}

test.describe('iOS stock apps (Contacts, Voice Memos, Compass)', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test('Contacts: My Card, create contact, search filter, detail Share Contact, and persist across reload', async ({
		page,
	}) => {
		await bootMobile(page);
		const contacts = await openMobileApp(page, 'contacts', '.contacts-app');

		// My Card is rendered at the top of the list.
		await expect(contacts.getByRole('button', { name: /Zul Ilmi Ihsan.*My Card/i }).first()).toBeVisible();

		// Create a new contact via the scoped modal sheet.
		await contacts.getByRole('button', { name: 'Add Contact' }).first().click();
		const dialog = contacts.getByRole('dialog', { name: 'New Contact' });
		await expect(dialog).toBeVisible();
		await dialog.getByLabel('First name').fill('Nadia');
		await dialog.getByLabel('Last name').fill('Kurnia');
		await dialog.getByLabel('Phone').fill('+62 812 5550 1234');
		await dialog.getByLabel('Email').fill('nadia@ilmi.dev');
		await dialog.getByRole('button', { name: 'Done' }).click();
		await expect(dialog).toBeHidden();

		// Saving opens the new contact poster directly; verify email + Share Contact action.
		await expect(contacts.getByText('nadia@ilmi.dev').first()).toBeVisible();
		await contacts.getByRole('button', { name: /Share Contact/i }).first().click();
		await expect(contacts.getByRole('status').first()).toBeVisible();

		// Navigate back to the Contacts list, filter via Search, then clear search.
		await contacts.getByRole('button', { name: /Contacts/i }).first().click();
		const search = contacts.getByLabel('Search contacts').first();
		await expect(search).toBeVisible();
		await search.fill('Nadia');
		await expect(contacts.getByRole('button', { name: /Nadia Kurnia/i }).first()).toBeVisible();
		await contacts.getByRole('button', { name: 'Clear search' }).first().click();

		// Reload and confirm new contact persisted in ilmi:contacts:v1.
		await page.reload();
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });
		const reopened = await openMobileApp(page, 'contacts', '.contacts-app');
		await expect(reopened.getByRole('button', { name: /Nadia Kurnia/i }).first()).toBeVisible();
	});

	test('Voice Memos: record, pause/resume, save, expand player, favorite, and persist across reload', async ({
		page,
	}) => {
		await bootMobile(page);
		const memos = await openMobileApp(page, 'voicememos', '.voicememos-app');

		// Start recording (falls back cleanly to simulated acoustic peaks in headless browser).
		await memos.getByRole('button', { name: 'Start recording' }).first().click();
		await expect(memos.getByRole('button', { name: 'Stop recording' }).first()).toBeVisible();

		// Pause and resume controls respond cleanly.
		await memos.getByRole('button', { name: 'Pause recording' }).first().click();
		await expect(memos.getByRole('button', { name: 'Resume recording' }).first()).toBeVisible();
		await memos.getByRole('button', { name: 'Resume recording' }).first().click();

		await page.waitForTimeout(1100);
		await memos.getByRole('button', { name: 'Stop recording' }).first().click();
		await expect(memos.getByRole('button', { name: 'Start recording' }).first()).toBeVisible({
			timeout: 5000,
		});

		// Newly saved recording auto-expands at top of list with inline playback + actions menu.
		await expect(memos.getByText(/New Recording/i).first()).toBeVisible();
		await expect(memos.getByRole('button', { name: /^Play New Recording/i }).first()).toBeVisible();

		// Open action menu and favorite the recording.
		const moreBtn = memos.getByRole('button', { name: /^More actions for New Recording/i }).first();
		await moreBtn.click();
		const menu = memos.getByRole('menu', { name: /^Actions for New Recording/i });
		await expect(menu).toBeVisible();
		await menu.getByRole('menuitem', { name: /Favorite/i }).click();
		await expect(memos.getByLabel('Favorited').first()).toBeVisible();

		// Reload and confirm new recording persisted in ilmi:voicememos:v1.
		await page.reload();
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });
		const reopened = await openMobileApp(page, 'voicememos', '.voicememos-app');
		await expect(reopened.getByText(/New Recording/i).first()).toBeVisible();
	});

	test('Compass: rotate dial, lock/unlock bearing, switch to Level mode, and hand off coordinates to Maps', async ({
		page,
	}) => {
		await bootMobile(page);
		const compass = await openMobileApp(page, 'compass', '.compass-app');

		// Dial slider responds to keyboard arrows and locks/unlocks bearing with Enter.
		const dial = compass.getByRole('slider', { name: 'Compass dial' });
		await expect(dial).toBeVisible();
		const initialVal = (await dial.getAttribute('aria-valuenow')) ?? '0';
		await dial.focus();
		await dial.press('Shift+ArrowRight');
		await expect(dial).not.toHaveAttribute('aria-valuenow', initialVal);

		await dial.press('Enter');
		const unlockBtn = compass.getByRole('button', { name: /^Unlock bearing locked at/i });
		await expect(unlockBtn).toBeVisible();
		await unlockBtn.click();
		await expect(unlockBtn).toBeHidden();

		// Switcher pill must stay anchored at the exact same coordinates across Compass & Level modes.
		const switcher = compass.getByRole('navigation', { name: 'Compass view switcher' });
		const compassSwitcherBox = await switcher.boundingBox();
		expect(compassSwitcherBox).not.toBeNull();

		// Switch to Level page via segmented switcher and adjust tilt back to 0°.
		await compass.getByRole('button', { name: 'Level mode' }).click();
		const levelSlider = compass.getByRole('slider', { name: 'Spirit level tilt angle' });
		await expect(levelSlider).toBeVisible();
		const horizonCheck = await compass.evaluate(el => {
			const horizon = el.querySelector<HTMLElement>('[data-level-horizon="true"]');
			const rect = el.getBoundingClientRect();
			const diag = Math.hypot(rect.width, rect.height);
			return {
				width: horizon?.offsetWidth ?? 0,
				height: horizon?.offsetHeight ?? 0,
				diag,
			};
		});
		expect(horizonCheck.width).toBeGreaterThan(horizonCheck.diag);
		expect(horizonCheck.height).toBeGreaterThan(horizonCheck.diag);
		const levelSwitcherBox = await switcher.boundingBox();
		expect(levelSwitcherBox).not.toBeNull();
		if (compassSwitcherBox && levelSwitcherBox) {
			expect(Math.abs(levelSwitcherBox.x - compassSwitcherBox.x)).toBeLessThan(0.5);
			expect(Math.abs(levelSwitcherBox.y - compassSwitcherBox.y)).toBeLessThan(0.5);
			expect(Math.abs(levelSwitcherBox.width - compassSwitcherBox.width)).toBeLessThan(0.5);
			expect(Math.abs(levelSwitcherBox.height - compassSwitcherBox.height)).toBeLessThan(0.5);
		}
		await levelSlider.focus();
		await levelSlider.press('Shift+ArrowRight');
		await expect(levelSlider).not.toHaveAttribute('aria-valuenow', '0');
		await levelSlider.press('0');
		await expect(levelSlider).toHaveAttribute('aria-valuenow', '0');

		// Return to Compass mode and hand off live coordinates to Maps.
		await compass.getByRole('button', { name: 'Compass mode' }).click();
		await expect(dial).toBeVisible();
		await compass.getByRole('button', { name: 'Open coordinates in Maps' }).click();
		const maps = page.locator('.maps-app');
		await expect(maps).toBeVisible({ timeout: 10000 });
		const attrBtn = maps.getByRole('button', { name: 'Map attribution' });
		await expect(attrBtn).toHaveAttribute('aria-expanded', 'false');
		await expect(attrBtn).not.toContainText('OpenStreetMap');
		await attrBtn.click();
		await expect(attrBtn).toHaveAttribute('aria-expanded', 'true');
		await expect(attrBtn).toContainText('OpenStreetMap');

		// Bottom sheet starts collapsed in peek detent; 3D button shows target action '3D' -> '2D'.
		await expect(maps.getByRole('button', { name: 'Expand maps sheet' })).toBeVisible();
		const btn3d = maps.getByRole('button', { name: 'Switch to 3D view' });
		await expect(btn3d).toHaveText('3D');
		await btn3d.click();
		await expect(maps.getByRole('button', { name: 'Switch to 2D view' })).toHaveText('2D');

		// Choose Map sheet opens, switches to Satellite, and closes on Escape.
		await maps.getByRole('button', { name: 'Choose map mode' }).click();
		const chooseMapDialog = maps.getByRole('dialog', { name: 'Choose Map' });
		await expect(chooseMapDialog).toBeVisible();
		await chooseMapDialog.getByRole('button', { name: 'Satellite' }).click();
		await expect(chooseMapDialog.getByRole('button', { name: 'Satellite' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await page.keyboard.press('Escape');
		await expect(chooseMapDialog).toBeHidden();
	});

	test('Liquid Glass tint slider lives inside Display & Brightness, updates CSS vars, and persists across reload', async ({
		page,
	}) => {
		await bootMobile(page);
		const settings = await openMobileApp(page, 'settings', '.settings-app');

		// Root iOS Settings shows clean grouped categories without raw inline sliders.
		await expect(settings.getByLabel('Liquid Glass tint')).toBeHidden();
		await settings.getByRole('button', { name: /Display & Brightness/i }).click();
		await expect(
			settings.getByRole('heading', { name: 'Display & Brightness', exact: true })
		).toBeVisible();

		const slider = settings.getByLabel('Liquid Glass tint');
		await expect(slider).toBeVisible();
		await expect(slider).toHaveValue('50');

		// Slide to Tinted (100) and verify --lg-blur updates live on <html>.
		await slider.fill('100');
		await expect(slider).toHaveValue('100');
		const blurAt100 = await page.evaluate(() =>
			getComputedStyle(document.documentElement).getPropertyValue('--lg-blur').trim()
		);
		expect(blurAt100).toBe('38px');

		// Return to root and verify General -> Storage nested back navigation.
		await settings.getByRole('button', { name: 'Settings' }).click();
		await settings.getByRole('button', { name: /^General$/i }).click();
		await expect(settings.getByRole('heading', { name: 'General', exact: true })).toBeVisible();
		await settings.getByRole('button', { name: /Storage/i }).click();
		await expect(settings.getByRole('heading', { name: 'Storage', exact: true })).toBeVisible();
		await settings.getByRole('button', { name: 'General' }).click();
		await expect(settings.getByRole('heading', { name: 'General', exact: true })).toBeVisible();

		// Reload and confirm glassTint persisted cleanly.
		await page.reload();
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });
		const blurAfterReload = await page.evaluate(() =>
			getComputedStyle(document.documentElement).getPropertyValue('--lg-blur').trim()
		);
		expect(blurAfterReload).toBe('38px');
	});
});
