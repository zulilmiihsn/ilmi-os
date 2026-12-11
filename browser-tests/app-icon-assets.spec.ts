import { expect, test } from '@playwright/test';
import { useAppsStore } from '../stores/apps';

const iconPaths = [...new Set(useAppsStore.getState().apps.map(app => app.icon))].filter(icon =>
	icon.startsWith('/')
);

test('all registered app icons load and decode in the browser', async ({ page }) => {
	await page.goto('/');
	const results = await page.evaluate(async paths => {
		return Promise.all(
			paths.map(
				src =>
					new Promise<{ src: string; width: number; height: number }>(resolve => {
						const image = new Image();
						image.onload = () =>
							resolve({ src, width: image.naturalWidth, height: image.naturalHeight });
						image.onerror = () => resolve({ src, width: 0, height: 0 });
						image.src = src;
					})
			)
		);
	}, iconPaths);

	expect(results.filter(image => image.width === 0 || image.height === 0)).toEqual([]);
});
