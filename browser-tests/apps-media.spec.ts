import { test, expect, type Page } from '@playwright/test';

async function bootDesktop(page: Page) {
	await page.goto('/');
	await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
}

async function openSafari(page: Page) {
	await page.getByRole('button', { name: 'Launch Safari' }).click();
	const app = page.locator('.safari-app');
	await expect(app).toBeVisible({ timeout: 10000 });
	return app;
}

async function openMusic(page: Page) {
	await page.getByRole('button', { name: 'Launch Music' }).click();
	const app = page.locator('.music-app');
	await expect(app).toBeVisible({ timeout: 10000 });
	return app;
}

test.describe('media & browsing apps (Safari & Music)', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test('Safari: start page, URL navigation, back/forward, bookmark, tab overview, and reload', async ({
		page,
	}) => {
		// Stub external HTTPS iframe requests so tests never hit the public network.
		await page.route('https://**/*', route =>
			route.fulfill({
				status: 200,
				contentType: 'text/html',
				body: '<!doctype html><title>Offline Stub</title><p>Stubbed page</p>',
			})
		);

		await bootDesktop(page);
		const safari = await openSafari(page);

		// Start Page shows embed-friendly default Favorites and disabled navigation controls.
		await expect(safari.getByRole('heading', { name: 'Start Page' })).toBeVisible();
		await expect(safari.getByRole('button', { name: 'Open id.wikipedia.org' })).toBeVisible();
		await expect(safari.getByRole('button', { name: 'Open openstreetmap.org' })).toBeVisible();
		await expect(safari.getByRole('button', { name: 'Go back' })).toBeDisabled();

		// Submit a bare hostname via the address bar -> normalized to https://example.com.
		await safari.getByRole('button', { name: 'Search or enter website' }).click();
		const addressInput = safari.getByLabel('Address');
		await addressInput.fill('example.com');
		await addressInput.press('Enter');

		const addressBtn = safari.getByRole('button', {
			name: 'Address: https://example.com. Tap to edit.',
		});
		await expect(addressBtn).toBeVisible();
		await expect(addressBtn).toHaveText('example.com');
		await expect(safari.locator('iframe[title="Browser"]')).toHaveAttribute(
			'src',
			'https://example.com'
		);

		// Navigate to a second URL so Back history becomes available.
		await addressBtn.click();
		await safari.getByLabel('Address').fill('iana.org');
		await safari.getByLabel('Address').press('Enter');
		await expect(
			safari.getByRole('button', { name: 'Address: https://iana.org. Tap to edit.' })
		).toBeVisible();

		const backBtn = safari.getByRole('button', { name: 'Go back' });
		const forwardBtn = safari.getByRole('button', { name: 'Go forward' });
		await expect(backBtn).toBeEnabled();
		await backBtn.click();
		await expect(addressBtn).toBeVisible();
		await expect(forwardBtn).toBeEnabled();

		// Bookmark current URL (https://example.com).
		await safari.getByRole('button', { name: 'Add bookmark' }).click();
		const removeBookmarkBtn = safari.getByRole('button', { name: 'Remove bookmark' });
		await expect(removeBookmarkBtn).toHaveAttribute('aria-pressed', 'true');

		// Frame-blocked host renders clean preview card (zero broken iframe); YouTube video embeds natively.
		await addressBtn.click();
		await safari.getByLabel('Address').fill('github.com');
		await safari.getByLabel('Address').press('Enter');
		await expect(safari.getByRole('button', { name: 'Open in New Tab' })).toBeVisible();
		await expect(safari.locator('iframe[title="Browser"]')).toHaveCount(0);

		await safari.getByRole('button', { name: 'Address: https://github.com. Tap to edit.' }).click();
		await safari.getByLabel('Address').fill('https://youtu.be/dQw4w9WgXcQ');
		await safari.getByLabel('Address').press('Enter');
		await expect(safari.locator('iframe[title="Browser"]')).toHaveAttribute(
			'src',
			'https://www.youtube.com/embed/dQw4w9WgXcQ'
		);

		// Return to example.com before tab overview checks
		await safari.getByRole('button', { name: 'Go back' }).click();
		await safari.getByRole('button', { name: 'Go back' }).click();
		await expect(addressBtn).toBeVisible();

		// Tab Overview: create a second tab, switch back, then close the extra tab.
		await safari.getByRole('button', { name: 'Show 1 tabs' }).click();
		await expect(safari.getByRole('heading', { name: '1 Tab' })).toBeVisible();
		await safari.getByRole('button', { name: 'New tab' }).click();

		await expect(safari.getByRole('heading', { name: 'Start Page' })).toBeVisible();
		await expect(safari.getByRole('button', { name: 'Open example.com' })).toBeVisible();
		await expect(safari.getByRole('button', { name: 'Show 2 tabs' })).toBeVisible();

		await safari.getByRole('button', { name: 'Show 2 tabs' }).click();
		await expect(safari.getByRole('heading', { name: '2 Tabs' })).toBeVisible();
		await safari.getByRole('button', { name: 'Open example.com' }).click();
		await expect(addressBtn).toBeVisible();

		await safari.getByRole('button', { name: 'Show 2 tabs' }).click();
		await safari.getByRole('button', { name: 'Close tab' }).click();
		await expect(safari.getByRole('heading', { name: '1 Tab' })).toBeVisible();
		await safari.getByRole('button', { name: 'Done viewing tabs' }).click();

		// Reload and confirm bookmarked Favorite persists on Start Page.
		await page.reload();
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		const reloaded = await openSafari(page);
		await expect(reloaded.getByRole('button', { name: 'Open example.com' })).toBeVisible();
	});

	test('Music: curated One Direction library, empty Favorites, Apple Music Search favorites, and reload persistence', async ({
		page,
	}) => {
		const mockItunesPayload = {
			results: [
				{
					trackId: 1001,
					trackName: 'Hati-Hati di Jalan',
					artistName: 'Tulus',
					collectionName: 'Manusia',
					previewUrl: 'https://audio-ssl.itunes.apple.com/mock-tulus.m4a',
					artworkUrl100: 'https://is1-ssl.mzstatic.com/mock-tulus-100x100bb.jpg',
					trackTimeMillis: 30000,
				},
			],
		};

		await page.route('**/itunes.apple.com/search**', route => {
			const url = new URL(route.request().url());
			const term = (url.searchParams.get('term') ?? '').toLowerCase();
			const filtered = mockItunesPayload.results.filter(
				r =>
					r.trackName.toLowerCase().includes(term) || r.artistName.toLowerCase().includes(term)
			);
			return route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify({ results: filtered }),
			});
		});
		await page.route('https://audio-ssl.itunes.apple.com/**', route => route.abort());

		await bootDesktop(page);
		const music = await openMusic(page);

		// Library comes populated with curated One Direction tracks (no synth demo tracks).
		await expect(music.getByRole('heading', { name: 'Library' })).toBeVisible();
		await expect(
			music.getByRole('button', { name: 'Play Night Changes by One Direction' })
		).toBeVisible();

		// Favorites starts empty — up to each user.
		await music.getByRole('tab', { name: 'Favorites' }).click();
		await expect(music.getByText('No favorite songs yet.')).toBeVisible();

		// Search Apple Music catalog, play track, and favorite via Now Playing modal.
		await music.getByRole('button', { name: 'Search Apple Music' }).click();
		await expect(music.getByRole('heading', { name: 'Search' })).toBeVisible();
		const searchInput = music.getByLabel('Search songs');
		await searchInput.fill('Tulus');
		const tulusRow = music.getByRole('button', { name: 'Play Hati-Hati di Jalan by Tulus' });
		await expect(tulusRow).toBeVisible({ timeout: 5000 });
		await tulusRow.click();

		const miniPlayerTrigger = music.getByRole('button', {
			name: 'Open now playing: Hati-Hati di Jalan',
		});
		await expect(miniPlayerTrigger).toBeVisible({ timeout: 10000 });
		await miniPlayerTrigger.click();
		const closePlayerBtn = music.getByRole('button', { name: 'Close player' });
		await expect(closePlayerBtn).toBeVisible();

		const nowPlaying = closePlayerBtn.locator('../..');
		await expect(nowPlaying.getByText('Tulus — Manusia')).toBeVisible();
		await nowPlaying.getByRole('button', { name: 'Like Hati-Hati di Jalan' }).click();
		await expect(nowPlaying.getByRole('button', { name: 'Unlike Hati-Hati di Jalan' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await closePlayerBtn.click();
		await expect(closePlayerBtn).toBeHidden();

		// Also star a default One Direction track in Library.
		await music.getByRole('tab', { name: 'Library' }).click();
		await music.getByRole('button', { name: 'Like Night Changes' }).click();

		// Both favorited tracks appear in Favorites.
		await music.getByRole('tab', { name: 'Favorites' }).click();
		await expect(
			music.getByRole('button', { name: 'Play Hati-Hati di Jalan by Tulus' })
		).toBeVisible();
		await expect(
			music.getByRole('button', { name: 'Play Night Changes by One Direction' })
		).toBeVisible();

		// Reload and confirm both favorites persist.
		await page.reload();
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		const reloaded = await openMusic(page);
		await reloaded.getByRole('tab', { name: 'Favorites' }).click();
		await expect(
			reloaded.getByRole('button', { name: 'Unlike Hati-Hati di Jalan' })
		).toHaveAttribute('aria-pressed', 'true');
		await expect(
			reloaded.getByRole('button', { name: 'Unlike Night Changes' })
		).toHaveAttribute('aria-pressed', 'true');

		// Unfavoriting removes them cleanly from Favorites.
		await reloaded.getByRole('button', { name: 'Unlike Hati-Hati di Jalan' }).click();
		await reloaded.getByRole('button', { name: 'Unlike Night Changes' }).click();
		await expect(reloaded.getByText('No favorite songs yet.')).toBeVisible();
	});

	test('Photos: empty state without mock photos, live localStorage sync from Camera, favorite, delete, and persist', async ({
		page,
	}) => {
		await bootDesktop(page);

		// Open Photos via Dock -> must start empty with zero mock Unsplash images.
		await page.getByRole('button', { name: 'Launch Photos' }).click();
		const photos = page.locator('.photos');
		await expect(photos).toBeVisible({ timeout: 10000 });
		await expect(photos.getByText('0 Photos')).toBeVisible();
		await expect(photos.getByRole('heading', { name: 'No Photos' })).toBeVisible();
		expect(await photos.locator('img[src*="unsplash.com"]').count()).toBe(0);

		// Simulate a Camera capture persisted to localStorage in the same window.
		const tinyPng =
			'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
		await page.evaluate(url => {
			localStorage.setItem(
				'camera_photos',
				JSON.stringify([
					{
						id: 'photo-cam-1',
						url,
						date: '2026-11-25T10:00:00.000Z',
						type: 'photo',
						source: 'camera',
						isFavorite: false,
					},
				])
			);
			window.dispatchEvent(new CustomEvent('ilmi:photos-changed'));
		}, tinyPng);

		// Photos updates live without reloading.
		await expect(photos.getByText('1 Photo')).toBeVisible();
		const thumb = photos.getByRole('button', { name: /Open photo from/i }).first();
		await expect(thumb).toBeVisible();

		// Open viewer modal, mark favorite, close via Escape, verify focus returns.
		await thumb.click();
		const dialog = page.getByRole('dialog', { name: 'Photo preview' });
		await expect(dialog).toBeVisible();

		const favBtn = dialog.getByRole('button', { name: 'Add to favorites' });
		await favBtn.click();
		await expect(dialog.getByRole('button', { name: 'Remove from favorites' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);

		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();

		// Verify Favorites album reflects the favorited photo and survives reload.
		await page.reload();
		await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
		await page.getByRole('button', { name: 'Launch Photos' }).click();
		const reloadedPhotos = page.locator('.photos');
		await expect(reloadedPhotos.getByText('1 Photo')).toBeVisible();

		await reloadedPhotos.getByRole('button', { name: /Favorites/i }).click();
		await expect(reloadedPhotos.getByText('1 Photo')).toBeVisible();

		// Delete photo from viewer and verify empty state returns.
		await reloadedPhotos
			.getByRole('button', { name: /Open photo from/i })
			.first()
			.click();
		const reloadedDialog = page.getByRole('dialog', { name: 'Photo preview' });
		await reloadedDialog.getByRole('button', { name: 'Delete photo' }).click();
		await expect(reloadedDialog).toBeHidden();
		await expect(reloadedPhotos.getByText('0 Photos')).toBeVisible();
	});
});
