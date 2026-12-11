import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createJSONStorage } from 'zustand/middleware';
import { installMemoryStorage } from '@/utils/testStorage';
import {
	DEFAULT_GLASS_TINT,
	DEFAULT_USER_NAME,
	DEFAULT_WALLPAPER,
	computeLiquidGlassCssVars,
	hashPasscode,
	isImageWallpaper,
	isSafeAvatar,
	isSafeWallpaper,
	migrateSettingsState,
	migrateWallpaper,
	sanitizeGlassTint,
	sanitizeUserName,
	useSettingsStore,
} from './settings';

describe('settings wallpaper migration', () => {
	it('maps removed assets to their replacements', () => {
		for (const path of ['/media/Wallpaper-desktop-1.jpg', '/media/Wallpaper-desktop-1.webp']) {
			expect(migrateWallpaper(path)).toBe(DEFAULT_WALLPAPER);
		}
		for (const path of [
			'/media/Wallpaper-1.png',
			'/media/Wallpaper-1.webp',
			'/media/ios-26-1.png',
		]) {
			expect(migrateWallpaper(path)).toBe('/media/ios-26-1.webp');
		}
		expect(migrateWallpaper('/media/macos-tahoe.png')).toBe('/media/macos-tahoe.webp');
	});

	it('keeps current values and falls back safely', () => {
		expect(migrateWallpaper(DEFAULT_WALLPAPER)).toBe(DEFAULT_WALLPAPER);
		expect(migrateWallpaper('linear-gradient(to right, #ff7e5f, #feb47b)')).toBe(
			'linear-gradient(to right, #ff7e5f, #feb47b)'
		);
		expect(migrateWallpaper(null)).toBe(DEFAULT_WALLPAPER);
		expect(migrateWallpaper(undefined)).toBe(DEFAULT_WALLPAPER);
	});
});

describe('settings store actions', () => {
	let restoreStorage: (() => void) | null = null;

	beforeEach(() => {
		const installed = installMemoryStorage();
		restoreStorage = installed.restore;
		useSettingsStore.persist?.setOptions({
			storage: createJSONStorage(() => installed.storage),
		});
		useSettingsStore.setState({
			wallpaper: DEFAULT_WALLPAPER,
			darkMode: false,
			notificationsEnabled: true,
			userName: DEFAULT_USER_NAME,
			userAvatar: '',
			passcodeHash: null,
			reopenWindows: true,
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		restoreStorage?.();
		restoreStorage = null;
		vi.restoreAllMocks();
	});

	it('updates wallpaper and dark mode explicitly', () => {
		useSettingsStore.getState().setWallpaper('/media/custom.webp');
		expect(useSettingsStore.getState().wallpaper).toBe('/media/custom.webp');
		useSettingsStore.getState().setDarkMode(true);
		expect(useSettingsStore.getState().darkMode).toBe(true);
		useSettingsStore.getState().toggleDarkMode();
		expect(useSettingsStore.getState().darkMode).toBe(false);
	});

	it('migrates legacy persisted settings snapshots', () => {
		expect(
			migrateSettingsState({ wallpaper: '/media/Wallpaper-1.png', darkMode: 'yes' })
		).toMatchObject({
			wallpaper: '/media/ios-26-1.webp',
			darkMode: false,
			notificationsEnabled: true,
			userName: DEFAULT_USER_NAME,
			userAvatar: '',
			passcodeHash: null,
			reopenWindows: true,
		});
		expect(
			migrateSettingsState({
				wallpaper: '/media/custom.webp',
				darkMode: true,
				notificationsEnabled: false,
				userName: '  Ilmi  ',
				userAvatar: '/media/Finder.svg',
				passcodeHash: hashPasscode('1234'),
				reopenWindows: false,
			})
		).toMatchObject({
			wallpaper: '/media/custom.webp',
			darkMode: true,
			notificationsEnabled: false,
			userName: 'Ilmi',
			userAvatar: '/media/Finder.svg',
			passcodeHash: hashPasscode('1234'),
			reopenWindows: false,
		});
	});

	it('detects image wallpapers including uploaded data URLs and toggles notifications', () => {
		expect(isImageWallpaper('/media/Wallpaper-1.webp')).toBe(true);
		expect(isImageWallpaper('data:image/jpeg;base64,/9j/')).toBe(true);
		expect(isImageWallpaper('linear-gradient(to right, #ff7e5f, #feb47b)')).toBe(false);

		useSettingsStore.getState().setNotificationsEnabled(false);
		expect(useSettingsStore.getState().notificationsEnabled).toBe(false);
	});

	it('handles null, undefined, and non-object persisted state without crashing', () => {
		for (const malformed of [null, undefined, 'broken', 42, []]) {
			expect(migrateSettingsState(malformed)).toEqual({
				wallpaper: DEFAULT_WALLPAPER,
				darkMode: false,
				glassTint: DEFAULT_GLASS_TINT,
				notificationsEnabled: true,
				userName: DEFAULT_USER_NAME,
				userAvatar: '',
				passcodeHash: null,
				reopenWindows: true,
			});
		}
	});

	it('rejects external URLs, javascript: URIs, SVG data URLs, oversized payloads, and CSS injection in wallpapers', () => {
		expect(isSafeWallpaper('/media/Wallpaper-desktop-1.webp')).toBe(true);
		expect(isSafeWallpaper('data:image/png;base64,abc')).toBe(true);
		expect(isSafeWallpaper('data:image/webp;base64,UklGRh4AAABXRUJQ')).toBe(true);
		expect(isSafeWallpaper('data:image/avif;base64,AAAA')).toBe(true);
		expect(isSafeWallpaper('data:image/gif;base64,R0lGODlh')).toBe(true);
		expect(isSafeWallpaper('linear-gradient(135deg, #667eea 0%, #764ba2 100%)')).toBe(true);
		expect(isSafeWallpaper('radial-gradient(circle, #fff 0%, #000 100%)')).toBe(true);
		expect(isSafeWallpaper('#1a2b3c')).toBe(true);

		const unsafeValues = [
			'https://evil.example/bg.png',
			'http://evil.example/bg.png',
			'javascript:alert(1)',
			'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+',
			'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>',
			'data:image/png,not-base64',
			`data:image/png;base64,${'A'.repeat(2_000_001)}`,
			'url(https://evil.example/track)',
			'linear-gradient(red, blue); background: url(x)',
			'linear-gradient(url(javascript:alert(1)), red)',
			'linear-gradient(expression(alert(1)), red)',
			'linear-gradient(red, blue) { color: red }',
			'/media/../secret.png',
			'//evil.example/bg.png',
		];

		for (const bad of unsafeValues) {
			expect(isSafeWallpaper(bad)).toBe(false);
			expect(migrateWallpaper(bad)).toBe(DEFAULT_WALLPAPER);
			expect(migrateSettingsState({ wallpaper: bad }).wallpaper).toBe(DEFAULT_WALLPAPER);
			useSettingsStore.getState().setWallpaper(bad);
			expect(useSettingsStore.getState().wallpaper).toBe(DEFAULT_WALLPAPER);
		}
	});

	it('sanitizes user profile names and validates avatars', () => {
		expect(sanitizeUserName('   ')).toBe(DEFAULT_USER_NAME);
		expect(sanitizeUserName('  Nadia\u0000  ')).toBe('Nadia');
		expect(sanitizeUserName('A'.repeat(50)).length).toBe(32);

		useSettingsStore.getState().setUserName('  Raka Pratama  ');
		expect(useSettingsStore.getState().userName).toBe('Raka Pratama');
		useSettingsStore.getState().setUserName('   ');
		expect(useSettingsStore.getState().userName).toBe(DEFAULT_USER_NAME);

		expect(isSafeAvatar('/media/Profile.webp')).toBe(true);
		expect(isSafeAvatar('data:image/png;base64,abc')).toBe(true);
		expect(isSafeAvatar('data:image/jpeg;base64,/9j/')).toBe(true);
		expect(isSafeAvatar('data:image/webp;base64,UklGRh4AAABXRUJQ')).toBe(true);
		expect(isSafeAvatar('data:image/gif;base64,R0lGODlh')).toBe(true);
		expect(isSafeAvatar('data:image/avif;base64,AAAA')).toBe(true);
		expect(isSafeAvatar('')).toBe(false);
		expect(isSafeAvatar('https://evil.example/avatar.png')).toBe(false);
		expect(isSafeAvatar('/media/../etc/passwd')).toBe(false);
		expect(isSafeAvatar('javascript:alert(1)')).toBe(false);
		expect(isSafeAvatar('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
		expect(isSafeAvatar('data:image/svg+xml,<svg onload=alert(1)>')).toBe(false);
		expect(isSafeAvatar('data:image/png,raw-non-base64')).toBe(false);
		expect(isSafeAvatar(`data:image/png;base64,${'A'.repeat(2_000_001)}`)).toBe(false);

		useSettingsStore.getState().setUserAvatar('/media/Profile.webp');
		expect(useSettingsStore.getState().userAvatar).toBe('/media/Profile.webp');
		useSettingsStore.getState().setUserAvatar('https://evil.example/a.png');
		expect(useSettingsStore.getState().userAvatar).toBe('');
		useSettingsStore.getState().setUserAvatar('data:image/png;base64,iVBORw0KGgo=');
		expect(useSettingsStore.getState().userAvatar).toBe('data:image/png;base64,iVBORw0KGgo=');
		useSettingsStore.getState().setUserAvatar('');
		expect(useSettingsStore.getState().userAvatar).toBe('');
	});

	it('hashes and verifies passcodes without ever storing plaintext PINs', () => {
		const digest = hashPasscode('2468');
		expect(digest).toMatch(/^[0-9a-f]{64}$/);
		expect(digest).not.toContain('2468');
		expect(digest).toBe(hashPasscode('2468'));
		expect(digest).not.toBe(hashPasscode('2469'));

		// Without a passcode, verifyPasscode allows unlock.
		expect(useSettingsStore.getState().passcodeHash).toBeNull();
		expect(useSettingsStore.getState().verifyPasscode('')).toBe(true);

		useSettingsStore.getState().setPasscode('2468');
		const storedHash = useSettingsStore.getState().passcodeHash;
		expect(storedHash).toBe(digest);
		expect(storedHash).not.toBe('2468');
		expect(useSettingsStore.getState().verifyPasscode('2468')).toBe(true);
		expect(useSettingsStore.getState().verifyPasscode('0000')).toBe(false);

		// Clearing passcode restores null hash.
		useSettingsStore.getState().setPasscode(null);
		expect(useSettingsStore.getState().passcodeHash).toBeNull();

		// Migration rejects non-SHA-256 passcodeHash values.
		expect(migrateSettingsState({ passcodeHash: '1234' }).passcodeHash).toBeNull();
		expect(migrateSettingsState({ passcodeHash: digest }).passcodeHash).toBe(digest);
	});

	it('toggles reopenWindows and defaults it to true during migration', () => {
		expect(useSettingsStore.getState().reopenWindows).toBe(true);
		useSettingsStore.getState().setReopenWindows(false);
		expect(useSettingsStore.getState().reopenWindows).toBe(false);
		expect(migrateSettingsState({ reopenWindows: 'invalid' }).reopenWindows).toBe(true);
		expect(migrateSettingsState({ reopenWindows: false }).reopenWindows).toBe(false);
	});

	it('sanitizes, migrates, and derives CSS custom properties for Liquid Glass tint', () => {
		expect(sanitizeGlassTint(undefined)).toBe(DEFAULT_GLASS_TINT);
		expect(sanitizeGlassTint(Number.NaN)).toBe(DEFAULT_GLASS_TINT);
		expect(sanitizeGlassTint(-20)).toBe(0);
		expect(sanitizeGlassTint(140)).toBe(100);
		expect(sanitizeGlassTint(37.6)).toBe(38);

		useSettingsStore.getState().setGlassTint(85);
		expect(useSettingsStore.getState().glassTint).toBe(85);
		expect(migrateSettingsState({ glassTint: 'bad' }).glassTint).toBe(DEFAULT_GLASS_TINT);
		expect(migrateSettingsState({ glassTint: 15 }).glassTint).toBe(15);

		const clearVars = computeLiquidGlassCssVars(0);
		const balancedVars = computeLiquidGlassCssVars(50);
		const tintedVars = computeLiquidGlassCssVars(100);
		expect(clearVars['--lg-blur']).toBe('14px');
		expect(balancedVars['--lg-blur']).toBe('26px');
		expect(tintedVars['--lg-blur']).toBe('38px');
		expect(clearVars['--lg-pill-light-top']).toBe('rgba(255, 255, 255, 0.42)');
		expect(balancedVars['--lg-pill-light-top']).toBe('rgba(255, 255, 255, 0.62)');
		expect(tintedVars['--lg-pill-light-top']).toBe('rgba(255, 255, 255, 0.82)');
		expect(balancedVars['--lg-pill-dark-top']).toBe('rgba(24, 26, 32, 0.28)');
		expect(balancedVars['--lg-ios-dock-light-top']).toBe('rgba(255, 255, 255, 0.22)');
		expect(balancedVars['--lg-mac-dock-dark-top']).toBe('rgba(24, 26, 32, 0.32)');
		expect(balancedVars['--lg-menubar-light-top']).toBe('rgba(255, 255, 255, 0.36)');
	});
});
