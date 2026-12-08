import { test, expect } from '@playwright/test';

test.describe('new macOS stock apps (Weather, Reminders, TextEdit, Activity Monitor)', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test('Weather launches from Launchpad, renders offline-safe forecast, and switches cities', async ({
		page,
	}) => {
		// Force offline fallback so weather assertions stay fast and deterministic.
		await page.route('**/api.open-meteo.com/**', route => route.abort());
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		await page.getByRole('button', { name: 'Launch Applications' }).click();
		await page.locator('[data-launchpad-app="weather"]').click();

		const weather = page.locator('.weather-app');
		await expect(weather).toBeVisible({ timeout: 10000 });
		await expect(weather.getByRole('region', { name: 'Hourly forecast' })).toBeVisible();
		await expect(weather.getByRole('region', { name: '7-day forecast' })).toBeVisible();

		// Switch selected city to Tokyo in the sidebar.
		await weather.getByRole('button', { name: /Tokyo/i }).first().click();
		await expect(weather.locator('h1')).toHaveText('Tokyo');
	});

	test('Reminders creates and persists a reminder across page reload', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		await page.getByRole('button', { name: 'Launch Applications' }).click();
		await page.locator('[data-launchpad-app="reminders"]').click();

		const reminders = page.locator('.reminders-app');
		await expect(reminders).toBeVisible({ timeout: 10000 });

		await reminders
			.getByRole('button', { name: /New Reminder/i })
			.first()
			.click();
		const form = reminders.getByRole('form', { name: 'New reminder' });
		await form.getByLabel('Reminder title').fill('Ship iLmi macOS update');
		await form.getByRole('button', { name: 'Add' }).click();
		await expect(reminders.getByText('Ship iLmi macOS update')).toBeVisible();

		// Checking off shows strikethrough + undo grace window before fading into Completed.
		const checkbox = reminders.getByRole('checkbox', {
			name: 'Mark "Ship iLmi macOS update" as completed',
		});
		await checkbox.click();
		await expect(reminders.getByText(/Click circle to undo/i)).toBeVisible();
		// Click again to undo completion immediately.
		await reminders
			.getByRole('checkbox', { name: 'Undo completing "Ship iLmi macOS update"' })
			.click();
		await expect(reminders.getByText(/Click circle to undo/i)).toHaveCount(0);

		// Reload and confirm persistence in localStorage.
		await page.reload();
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		const reopened = page.locator('.reminders-app');
		if (!(await reopened.isVisible())) {
			await page.getByRole('button', { name: 'Launch Applications' }).click();
			await page.locator('[data-launchpad-app="reminders"]').click();
		}
		await expect(reopened).toBeVisible({ timeout: 10000 });
		await expect(reopened.getByText('Ship iLmi macOS update')).toBeVisible();
	});

	test('Finder opens welcome.txt in TextEdit, edits, saves, and persists to ilmi_file_system', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		await page.getByRole('button', { name: 'Launch Finder' }).click();
		const finder = page.locator('.finder');
		await expect(finder).toBeVisible({ timeout: 10000 });

		await finder.getByRole('button', { name: 'Documents' }).first().click();
		const welcomeFile = finder.getByRole('button', { name: /welcome\.txt/i }).first();
		await expect(welcomeFile).toBeVisible({ timeout: 5000 });
		await welcomeFile.dblclick();

		const textEdit = page.locator('.textedit-app');
		await expect(textEdit).toBeVisible({ timeout: 10000 });
		const editor = textEdit.getByLabel('Document editor for welcome.txt');
		await expect(editor).toBeVisible();

		const updatedContent = 'Hello from TextEdit E2E test!';
		await editor.fill(updatedContent);
		await textEdit.getByRole('button', { name: /^Save/ }).click();

		// Verify saved value directly in ilmi_file_system and after reload.
		await page.reload();
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		await expect(page.locator('.textedit-app')).toBeVisible({ timeout: 10000 });
		await expect(
			page.locator('.textedit-app').getByLabel('Document editor for welcome.txt')
		).toHaveValue(updatedContent);
	});

	test('Activity Monitor lists running apps, inspects Storage, and Force Quits Calculator', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });

		// Launch Calculator and Activity Monitor.
		await page.getByRole('button', { name: 'Launch Applications' }).click();
		await page.locator('[data-launchpad-app="calculator"]').click();
		await expect(page.locator('.calculator-app')).toBeVisible({ timeout: 10000 });

		await page.getByRole('button', { name: 'Launch Applications' }).click();
		await page.locator('[data-launchpad-app="activity-monitor"]').click();
		const monitor = page.locator('.activity-monitor-app');
		await expect(monitor).toBeVisible({ timeout: 10000 });

		// Switch to Storage tab and verify real localStorage inspection renders.
		await monitor.getByRole('tab', { name: 'Storage' }).click();
		await expect(monitor.getByText(/localStorage/i).first()).toBeVisible();

		// Back to CPU tab: select Calculator process and Force Quit it.
		await monitor.getByRole('tab', { name: 'CPU' }).click();
		const calcRow = monitor.locator('tbody tr', { hasText: 'Calculator' }).first();
		await expect(calcRow).toBeVisible();
		await calcRow.click();

		await monitor.getByRole('button', { name: 'Force Quit Calculator' }).click();
		const dialog = monitor.getByRole('alertdialog');
		await expect(dialog).toBeVisible();
		await dialog.getByRole('button', { name: 'Force Quit' }).click();

		await expect(page.locator('.calculator-app')).toHaveCount(0);
	});
});
