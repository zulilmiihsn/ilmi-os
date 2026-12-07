import { test, expect, type Page } from '@playwright/test';

async function bootDesktop(page: Page) {
	await page.goto('/');
	await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
}

async function openMessages(page: Page) {
	await page.getByRole('button', { name: 'Launch Messages' }).click();
	const app = page.locator('.messages-app');
	await expect(app).toBeVisible({ timeout: 10000 });
	return app;
}

async function openPhone(page: Page) {
	await page.getByRole('button', { name: 'Launch Applications' }).click();
	await page.locator('[data-launchpad-app="phone"]').click();
	const app = page.locator('.phone-app');
	await expect(app).toBeVisible({ timeout: 10000 });
	return app;
}

test.describe('communications apps (Messages & Phone)', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test('Messages: filter, send, Escape back, compose new thread, and persist across reload', async ({
		page,
	}) => {
		await bootDesktop(page);
		const messages = await openMessages(page);

		await expect(messages.getByRole('heading', { name: 'Messages' })).toBeVisible();
		await expect(messages.getByRole('button', { name: 'Ilham, unread' })).toBeVisible();

		// Search filters conversation list and clears cleanly.
		const search = messages.getByLabel('Search conversations');
		await search.fill('Kurir');
		await expect(messages.getByRole('button', { name: 'Kurir Paket' })).toBeVisible();
		await expect(messages.getByRole('button', { name: 'Ilham, unread' })).toBeHidden();
		await messages.getByRole('button', { name: 'Clear search' }).click();
		await expect(messages.getByRole('button', { name: 'Ilham, unread' })).toBeVisible();

		// Open existing thread and send a new message.
		await messages.getByRole('button', { name: 'Ilham, unread' }).click();
		await expect(messages.getByText('Jadi. Jam 4 ya')).toBeVisible();

		const messageInput = messages.getByLabel('Message text');
		await messageInput.fill('On my way soon!');
		await messages.getByRole('button', { name: 'Send message' }).click();
		await expect(messages.getByText('On my way soon!')).toBeVisible();

		// Escape from inside the app returns to the conversation list and marks thread read.
		await messageInput.focus();
		await messageInput.press('Escape');
		await expect(messages.getByRole('heading', { name: 'Messages' })).toBeVisible();
		await expect(messages.getByRole('button', { name: 'Ilham', exact: true })).toBeVisible();

		// Compose a brand new conversation.
		await messages.getByRole('button', { name: 'New message' }).click();
		await expect(messages.getByText('New Message')).toBeVisible();
		await messages.getByLabel('Recipient').fill('Budi');
		await messages.getByLabel('Message text').fill('Hello from Playwright');
		await messages.getByRole('button', { name: 'Send message' }).click();
		await expect(messages.getByText('Hello from Playwright')).toBeVisible();
		await expect(messages.getByRole('button', { name: 'Call Budi' })).toBeVisible();

		// Reload and confirm both sent messages persisted in storage.
		await page.reload();
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		const reloaded = await openMessages(page);

		await expect(reloaded.getByRole('button', { name: 'Budi', exact: true })).toBeVisible();
		await reloaded.getByRole('button', { name: 'Ilham', exact: true }).click();
		await expect(reloaded.getByText('On my way soon!')).toBeVisible();

		// Wide desktop Messages uses a 2-pane split view, so the mobile Back button is hidden
		// and threads switch directly from the persistent left sidebar.
		await expect(reloaded.getByRole('button', { name: 'Back to messages' })).toBeHidden();
		await reloaded.getByRole('button', { name: 'Budi', exact: true }).click();
		await expect(reloaded.getByText('Hello from Playwright')).toBeVisible();
	});

	test('Phone: dial, call lifecycle, recents log, favorites, tabs, and persist across reload', async ({
		page,
	}) => {
		await bootDesktop(page);
		const phone = await openPhone(page);

		// Dial 5551234 on Keypad.
		const dialSequence = ['5 JKL', '5 JKL', '5 JKL', '1', '2 ABC', '3 DEF', '4 GHI'];
		for (const label of dialSequence) {
			await phone.getByRole('button', { name: label, exact: true }).click();
		}
		await expect(phone.locator('[aria-live="polite"]').first()).toHaveText('5551234');

		// Start call, verify Active Call overlay, then end call.
		await phone.getByRole('button', { name: 'Call 5551234' }).click();
		const callDialog = phone.getByRole('dialog', { name: 'Calling 5551234' });
		await expect(callDialog).toBeVisible();
		await expect(callDialog.getByText('iLmi Mobile')).toBeVisible();
		await callDialog.getByRole('button', { name: 'End call' }).click();
		await expect(callDialog).toBeHidden();

		// Recents tab logs the dialed number.
		const recentsTab = phone.getByRole('tab', { name: 'Recents' });
		await recentsTab.click();
		await expect(recentsTab).toHaveAttribute('aria-selected', 'true');
		await expect(phone.getByRole('heading', { name: 'Recents' })).toBeVisible();
		await expect(phone.getByRole('button', { name: 'Call back 5551234' })).toBeVisible();

		// Add a favorite from Keypad, then verify and remove it in Favorites.
		await phone.getByRole('tab', { name: 'Keypad' }).click();
		for (const label of ['8 TUV', '0 plus', '8 TUV']) {
			await phone.getByRole('button', { name: label, exact: true }).click();
		}
		await phone.getByRole('button', { name: 'Add number to favorites' }).click();

		const favoritesTab = phone.getByRole('tab', { name: 'Favorites' });
		await favoritesTab.click();
		await expect(favoritesTab).toHaveAttribute('aria-selected', 'true');
		await expect(phone.getByRole('button', { name: 'Call 808' })).toBeVisible();
		await phone.getByRole('button', { name: 'Remove 808 from favorites' }).click();
		await expect(phone.getByText('No Favorites')).toBeVisible();

		// Contacts derives from call history and Voicemail renders its empty state.
		await phone.getByRole('tab', { name: 'Contacts' }).click();
		await expect(phone.getByRole('heading', { name: 'Contacts' })).toBeVisible();
		await expect(phone.getByRole('button', { name: 'Call 5551234' })).toBeVisible();
		await phone.getByLabel('Search contacts').fill('999');
		await expect(phone.getByText('No Contacts')).toBeVisible();
		await phone.getByLabel('Search contacts').fill('');

		await phone.getByRole('tab', { name: 'Voicemail' }).click();
		await expect(phone.getByRole('heading', { name: 'Voicemail' })).toBeVisible();
		await expect(phone.getByText('No Voicemails')).toBeVisible();

		// Reload and confirm call log persisted.
		await page.reload();
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		const reloaded = await openPhone(page);
		await reloaded.getByRole('tab', { name: 'Recents' }).click();
		await expect(reloaded.getByRole('button', { name: 'Call back 5551234' })).toBeVisible();
	});

	test('Mail: clean selected row with no swipe bleed, single-line sidebar labels, and draggable 3-pane splitters', async ({
		page,
	}) => {
		await bootDesktop(page);
		await page.getByRole('button', { name: 'Launch Mail' }).click();
		const mail = page.locator('.mail-app');
		await expect(mail).toBeVisible({ timeout: 10000 });

		// Single-line sidebar label ("All Inboxes" must not wrap onto two lines).
		const allInboxesLabel = mail
			.locator('[data-mail-pane="mailboxes"]')
			.getByRole('button', { name: 'All Inboxes' })
			.locator('span')
			.first();
		const labelBox = await allInboxesLabel.boundingBox();
		expect(labelBox).not.toBeNull();
		if (!labelBox) throw new Error('All Inboxes label missing bounding box');
		expect(labelBox.height).toBeLessThan(26);

		// Selecting an email keeps resting swipe actions unmounted (no bleed-through).
		const firstRow = mail.locator('[data-mail-pane="list"] [role="button"]').first();
		await firstRow.click();
		await expect(mail.locator('[data-mail-pane="list"]').getByRole('button', { name: 'Archive' })).toHaveCount(0);
		await expect(mail.locator('[data-mail-pane="list"]').getByRole('button', { name: 'Trash' })).toHaveCount(0);

		// Drag first splitter (mailboxes <-> list) right by +60px.
		const mailboxesPane = mail.locator('[data-mail-pane="mailboxes"]');
		const listPane = mail.locator('[data-mail-pane="list"]');
		const initialSidebarBox = await mailboxesPane.boundingBox();
		const initialListBox = await listPane.boundingBox();
		if (!initialSidebarBox || !initialListBox) throw new Error('Mail panes missing bounding boxes');

		const splitter1 = mail.getByRole('separator', { name: 'Resize mailboxes sidebar' });
		const s1Box = await splitter1.boundingBox();
		if (!s1Box) throw new Error('Mailboxes splitter missing bounding box');
		await page.mouse.move(s1Box.x + s1Box.width / 2, s1Box.y + 80);
		await page.mouse.down();
		await page.mouse.move(s1Box.x + s1Box.width / 2 + 60, s1Box.y + 80, { steps: 6 });
		await page.mouse.up();

		const resizedSidebarBox = await mailboxesPane.boundingBox();
		if (!resizedSidebarBox) throw new Error('Resized sidebar missing bounding box');
		expect(resizedSidebarBox.width).toBeGreaterThan(initialSidebarBox.width + 30);

		// Drag second splitter (list <-> detail) left by -50px to expand reading pane.
		const splitter2 = mail.getByRole('separator', { name: 'Resize message list' });
		const s2Box = await splitter2.boundingBox();
		if (!s2Box) throw new Error('Message list splitter missing bounding box');
		await page.mouse.move(s2Box.x + s2Box.width / 2, s2Box.y + 80);
		await page.mouse.down();
		await page.mouse.move(s2Box.x + s2Box.width / 2 - 50, s2Box.y + 80, { steps: 6 });
		await page.mouse.up();

		const resizedListBox = await listPane.boundingBox();
		if (!resizedListBox) throw new Error('Resized list missing bounding box');
		expect(resizedListBox.width).toBeLessThan(initialListBox.width - 30);

		// Double-clicking splitter resets width back to default.
		await splitter1.dblclick();
		const resetSidebarBox = await mailboxesPane.boundingBox();
		if (!resetSidebarBox) throw new Error('Reset sidebar missing bounding box');
		expect(Math.abs(resetSidebarBox.width - initialSidebarBox.width)).toBeLessThan(3);
	});

	test('iLmi Cloud handle: customize in Settings, reflected in Messages & Mail, honest unconfigured guard', async ({
		page,
	}) => {
		await bootDesktop(page);

		// Customize @ilmi.os handle in Settings -> Apple Account.
		await page.getByRole('button', { name: 'Launch Settings' }).click();
		const settings = page.locator('.settings-app');
		await expect(settings).toBeVisible({ timeout: 10000 });
		await settings
			.getByRole('complementary', { name: 'Settings categories' })
			.getByRole('button', { name: /Apple Account/i })
			.click();

		const handleInput = settings.getByLabel('iLmi Cloud handle');
		await expect(handleInput).toBeVisible();
		await handleInput.fill('zul-dev');
		await handleInput.press('Enter');
		await expect(settings.getByText('Address set to zul-dev@ilmi.os.')).toBeVisible();

		// Messages displays the custom handle, supports inline handle edit + iLmi Lounge, and reports honest unconfigured error.
		const messages = await openMessages(page);
		await expect(messages.getByText('zul-dev@ilmi.os')).toBeVisible();
		await messages.getByRole('button', { name: /Change handle zul-dev@ilmi\.os/i }).click();
		const inlineHandle = messages.getByLabel('Edit @ilmi.os handle');
		await inlineHandle.fill('zul-live');
		await inlineHandle.press('Enter');
		await expect(messages.getByText('zul-live@ilmi.os')).toBeVisible();

		await messages.getByRole('button', { name: 'iLmi Lounge' }).click();
		await expect(messages.getByText('Welcome to iLmi Lounge')).toBeVisible();
		await messages.getByRole('button', { name: 'Toggle iLmi directory' }).click();
		await expect(messages.getByText(/No other @ilmi\.os visitors yet/i)).toBeVisible();

		await messages.getByRole('button', { name: 'New message' }).click();
		await messages.getByLabel('Recipient').fill('friend@ilmi.os');
		await messages.getByLabel('Message text').fill('Ping live user');
		await messages.getByRole('button', { name: 'Send message' }).click();
		await expect(messages.getByRole('alert')).toContainText('NEXT_PUBLIC_SUPABASE_URL');

		// Mail Compose reflects updated inline handle and preserves draft when live relay is unconfigured.
		await page.getByRole('button', { name: 'Launch Mail' }).click();
		const mail = page.locator('.mail-app');
		await expect(mail).toBeVisible({ timeout: 10000 });
		await mail.getByRole('button', { name: 'Compose Email' }).first().click();
		const dialog = mail.getByRole('dialog', { name: 'New Message' });
		await expect(dialog).toBeVisible();
		await expect(dialog.getByText('zul-live@ilmi.os')).toBeVisible();
		await dialog.getByLabel('To').fill('friend@ilmi.os');
		await dialog.getByLabel('Subject').fill('Live test');
		await dialog.getByLabel('Message body').fill('Draft stays intact');
		await dialog.getByRole('button', { name: 'Send', exact: true }).click();
		await expect(dialog.getByRole('alert')).toContainText('NEXT_PUBLIC_SUPABASE_URL');
		await expect(dialog.getByLabel('Message body')).toHaveValue('Draft stays intact');

		// Notes renders the Shared section and surfaces honest error when publishing without Supabase keys.
		await page.getByRole('button', { name: 'Launch Notes' }).click();
		const notes = page.locator('.notes-app');
		await expect(notes).toBeVisible({ timeout: 10000 });
		await expect(notes.getByRole('heading', { name: 'Shared' })).toBeVisible();
		await notes.getByRole('button', { name: 'New Shared Note' }).click();
		await expect(notes.getByRole('alert')).toContainText('NEXT_PUBLIC_SUPABASE_URL');
	});
});
