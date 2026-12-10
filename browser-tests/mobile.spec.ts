import { test, expect } from '@playwright/test';

// Mobile shell: render, drag-cancel recovery, and closed-panel tab order.
test.describe('mobile shell', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

	test('boots to the home screen', async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', err => errors.push(err.message));
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });
		const zoomGuards = await page.evaluate(() => ({
			viewport: document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '',
			bodyTouchAction: getComputedStyle(document.body).touchAction,
		}));
		expect(zoomGuards.viewport).toContain('maximum-scale=1');
		expect(zoomGuards.viewport).toContain('user-scalable=no');
		expect(zoomGuards.bodyTouchAction).toBe('manipulation');
		expect(errors).toEqual([]);
	});

	test('cancelling a drag restores launch behaviour', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		// Start dragging the first app icon after deliberate iOS long-press (~550ms), then cancel.
		// Pick an icon below the top NotificationBanner zone so a boot banner cannot intercept the hold.
		const icon = page.locator('[data-app-id="notes"]').first();
		const box = await icon.boundingBox();
		expect(box).not.toBeNull();
		if (!box) return;
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.waitForTimeout(620);
		await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 });
		await page.keyboard.press('Escape');
		await page.mouse.up();

		// Body scroll lock must be released and taps must launch apps again.
		expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
		await icon.tap();
		await expect(page.locator('.ios-app')).toBeVisible({ timeout: 5000 });
	});

	test('dragging enters jiggle edit mode with a Done action', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		// Pick an icon below the top NotificationBanner zone so a boot banner cannot intercept the hold.
		const icon = page.locator('[data-app-id="notes"]').first();
		const box = await icon.boundingBox();
		expect(box).not.toBeNull();
		if (!box) return;
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.waitForTimeout(620);
		await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 });
		await page.mouse.up();

		// Edit mode persists after drop: icons jiggle and Done is offered.
		await expect(page.locator('.ios-jiggle, .ios-jiggle-reverse').first()).toBeVisible({
			timeout: 5000,
		});
		const doneButton = page.getByRole('button', { name: 'Done editing home screen' });
		await expect(doneButton).toBeVisible();
		// Done fades/scales in and the grid eases down to make room for it.
		const doneAnimation = await doneButton.evaluate(el => getComputedStyle(el).animationName);
		expect(doneAnimation).toMatch(/fadeIn|zoomIn/);
		const gridPadding = () =>
			page.evaluate(() => {
				const slider = document.querySelector('.ios-homescreen div[class*="200vw"]');
				const container = slider?.parentElement;
				if (!container) return 'missing';
				const style = getComputedStyle(container);
				return `${style.paddingTop}|${style.transitionProperty}`;
			});
		// The grid eases down (not jumps) to make room; poll past the transition.
		// pt-24 in rem units (the root font size here is 17px, not 16px).
		const expectedPad = await page.evaluate(
			() => 6 * Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
		);
		await expect
			.poll(
				async () =>
					page.evaluate(() => {
						const slider = document.querySelector('.ios-homescreen div[class*="200vw"]');
						const container = slider?.parentElement;
						return container ? getComputedStyle(container).paddingTop : 'missing';
					}),
				{ timeout: 3000 }
			)
			.toBe(`${expectedPad}px`);
		expect(await gridPadding()).toContain('padding-top');

		// Escape leaves edit mode.
		await page.keyboard.press('Escape');
		await expect(page.locator('.ios-jiggle, .ios-jiggle-reverse')).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Done editing home screen' })).toBeHidden();
	});

	test('closed notification center keeps no keyboard focus', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		const sheet = page.locator('.ios-cover-sheet');
		// Tab through the interface; focus must never land inside the closed sheet.
		await page.keyboard.press('Tab');
		for (let i = 0; i < 40; i++) {
			const inside = await sheet.evaluate(
				(el, active) => el.contains(active),
				await page.evaluateHandle(() => document.activeElement)
			);
			expect(inside).toBe(false);
			await page.keyboard.press('Tab');
		}
	});

	test('page dots reflect the home pages', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });
		const dots = page.locator('.ios-homescreen [aria-label^="Page "]');
		await expect(dots).toHaveCount(2);
		await expect(dots.first()).toHaveAttribute('aria-label', 'Page 1 (current)');
	});

	test('closing zooms the app back into its icon', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		await page.locator('[data-app-id]').first().tap();
		const app = page.locator('.ios-app');
		await expect(app).toBeVisible({ timeout: 5000 });
		await page.waitForTimeout(600);
		// HomeScreen wrapper must never create a backdrop root (opacity < 1 / scale) while apps open/close,
		// otherwise Dock & Battery widget backdrop-filter visibly snaps after returning home.
		const dockAncestorStyles = await page.locator('.ios-dock').evaluate(el => {
			const parent = el.parentElement;
			const s = parent ? getComputedStyle(parent) : null;
			return s ? { opacity: Number(s.opacity), transform: s.transform } : null;
		});
		expect(dockAncestorStyles).toEqual({ opacity: 1, transform: 'none' });
		const fullWidth = await app.evaluate(el => el.getBoundingClientRect().width);

		// Sample frames across the close: like iOS, the app must shrink
		// toward its home icon instead of fading generically.
		await page.evaluate(() => {
			const samples: number[] = [];
			(window as unknown as { __closeWidths: number[] }).__closeWidths = samples;
			const tick = () => {
				const el = document.querySelector('.ios-app');
				if (el) samples.push(el.getBoundingClientRect().width);
				requestAnimationFrame(tick);
			};
			requestAnimationFrame(tick);
		});
		await page.getByRole('button', { name: 'Close app and return to home screen' }).click();
		await expect(app).toBeHidden({ timeout: 5000 });
		const widths = await page.evaluate(
			() => (window as unknown as { __closeWidths: number[] }).__closeWidths
		);
		expect(widths.length).toBeGreaterThan(3);
		expect(Math.min(...widths)).toBeLessThan(fullWidth * 0.5);
	});

	test('passcode lock screen auto-locks on reload with touch keypad', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		// Open Settings -> Apple Account -> set 4-digit passcode
		await page.locator('[data-app-id="settings"]').tap();
		const settingsApp = page.locator('.settings-app').first();
		await expect(settingsApp).toBeVisible({ timeout: 10000 });
		await settingsApp.getByRole('button', { name: /Apple Account/i }).click();

		await settingsApp.getByRole('button', { name: /Set Passcode/i }).click();
		const passcodeModal = settingsApp.getByRole('dialog', { name: 'Set Passcode' });
		await expect(passcodeModal).toBeVisible({ timeout: 5000 });
		for (const digit of ['2', '5', '8', '0']) {
			await passcodeModal.getByRole('button', { name: digit, exact: true }).click();
		}
		await expect(passcodeModal.getByText('Re-enter your passcode')).toBeVisible({ timeout: 5000 });
		for (const digit of ['2', '5', '8', '0']) {
			await passcodeModal.getByRole('button', { name: digit, exact: true }).click();
		}
		await expect(passcodeModal).toBeHidden({ timeout: 5000 });
		await expect(settingsApp.getByText(/4-Digit Passcode Active/)).toBeVisible({ timeout: 5000 });

		// Reload -> authentic 2-stage iOS Lock Screen appears first (sharp wallpaper + Swipe up to unlock)
		await page.reload();
		const lockDialog = page.getByRole('dialog', { name: 'Lock Screen' });
		await expect(lockDialog).toBeVisible({ timeout: 20000 });
		const swipePrompt = lockDialog.getByRole('button', { name: 'Swipe up to unlock' });
		await expect(swipePrompt).toBeVisible();

		// Tap / swipe up -> enters blurred iOS Passcode screen, Cancel returns to Lock Screen
		await swipePrompt.click();
		await expect(lockDialog.getByText('Enter Passcode')).toBeVisible();
		await lockDialog.getByRole('button', { name: 'Cancel' }).click();
		await expect(swipePrompt).toBeVisible();

		// Enter passcode screen again -> wrong 4-digit PIN triggers alert and stays locked
		await swipePrompt.click();
		for (const digit of ['1', '1', '1', '1']) {
			await lockDialog.getByRole('button', { name: digit, exact: true }).click();
		}
		await expect(lockDialog.getByRole('alert')).toHaveText('Incorrect passcode');
		await expect(lockDialog).toBeVisible();

		// Correct 4-digit PIN unlocks Home Screen
		for (const digit of ['2', '5', '8', '0']) {
			await lockDialog.getByRole('button', { name: digit, exact: true }).click();
		}
		await expect(lockDialog).toBeHidden({ timeout: 5000 });
	});

	test('control center blurs backdrop, locks screen, and notification center clears cleanly', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		// Open Control Center -> verify real non-transformed frosted backdrop blur
		await page.getByRole('button', { name: 'Open Control Center' }).click();
		const ccDialog = page.getByRole('dialog', { name: 'Control Center' });
		await expect(ccDialog).toBeVisible({ timeout: 5000 });
		await expect
			.poll(async () => {
				return page.evaluate(() => {
					const el = document.querySelector<HTMLElement>('[data-cc-backdrop="true"]');
					if (!el) return null;
					const style = getComputedStyle(el);
					const bf =
						style.backdropFilter ||
						(style as unknown as { webkitBackdropFilter?: string }).webkitBackdropFilter ||
						'';
					return {
						visibility: style.visibility,
						opacity: Number(style.opacity),
						hasBlur: bf.includes('blur'),
						contentVisibility: style.contentVisibility,
					};
				});
			})
			.toEqual({
				visibility: 'visible',
				opacity: 1,
				hasBlur: true,
				contentVisibility: 'visible',
			});

		// Install App (PWA) button lives inside Mobile Control Center quick grid and opens <pwa-install> dialog.
		const mobileInstallBtn = ccDialog.getByRole('button', { name: /Install App/i });
		await expect(mobileInstallBtn).toBeVisible();
		await mobileInstallBtn.click();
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
		await expect(ccDialog).toBeHidden({ timeout: 5000 });

		// Notification Center dismisses single item via swipe and Clear All shows empty state
		await page.getByRole('button', { name: 'Open Notification Center' }).click();
		const ncDialog = page.getByRole('dialog', { name: 'Notification Center' });
		await expect(ncDialog).toBeVisible({ timeout: 5000 });
		await expect
			.poll(async () => ncDialog.evaluate(el => Math.abs(el.getBoundingClientRect().top)), {
				timeout: 3000,
			})
			.toBeLessThan(1);
		const notifCards = ncDialog.locator('[data-notification-id]');
		await expect(notifCards.first()).toBeVisible({ timeout: 5000 });
		const beforeCount = await notifCards.count();
		expect(beforeCount).toBeGreaterThan(1);
		const cardBox = await notifCards.first().boundingBox();
		expect(cardBox).not.toBeNull();
		if (cardBox) {
			const cy = cardBox.y + cardBox.height / 2;
			await page.mouse.move(cardBox.x + cardBox.width - 20, cy);
			await page.mouse.down();
			await page.mouse.move(cardBox.x + 20, cy, { steps: 6 });
			await page.mouse.up();
		}
		await expect(notifCards).toHaveCount(beforeCount - 1, { timeout: 3000 });

		const clearBtn = ncDialog.getByRole('button', { name: 'Clear All' });
		await expect(clearBtn).toBeVisible();
		const clearStyle = await clearBtn.evaluate(el => {
			const s = getComputedStyle(el);
			return {
				bg: s.backgroundColor,
				bf:
					s.backdropFilter ||
					(s as unknown as { webkitBackdropFilter?: string }).webkitBackdropFilter ||
					'',
			};
		});
		// Crystal wallpaper Liquid Glass pill: translucent tint + live backdrop blur (never blown-out solid white).
		expect(clearStyle.bg).toMatch(/rgba\(\s*\d+,\s*\d+,\s*\d+,\s*0\.\d+\s*\)/);
		expect(clearStyle.bf).toContain('blur');
		await clearBtn.click();
		await expect(ncDialog.getByText('No Older Notifications')).toBeVisible({ timeout: 3000 });
	});

	test('iOS Weather uses full-bleed sky + bottom city list drawer, and Music shows persistent MiniPlayer', async ({
		page,
	}) => {
		await page.route('**/api.open-meteo.com/**', route => route.abort());
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		// Open Weather -> full-bleed forecast + bottom Manage cities list drawer
		await page.locator('[data-app-id="weather"]').tap();
		const weather = page.locator('.weather-app');
		await expect(weather).toBeVisible({ timeout: 10000 });
		await expect(weather.getByLabel('Search for a city')).toBeHidden();
		await weather.getByRole('button', { name: 'Manage cities' }).click();
		await expect(weather.getByLabel('Search for a city').last()).toBeVisible({ timeout: 5000 });
		await weather.getByRole('button', { name: /^Tokyo/ }).click();
		await expect(weather.locator('h1')).toHaveText('Tokyo');

		// Return Home and open Music -> verify persistent Not Playing MiniPlayer + full-width tabs
		await page.getByRole('button', { name: 'Close app and return to home screen' }).click();
		await expect(weather).toBeHidden({ timeout: 5000 });

		await page.route('https://audio-ssl.itunes.apple.com/**', route => route.abort());

		await page.locator('[data-app-id="music"]').tap();
		const music = page.locator('.music-app');
		await expect(music).toBeVisible({ timeout: 10000 });
		await expect(music.getByText('Not Playing')).toBeVisible();
		await expect(music.getByRole('tab', { name: 'Favorites' })).toBeVisible();

		// Opening dark NowPlayingModal in Light Mode auto-darkens the iOS status bar and restores on close.
		const getStatusBarBg = () =>
			page.evaluate(() => {
				const el = document.querySelector('.ios-app .ios-statusbar');
				return el ? getComputedStyle(el).backgroundColor : 'missing';
			});
		expect(await getStatusBarBg()).toBe('rgb(255, 255, 255)');
		await music.getByRole('button', { name: 'Play first track' }).click();
		await music.getByRole('button', { name: /^Open now playing:/i }).click();
		await expect(music.getByRole('dialog', { name: 'Now Playing' })).toBeVisible({ timeout: 5000 });
		await expect.poll(getStatusBarBg).toBe('rgb(0, 0, 0)');
		await music.getByRole('button', { name: 'Close player' }).click();
		await expect(music.getByRole('dialog', { name: 'Now Playing' })).toBeHidden({ timeout: 5000 });
		await expect.poll(getStatusBarBg).toBe('rgb(255, 255, 255)');
	});

	test('iOS left-edge swipe-back returns from Settings sub-pane and App Switcher switches and quits recent apps', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });

		// 1. Open Settings -> enter General sub-pane -> left-edge swipe-back returns to Settings root.
		await page.locator('[data-app-id="settings"]').tap();
		const settings = page.locator('.settings-app');
		await expect(settings).toBeVisible({ timeout: 10000 });
		await settings.getByRole('button', { name: /^General/ }).click();
		const backBtn = settings.getByRole('button', { name: 'Settings', exact: true });
		await expect(backBtn).toBeVisible({ timeout: 5000 });

		// Dispatch a left-edge rightward touch swipe inside the detail pane.
		await page.evaluate(() => {
			const target =
				document.querySelector('.settings-app h1') ?? document.querySelector('.settings-app');
			if (!target) throw new Error('Missing settings sub-pane target');
			const mkTouch = (x: number, y: number) =>
				new Touch({ identifier: 1, target, clientX: x, clientY: y, pageX: x, pageY: y });
			const start = mkTouch(10, 320);
			const mid = mkTouch(72, 322);
			const end = mkTouch(138, 324);
			target.dispatchEvent(
				new TouchEvent('touchstart', {
					bubbles: true,
					cancelable: true,
					touches: [start],
					changedTouches: [start],
				})
			);
			target.dispatchEvent(
				new TouchEvent('touchmove', {
					bubbles: true,
					cancelable: true,
					touches: [mid],
					changedTouches: [mid],
				})
			);
			target.dispatchEvent(
				new TouchEvent('touchend', {
					bubbles: true,
					cancelable: true,
					touches: [],
					changedTouches: [end],
				})
			);
		});
		await expect(backBtn).toBeHidden({ timeout: 5000 });
		await expect(settings.getByRole('button', { name: /^General/ })).toBeVisible();

		// 2. Deliberate swipe-up & pause on home indicator opens iOS App Switcher.
		const swipeUpAndPause = async () => {
			const bar = page.locator('.ios-bottom-bar');
			await expect(bar).toBeVisible({ timeout: 5000 });
			const box = await bar.boundingBox();
			expect(box).not.toBeNull();
			if (!box) return;
			const cx = box.x + box.width / 2;
			const cy = box.y + box.height / 2;
			await page.mouse.move(cx, cy);
			await page.mouse.down();
			await page.mouse.move(cx, cy - 82, { steps: 6 });
			await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 320)));
			await page.mouse.up();
		};

		await swipeUpAndPause();
		const switcher = page.getByRole('dialog', { name: 'App Switcher' });
		await expect(switcher).toBeVisible({ timeout: 5000 });
		await expect(switcher.getByRole('button', { name: 'Switch to Settings' })).toBeVisible();

		// Return Home, open Calculator, then open App Switcher to see 2 recent apps & switch back to Settings.
		await switcher.getByRole('button', { name: 'Return to Home Screen' }).click();
		await expect(switcher).toBeHidden({ timeout: 5000 });

		await page.locator('[data-app-id="calculator"]').tap();
		await expect(page.locator('.calculator-app')).toBeVisible({ timeout: 10000 });

		await swipeUpAndPause();
		await expect(switcher).toBeVisible({ timeout: 5000 });
		await expect(switcher.getByText('2 Recent Apps')).toBeVisible();
		await expect(switcher.getByRole('button', { name: 'Close All' })).toBeVisible();

		// Switch back to Settings from the deck.
		await switcher.getByRole('button', { name: 'Switch to Settings' }).click();
		await expect(switcher).toBeHidden({ timeout: 5000 });
		await expect(settings).toBeVisible({ timeout: 10000 });

		// Re-open switcher and quit both apps to verify empty state.
		await swipeUpAndPause();
		await expect(switcher).toBeVisible({ timeout: 5000 });
		await switcher.getByRole('button', { name: 'Close Calculator' }).click();
		await expect(switcher.getByRole('button', { name: 'Switch to Calculator' })).toBeHidden({
			timeout: 5000,
		});
		await switcher.getByRole('button', { name: 'Close Settings' }).click();
		await expect(switcher.getByText('No Open Apps')).toBeVisible({ timeout: 5000 });
	});
});
