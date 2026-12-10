import { describe, expect, it, vi } from 'vitest';
import {
	PWA_INSTALL_ELEMENT_ID,
	getManualInstallHint,
	isIosDevice,
	isStandaloneDisplay,
	openPwaInstallDialog,
} from './pwaInstall';

describe('pwaInstall helpers', () => {
	it('returns false when window is null or browser is in regular tab mode', () => {
		expect(isStandaloneDisplay(null)).toBe(false);
		expect(
			isStandaloneDisplay({
				navigator: {} as Navigator,
				matchMedia: () => ({ matches: false }) as MediaQueryList,
			})
		).toBe(false);
	});

	it('detects standalone display-mode and iOS navigator.standalone', () => {
		expect(
			isStandaloneDisplay({
				navigator: {} as Navigator,
				matchMedia: query => ({ matches: query.includes('standalone') }) as MediaQueryList,
			})
		).toBe(true);

		expect(
			isStandaloneDisplay({
				navigator: { standalone: true } as Navigator & { standalone: boolean },
				matchMedia: () => ({ matches: false }) as MediaQueryList,
			})
		).toBe(true);
	});

	it('detects iOS user agents and returns platform-specific install hints', () => {
		const iosUa =
			'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
		const desktopUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/134.0.0.0';

		expect(isIosDevice(iosUa)).toBe(true);
		expect(isIosDevice(desktopUa)).toBe(false);
		expect(getManualInstallHint(iosUa)).toContain('Add to Home Screen');
		expect(getManualInstallHint(desktopUa)).toContain('Install app');
	});

	it('invokes showDialog(true) on the mounted pwa-install web component', async () => {
		const showDialog = vi.fn();
		const fakeDoc = {
			getElementById: (id: string) => (id === PWA_INSTALL_ELEMENT_ID ? { showDialog } : null),
		};

		expect(await openPwaInstallDialog(fakeDoc)).toBe(true);
		expect(showDialog).toHaveBeenCalledWith(true);
		expect(await openPwaInstallDialog({ getElementById: () => null })).toBe(false);
	});
});
