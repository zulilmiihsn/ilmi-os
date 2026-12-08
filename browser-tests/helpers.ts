import { expect, type Locator, type Page } from '@playwright/test';

export const DESKTOP_VIEWPORT = { width: 1440, height: 900 } as const;
export const MOBILE_VIEWPORT = { width: 390, height: 844 } as const;

export async function bootDesktop(page: Page): Promise<void> {
	await page.goto('/');
	await expect(page.locator('.macos-menubar')).toBeVisible({ timeout: 20000 });
}

export async function bootMobile(page: Page): Promise<void> {
	await page.goto('/');
	await expect(page.locator('.ios-homescreen')).toBeVisible({ timeout: 20000 });
}

export async function openMobileApp(page: Page, appId: string, selector: string): Promise<Locator> {
	await page.locator(`[data-app-id="${appId}"]`).first().tap();
	const app = page.locator(selector);
	await expect(app).toBeVisible({ timeout: 10000 });
	return app;
}
