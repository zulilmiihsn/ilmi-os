import { test, expect } from '@playwright/test';

// Desktop shell: render + console errors + window focus/maximize behavior.
test.describe('desktop shell', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test('boots to desktop without console errors', async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', err => errors.push(err.message));
		await page.goto('/');
		// Boot screen gives way to the desktop shell.
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		expect(errors).toEqual([]);
	});

	test('clicking an inactive window body focuses it', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		// Open two apps via macOS Launchpad.
		await page.getByRole('button', { name: 'Launch Applications' }).click();
		await page.locator('[data-launchpad-app="calculator"]').click();
		await page.getByRole('button', { name: 'Launch Applications' }).click();
		await page.locator('[data-launchpad-app="clock"]').click();
		const windows = page.locator('.window-content');
		await expect(windows).toHaveCount(2);
		// Drag the top window aside so the first window's body is exposed.
		// Split into steps: the app attaches move/up listeners on re-render.
		await page.evaluate(() => {
			const header = document.querySelectorAll('.window-header')[1] as HTMLElement;
			const r = header.getBoundingClientRect();
			(header as unknown as { __dragFrom: number[] }).__dragFrom = [r.left + 200, r.top + 18];
			header.dispatchEvent(
				new MouseEvent('mousedown', {
					bubbles: true,
					cancelable: true,
					clientX: r.left + 200,
					clientY: r.top + 18,
					buttons: 1,
				})
			);
		});
		await page.waitForTimeout(500);
		await page.evaluate(() => {
			const header = document.querySelectorAll('.window-header')[1] as HTMLElement;
			const [x = 0, y = 0] = (header as unknown as { __dragFrom: number[] }).__dragFrom;
			const opts = (cx: number, cy: number): MouseEventInit => ({
				bubbles: true,
				cancelable: true,
				clientX: cx,
				clientY: cy,
				buttons: 1,
			});
			window.dispatchEvent(new MouseEvent('mousemove', opts(x + 300, y + 130)));
			window.dispatchEvent(new MouseEvent('mouseup', opts(x + 300, y + 130)));
		});
		// Click the first window's body: it must become the focused one.
		// force: the inactive window's own transparent overlay sits on top by
		// design; the click must still bubble to the window root handler.
		await windows.first().click({ position: { x: 30, y: 60 }, force: true });
		await expect
			.poll(async () =>
				page.evaluate(() => {
					const contents = Array.from(document.querySelectorAll('.window-content'));
					return contents.map(el => !el.classList.contains('pointer-events-none'));
				})
			)
			.toEqual([true, false]);
	});

	test('double-clicking app content does not maximize the window', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		await page.getByRole('button', { name: 'Launch Applications' }).click();
		await page.locator('[data-launchpad-app="terminal"]').click();
		const win = page.locator('.window-content').first();
		await expect(win).toBeVisible();
		const before = await page.evaluate(() =>
			document.body.innerHTML.includes('translate3d(0, 0, 0)')
		);
		await win.dblclick({ position: { x: 30, y: 30 } });
		// Still not maximized: transform must not snap to fullscreen origin.
		const after = await page.evaluate(() =>
			document.body.innerHTML.includes('translate3d(0, 0, 0)')
		);
		expect(after).toBe(before);
	});

	test('control center opens as theme-aware frosted glass with blue active tiles', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		await page.getByRole('button', { name: 'Control Center' }).click();
		const panel = page.locator('.control-center');
		await expect(panel).toBeVisible({ timeout: 5000 });

		const lightFrame = await page.evaluate(() => {
			const el = document.querySelector('.control-center');
			if (!el) return null;
			const style = getComputedStyle(el);
			return {
				bg: style.backgroundColor,
				backdrop: style.backdropFilter,
			};
		});
		expect(lightFrame).not.toBeNull();
		// Light mode macOS Liquid Glass: translucent light white surface + blur.
		expect(lightFrame!.bg).toMatch(/rgba\(\s*255,\s*255,\s*255,\s*0\.\d+\s*\)/);
		expect(lightFrame!.backdrop).toContain('blur');

		// Wi-Fi starts on: its tile renders iOS blue like macOS toggles.
		const wifiTile = await page.evaluate(() => {
			const btn = document.querySelector('.control-center button[aria-label^="Wi-Fi"]');
			return btn ? getComputedStyle(btn).backgroundColor : 'missing';
		});
		expect(wifiTile).toBe('rgb(0, 122, 255)');

		// Switching to Dark Mode shifts Control Center to matching dark frosted glass.
		await panel.getByRole('button', { name: /^Dark Mode/i }).click();
		await expect(page.locator('html')).toHaveClass(/\bdark\b/);
		const darkBg = await page.evaluate(() => {
			const el = document.querySelector('.control-center');
			return el ? getComputedStyle(el).backgroundColor : '';
		});
		expect(darkBg).not.toBe(lightFrame!.bg);
		// Dark mode macOS Liquid Glass: dark translucent surface (distinct from light glass).
		expect(darkBg).toMatch(
			/rgba\(\s*(?:1\d|2\d|3\d),\s*(?:1\d|2\d|3\d),\s*(?:1\d|2\d|3\d),\s*0\.\d+\s*\)/
		);
	});

	test('menubar menus fade in instead of popping', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		await page.getByRole('button', { name: 'Apple menu' }).click();
		// The Apple menu dropdown animates open like macOS menus.
		const menu = page.getByRole('menu').first();
		await expect(menu).toBeVisible({ timeout: 5000 });
		// zoomIn95 carries the fade (opacity 0→1) plus the scale; later
		// keyframe rules win over .fade-in, so either name proves motion.
		const animationName = await menu.evaluate(el => getComputedStyle(el).animationName);
		expect(animationName).toMatch(/fadeIn|zoomIn/);
	});

	test('control center tiles give feedback and toggle', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		await page.getByRole('button', { name: 'Control Center' }).click();
		const wifi = page.locator('.control-center button[aria-label^="Wi-Fi"]');
		await expect(wifi).toBeVisible({ timeout: 5000 });

		// Hover feedback (macOS highlight cue).
		await wifi.hover();
		const hoverFilter = await wifi.evaluate(el => getComputedStyle(el).filter);
		expect(hoverFilter).toContain('brightness');

		// Toggle off and back on; the tile color follows the state.
		const bgOf = () => wifi.evaluate(el => getComputedStyle(el).backgroundColor);
		await wifi.click();
		await expect.poll(bgOf, { timeout: 3000 }).not.toBe('rgb(0, 122, 255)');
		await wifi.click();
		await expect.poll(bgOf, { timeout: 3000 }).toBe('rgb(0, 122, 255)');

		// Every tile is alive: AirDrop (ex-User Profile dead button) toggles too.
		const airdrop = page.locator('.control-center button[aria-label^="AirDrop"]');
		await airdrop.click();
		await expect(airdrop).toHaveAttribute('aria-label', 'AirDrop Off');
		await airdrop.click();
		await expect(airdrop).toHaveAttribute('aria-label', 'AirDrop On');

		// Full Screen + Install App (PWA) quick actions exist; clicking Install App opens <pwa-install> dialog.
		await expect(page.locator('.control-center button[aria-label^="Full Screen"]')).toBeVisible();
		const installBtn = page.locator('.control-center button[aria-label^="Install App"]');
		await expect(installBtn).toBeVisible();
		await installBtn.click();
		await expect
			.poll(
				async () =>
					page.evaluate(() => {
						const el = document.getElementById('ilmi-pwa-install') as
							| (HTMLElement & { isDialogHidden?: boolean })
							| null;
						return el ? el.isDialogHidden : null;
					}),
				{ timeout: 5000 }
			)
			.toBe(false);
		await page.evaluate(() => {
			const el = document.getElementById('ilmi-pwa-install') as
				| (HTMLElement & { hideDialog?: () => void })
				| null;
			el?.hideDialog?.();
		});

		// About This Mac modal uses unified Liquid Glass backdrop blur.
		await page.getByRole('button', { name: 'Apple menu' }).click();
		await page.getByRole('menuitem', { name: 'About This Mac' }).click();
		const aboutDialog = page.getByRole('dialog', { name: 'About This Mac' });
		await expect(aboutDialog).toBeVisible({ timeout: 5000 });
		const aboutBlur = await aboutDialog.evaluate(el => {
			const s = getComputedStyle(el);
			return (
				s.backdropFilter ||
				(s as unknown as { webkitBackdropFilter?: string }).webkitBackdropFilter ||
				''
			);
		});
		expect(aboutBlur).toContain('blur');
		await aboutDialog.getByRole('button', { name: 'Close About This Mac' }).click();
	});

	test('dock shows app names on hover and bounces icons on launch', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		const finderIcon = page.locator('.dock-item[data-app-id="finder"]');
		await finderIcon.hover();
		// Name tooltip fades in after a beat, like macOS (opacity-based:
		// Playwright visibility ignores opacity, so assert computed opacity).
		const tooltip = finderIcon.locator('.dock-tooltip');
		await expect(tooltip).toHaveText('Finder');
		await expect
			.poll(async () => tooltip.evaluate(el => Number(getComputedStyle(el).opacity)), {
				timeout: 4000,
			})
			.toBeGreaterThan(0.5);
		// Clicking launches with a bounce cue on the icon itself.
		const bouncePromise = finderIcon.evaluate(
			el =>
				new Promise<string>(resolve => {
					const current = getComputedStyle(el).animationName;
					if (current.includes('dockBounce')) {
						resolve(current);
						return;
					}
					const onStart = (e: Event) => {
						el.removeEventListener('animationstart', onStart);
						resolve(
							e instanceof AnimationEvent ? e.animationName : getComputedStyle(el).animationName
						);
					};
					el.addEventListener('animationstart', onStart);
					setTimeout(() => {
						el.removeEventListener('animationstart', onStart);
						resolve(getComputedStyle(el).animationName);
					}, 3000);
				})
		);
		await finderIcon.click();
		expect(await bouncePromise).toContain('dockBounce');
		await expect(page.locator('.finder')).toBeVisible({ timeout: 10000 });
	});

	test('Spotlight calculator, Lock Screen, and dynamic Dock running app work cleanly', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		// Spotlight quick math evaluation
		await page.getByRole('button', { name: 'Search' }).click();
		const spotlightInput = page.getByRole('textbox', { name: 'Spotlight Search' });
		await expect(spotlightInput).toBeVisible({ timeout: 5000 });
		await spotlightInput.fill('24 * 15');
		await expect(page.locator('.spotlight-container')).toContainText('360');
		await page.keyboard.press('Escape');

		// Launch Terminal via Launchpad -> appears dynamically in Dock after divider
		await page.getByRole('button', { name: 'Launch Applications' }).click();
		await expect(page.getByRole('dialog', { name: 'Applications' })).toBeVisible();
		await page.locator('[data-launchpad-app="terminal"]').click();
		await expect(page.locator('.terminal')).toBeVisible({ timeout: 10000 });
		await expect(page.locator('.macos-dock .dock-item[data-app-id="terminal"]')).toBeVisible();

		// About This Mac via Apple menu -> credits Zul Ilmi Ihsan, Escape closes, More Info opens Settings
		await page.getByRole('button', { name: 'Apple menu' }).click();
		await page.getByRole('menuitem', { name: 'About This Mac' }).click();
		const aboutDialog = page.getByRole('dialog', { name: 'About This Mac' });
		await expect(aboutDialog).toBeVisible({ timeout: 5000 });
		await expect(aboutDialog).toContainText('Zul Ilmi Ihsan');
		await page.keyboard.press('Escape');
		await expect(aboutDialog).toBeHidden({ timeout: 5000 });

		await page.getByRole('button', { name: 'Apple menu' }).click();
		await page.getByRole('menuitem', { name: 'About This Mac' }).click();
		await expect(aboutDialog).toBeVisible({ timeout: 5000 });
		await aboutDialog.getByRole('button', { name: 'More Info...' }).click();
		await expect(aboutDialog).toBeHidden({ timeout: 5000 });
		await expect(page.locator('.settings-app').first()).toBeVisible({ timeout: 10000 });

		// Lock Screen via Apple menu -> Enter unlocks cleanly
		await page.getByRole('button', { name: 'Apple menu' }).click();
		await page.getByRole('menuitem', { name: /Lock Screen/ }).click();
		const lockDialog = page.getByRole('dialog', { name: 'Lock Screen' });
		await expect(lockDialog).toBeVisible({ timeout: 5000 });
		await page.keyboard.press('Enter');
		await expect(lockDialog).toBeHidden({ timeout: 5000 });
	});

	test('Notification Center dismisses single notifications via swipe and Clear All with slide-out animation', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		await page.locator('.macos-menubar button[aria-label="Notification Center"]').click();
		const panel = page.getByRole('dialog', { name: 'Notification Center' });
		await expect(panel).toBeVisible({ timeout: 5000 });
		await page.waitForTimeout(400);

		const firstCard = panel.locator('[data-notification-card]').first();
		await expect(firstCard).toBeVisible();
		// Wait until slide-in animation settles inside the 1440px viewport
		await expect
			.poll(async () => (await firstCard.boundingBox())?.x ?? 9999, { timeout: 5000 })
			.toBeLessThan(1200);
		const firstTitle = (await firstCard.getAttribute('data-notification-card')) ?? '';
		const box = await firstCard.boundingBox();
		expect(box).not.toBeNull();
		if (box) {
			const sy = box.y + box.height / 2;
			await page.mouse.move(box.x + 24, sy);
			await page.mouse.down();
			await page.mouse.move(box.x + 160, sy, { steps: 10 });
			await page.mouse.up();
		}
		await expect(panel.locator(`[data-notification-card="${firstTitle}"]`)).toHaveCount(0, {
			timeout: 3000,
		});

		await panel.getByRole('button', { name: 'Clear All' }).click();
		await expect(panel.getByText('No New Notifications')).toBeVisible({ timeout: 3000 });
	});

	test('Passcode Lock Screen locks immediately and auto-locks on reload', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		// Open System Settings -> Account/Profile -> set 4-digit passcode
		await page.getByRole('button', { name: 'Launch Settings' }).click();
		const settingsWindow = page.locator('.settings-app').first();
		await expect(settingsWindow).toBeVisible({ timeout: 10000 });
		await page.waitForTimeout(350);
		await settingsWindow.getByRole('button', { name: /Apple Account/i }).click();

		await settingsWindow.getByRole('button', { name: /Set Passcode/i }).click();
		const passcodeModal = settingsWindow.getByRole('dialog', { name: 'Set Passcode' });
		await expect(passcodeModal).toBeVisible({ timeout: 5000 });
		for (const digit of ['2', '5', '8', '0']) {
			await passcodeModal.getByRole('button', { name: digit, exact: true }).click();
		}
		await expect(passcodeModal.getByText('Re-enter your passcode')).toBeVisible({ timeout: 5000 });
		for (const digit of ['2', '5', '8', '0']) {
			await passcodeModal.getByRole('button', { name: digit, exact: true }).click();
		}
		await expect(passcodeModal).toBeHidden({ timeout: 5000 });
		await expect(settingsWindow.getByText(/4-Digit Passcode Active/)).toBeVisible({
			timeout: 5000,
		});

		// Trigger Lock Screen directly from Settings
		await settingsWindow.getByRole('button', { name: 'Lock Screen Now' }).click();
		const lockDialog = page.getByRole('dialog', { name: 'Lock Screen' });
		await expect(lockDialog).toBeVisible({ timeout: 5000 });

		// Wrong 4-digit PIN shows error and stays locked
		const pinInput = lockDialog.getByLabel('Enter Passcode');
		await pinInput.fill('1111');
		await expect(lockDialog.getByRole('alert')).toHaveText('Incorrect passcode');
		await expect(lockDialog).toBeVisible();

		// Correct 4-digit PIN auto-unlocks without needing Enter
		await pinInput.fill('2580');
		await expect(lockDialog).toBeHidden({ timeout: 5000 });

		// Reloading desktop while passcode is active auto-locks on boot
		await page.reload();
		await expect(lockDialog).toBeVisible({ timeout: 20000 });
		await lockDialog.getByLabel('Enter Passcode').fill('2580');
		await expect(lockDialog).toBeHidden({ timeout: 5000 });
	});
});
