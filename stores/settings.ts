import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { sha256Hex } from '../utils/crypto';

export interface SettingsState {
	wallpaper: string;
	darkMode: boolean;
	glassTint: number;
	notificationsEnabled: boolean;
	userName: string;
	userAvatar: string;
	passcodeHash: string | null;
	reopenWindows: boolean;
	setWallpaper: (wallpaper: string) => void;
	toggleDarkMode: () => void;
	setDarkMode: (isDark: boolean) => void;
	setGlassTint: (tint: number) => void;
	setNotificationsEnabled: (enabled: boolean) => void;
	setUserName: (name: string) => void;
	setUserAvatar: (avatar: string) => void;
	setPasscode: (pin: string | null) => void;
	verifyPasscode: (pin: string) => boolean;
	setReopenWindows: (reopen: boolean) => void;
}

export const DEFAULT_WALLPAPER = '/media/macos-tahoe.webp';
export const DEFAULT_USER_NAME = 'User';
export const DEFAULT_GLASS_TINT = 50;

const PASSCODE_SALT = 'ilmi:passcode:v1:';
const MAX_USER_NAME_LENGTH = 32;
const MAX_AVATAR_DATA_LENGTH = 2_000_000;
const MAX_WALLPAPER_DATA_LENGTH = 2_000_000;

const SAFE_LOCAL_WALLPAPER_RE = /^\/media\/[A-Za-z0-9._/-]+$/;
const SAFE_RASTER_DATA_URL_RE = /^data:image\/(webp|jpeg|png|gif|avif);base64,/i;
const SAFE_HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const SAFE_GRADIENT_RE = /^(?:linear|radial)-gradient\([A-Za-z0-9#%,.\s()-]+\)$/;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/;

function constantTimeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) {
		diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	}
	return diff === 0;
}

/** Deterministic salted SHA-256 hex digest for Lock Screen passcodes. */
export function hashPasscode(pin: string): string {
	return sha256Hex(`${PASSCODE_SALT}${pin}`);
}

/** Trim, strip control characters, and bound a user profile display name to 1..32 chars. */
export function sanitizeUserName(value: unknown): string {
	if (typeof value !== 'string') return DEFAULT_USER_NAME;
	const cleaned = value
		.replace(/[\u0000-\u001f\u007f]/g, '')
		.trim()
		.slice(0, MAX_USER_NAME_LENGTH)
		.trim();
	return cleaned.length > 0 ? cleaned : DEFAULT_USER_NAME;
}

/** Allow only safe local /media/ paths or inline raster data:image/ URLs for profile avatars. */
export function isSafeAvatar(value: unknown): value is string {
	if (typeof value !== 'string' || value.length === 0) return false;
	if (SAFE_LOCAL_WALLPAPER_RE.test(value) && !value.includes('..')) {
		return true;
	}
	if (
		SAFE_RASTER_DATA_URL_RE.test(value) &&
		value.length <= MAX_AVATAR_DATA_LENGTH &&
		!/[\r\n<>"]/.test(value)
	) {
		return true;
	}
	return false;
}

function isValidPasscodeHash(value: unknown): value is string {
	return typeof value === 'string' && SHA256_HEX_RE.test(value);
}

/** Allow only safe local media paths, raster data:image URLs, hex colors, or safe CSS gradients. */
export function isSafeWallpaper(value: unknown): value is string {
	if (typeof value !== 'string' || value.length === 0) return false;
	if (SAFE_LOCAL_WALLPAPER_RE.test(value) && !value.includes('..')) {
		return true;
	}
	if (
		SAFE_RASTER_DATA_URL_RE.test(value) &&
		value.length <= MAX_WALLPAPER_DATA_LENGTH &&
		!/[\r\n<>"]/.test(value)
	) {
		return true;
	}
	const lower = value.toLowerCase();
	if (lower.includes('url(') || lower.includes('expression(') || /[;{}]/.test(value)) {
		return false;
	}
	return SAFE_HEX_COLOR_RE.test(value) || SAFE_GRADIENT_RE.test(value);
}

/** True when a wallpaper value should render as an image rather than a CSS background gradient. */
export function isImageWallpaper(value: string): boolean {
	return (value.startsWith('/') && !value.startsWith('//')) || SAFE_RASTER_DATA_URL_RE.test(value);
}

/** Map removed assets to their replacements so old persisted settings keep working. */
const RENAMED_WALLPAPERS: Record<string, string> = {
	'/media/Wallpaper-desktop-1.jpg': DEFAULT_WALLPAPER,
	'/media/Wallpaper-desktop-1.webp': DEFAULT_WALLPAPER,
	'/media/Wallpaper-1.png': '/media/ios-26-1.webp',
	'/media/Wallpaper-1.webp': '/media/ios-26-1.webp',
	'/media/macos-tahoe.png': '/media/macos-tahoe.webp',
	'/media/macos-sequoia.png': '/media/macos-sequoia.webp',
	'/media/macos-sonoma.png': '/media/macos-sonoma.webp',
	'/media/ios-26-1.png': '/media/ios-26-1.webp',
	'/media/ios-26-2.png': '/media/ios-26-2.webp',
	'/media/ios-26-3.png': '/media/ios-26-3.webp',
	'/media/ios-26-4.png': '/media/ios-26-4.webp',
	'/media/ios-26-dusk.png': '/media/ios-26-dusk.webp',
	'/media/ios-26-halo.png': '/media/ios-26-halo.webp',
	'/media/ios-26-shadow.png': '/media/ios-26-shadow.webp',
};

export function migrateWallpaper(value: unknown): string {
	if (typeof value !== 'string') return DEFAULT_WALLPAPER;
	const mapped = RENAMED_WALLPAPERS[value] ?? value;
	return isSafeWallpaper(mapped) ? mapped : DEFAULT_WALLPAPER;
}

/** Clamp and round a Liquid Glass tint level (0 = Clear, 50 = Balanced, 100 = Tinted). */
export function sanitizeGlassTint(value: unknown): number {
	if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_GLASS_TINT;
	return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Derive CSS custom properties for the iOS / macOS Liquid Glass token layer.
 * At the default tint (50), every property matches the resting CSS fallback values.
 */
export function computeLiquidGlassCssVars(tint: number): Record<string, string> {
	const safe = sanitizeGlassTint(tint);
	const t = safe / 100;
	const a = (base: number, span: number, max = 0.96) =>
		Math.min(max, Math.max(0.04, base + t * span)).toFixed(2);

	return {
		'--lg-blur': `${Math.round(14 + t * 24)}px`,
		'--lg-blur-menubar': `${Math.round(12 + t * 24)}px`,
		'--lg-blur-dock': `${Math.round(16 + t * 24)}px`,
		'--lg-pill-light-top': `rgba(255, 255, 255, ${a(0.42, 0.4, 0.88)})`,
		'--lg-pill-light-bot': `rgba(255, 255, 255, ${a(0.4, 0.4, 0.86)})`,
		'--lg-pill-dark-top': `rgba(24, 26, 32, ${a(0.14, 0.28, 0.64)})`,
		'--lg-pill-dark-bot': `rgba(24, 26, 32, ${a(0.14, 0.28, 0.64)})`,
		'--lg-pill-always-dark-top': `rgba(24, 26, 32, ${a(0.1, 0.24, 0.56)})`,
		'--lg-pill-always-dark-bot': `rgba(24, 26, 32, ${a(0.1, 0.24, 0.56)})`,
		'--lg-ios-dock-light-top': `rgba(255, 255, 255, ${a(0.1, 0.24, 0.56)})`,
		'--lg-ios-dock-light-bot': `rgba(255, 255, 255, ${a(0.1, 0.24, 0.56)})`,
		'--lg-ios-dock-dark-top': `rgba(24, 26, 32, ${a(0.14, 0.28, 0.64)})`,
		'--lg-ios-dock-dark-bot': `rgba(24, 26, 32, ${a(0.14, 0.28, 0.64)})`,
		'--lg-mac-dock-light-top': `rgba(255, 255, 255, ${a(0.12, 0.24, 0.56)})`,
		'--lg-mac-dock-light-bot': `rgba(255, 255, 255, ${a(0.12, 0.24, 0.56)})`,
		'--lg-mac-dock-dark-top': `rgba(24, 26, 32, ${a(0.16, 0.32, 0.68)})`,
		'--lg-mac-dock-dark-bot': `rgba(24, 26, 32, ${a(0.16, 0.32, 0.68)})`,
		'--lg-menubar-light-top': `rgba(255, 255, 255, ${a(0.14, 0.44, 0.72)})`,
		'--lg-menubar-light-bot': `rgba(255, 255, 255, ${a(0.06, 0.32, 0.58)})`,
		'--lg-menubar-dark-top': `rgba(24, 24, 28, ${a(0.2, 0.48, 0.82)})`,
		'--lg-menubar-dark-bot': `rgba(16, 16, 20, ${a(0.1, 0.4, 0.7)})`,
	};
}

export type PersistedSettingsData = Pick<
	SettingsState,
	| 'wallpaper'
	| 'darkMode'
	| 'glassTint'
	| 'notificationsEnabled'
	| 'userName'
	| 'userAvatar'
	| 'passcodeHash'
	| 'reopenWindows'
>;

const DEFAULT_SETTINGS_DATA: PersistedSettingsData = {
	wallpaper: DEFAULT_WALLPAPER,
	darkMode: false,
	glassTint: DEFAULT_GLASS_TINT,
	notificationsEnabled: true,
	userName: DEFAULT_USER_NAME,
	userAvatar: '',
	passcodeHash: null,
	reopenWindows: true,
};

/** Bring a persisted settings snapshot onto the current schema (v1). */
export function migrateSettingsState(persisted: unknown): PersistedSettingsData {
	if (!persisted || typeof persisted !== 'object' || Array.isArray(persisted)) {
		return { ...DEFAULT_SETTINGS_DATA };
	}
	const state = persisted as Record<string, unknown>;
	return {
		wallpaper: migrateWallpaper(state.wallpaper),
		darkMode: typeof state.darkMode === 'boolean' ? state.darkMode : false,
		glassTint: sanitizeGlassTint(state.glassTint),
		notificationsEnabled:
			typeof state.notificationsEnabled === 'boolean' ? state.notificationsEnabled : true,
		userName: sanitizeUserName(state.userName),
		userAvatar: isSafeAvatar(state.userAvatar) ? state.userAvatar : '',
		passcodeHash: isValidPasscodeHash(state.passcodeHash) ? state.passcodeHash : null,
		reopenWindows: typeof state.reopenWindows === 'boolean' ? state.reopenWindows : true,
	};
}

export const useSettingsStore = create<SettingsState>()(
	persist(
		(set, get) => ({
			...DEFAULT_SETTINGS_DATA,
			setWallpaper: wallpaper =>
				set({ wallpaper: isSafeWallpaper(wallpaper) ? wallpaper : DEFAULT_WALLPAPER }),
			toggleDarkMode: () => set(state => ({ darkMode: !state.darkMode })),
			setDarkMode: isDark => set({ darkMode: isDark }),
			setGlassTint: tint => set({ glassTint: sanitizeGlassTint(tint) }),
			setNotificationsEnabled: notificationsEnabled => set({ notificationsEnabled }),
			setUserName: name => set({ userName: sanitizeUserName(name) }),
			setUserAvatar: avatar => set({ userAvatar: isSafeAvatar(avatar) ? avatar : '' }),
			setPasscode: pin => {
				if (pin === null) {
					set({ passcodeHash: null });
					return;
				}
				const normalized = pin.trim();
				set({ passcodeHash: normalized.length > 0 ? hashPasscode(normalized) : null });
			},
			verifyPasscode: pin => {
				const { passcodeHash } = get();
				if (passcodeHash === null) return true;
				return constantTimeEqual(hashPasscode(pin.trim()), passcodeHash);
			},
			setReopenWindows: reopenWindows => set({ reopenWindows }),
		}),
		{
			name: 'settings-storage',
			version: 1,
			partialize: state => ({
				wallpaper: state.wallpaper,
				darkMode: state.darkMode,
				glassTint: state.glassTint,
				notificationsEnabled: state.notificationsEnabled,
				userName: state.userName,
				userAvatar: state.userAvatar,
				passcodeHash: state.passcodeHash,
				reopenWindows: state.reopenWindows,
			}),
			migrate: persisted => migrateSettingsState(persisted),
			merge: (persisted, current) => ({
				...current,
				...migrateSettingsState(persisted),
			}),
		}
	)
);
