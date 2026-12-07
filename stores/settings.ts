import { create } from 'zustand';
import { persist } from 'zustand/middleware';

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

export const DEFAULT_WALLPAPER = '/media/Wallpaper-desktop-1.webp';
export const DEFAULT_USER_NAME = 'User';
export const DEFAULT_GLASS_TINT = 50;

const PASSCODE_SALT = 'ilmi:passcode:v1:';
const MAX_USER_NAME_LENGTH = 32;
const MAX_AVATAR_DATA_LENGTH = 2_000_000;

const SAFE_LOCAL_WALLPAPER_RE = /^\/media\/[A-Za-z0-9._/-]+$/;
const SAFE_HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const SAFE_GRADIENT_RE = /^(?:linear|radial)-gradient\([A-Za-z0-9#%,.\s()-]+\)$/;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/;

const SHA256_K: readonly number[] = [
	0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
	0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
	0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
	0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
	0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
	0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
	0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
	0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr32(value: number, bits: number): number {
	return (value >>> bits) | (value << (32 - bits));
}

/** Pure synchronous SHA-256 hex digest (FIPS 180-4) for deterministic browser + Node hashing. */
function sha256Hex(input: string): string {
	const bytes = new TextEncoder().encode(input);
	const bitLength = bytes.length * 8;
	const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
	const padded = new Uint8Array(paddedLength);
	padded.set(bytes);
	padded[bytes.length] = 0x80;

	const view = new DataView(padded.buffer);
	view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000), false);
	view.setUint32(paddedLength - 4, bitLength >>> 0, false);

	let h0 = 0x6a09e667;
	let h1 = 0xbb67ae85;
	let h2 = 0x3c6ef372;
	let h3 = 0xa54ff53a;
	let h4 = 0x510e527f;
	let h5 = 0x9b05688c;
	let h6 = 0x1f83d9ab;
	let h7 = 0x5be0cd19;

	const w = new Uint32Array(64);
	for (let offset = 0; offset < paddedLength; offset += 64) {
		for (let i = 0; i < 16; i++) {
			w[i] = view.getUint32(offset + i * 4, false);
		}
		for (let i = 16; i < 64; i++) {
			// Indices 0..63 are guaranteed in bounds for the 64-word schedule.
			const w15 = w[i - 15] ?? 0;
			const w2 = w[i - 2] ?? 0;
			const w16 = w[i - 16] ?? 0;
			const w7 = w[i - 7] ?? 0;
			const s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >>> 3);
			const s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >>> 10);
			w[i] = (w16 + s0 + w7 + s1) >>> 0;
		}

		let a = h0;
		let b = h1;
		let c = h2;
		let d = h3;
		let e = h4;
		let f = h5;
		let g = h6;
		let h = h7;

		for (let i = 0; i < 64; i++) {
			// Indices 0..63 are guaranteed in bounds for SHA256_K and w.
			const k = SHA256_K[i] ?? 0;
			const wi = w[i] ?? 0;
			const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
			const ch = (e & f) ^ (~e & g);
			const temp1 = (h + S1 + ch + k + wi) >>> 0;
			const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
			const maj = (a & b) ^ (a & c) ^ (b & c);
			const temp2 = (S0 + maj) >>> 0;

			h = g;
			g = f;
			f = e;
			e = (d + temp1) >>> 0;
			d = c;
			c = b;
			b = a;
			a = (temp1 + temp2) >>> 0;
		}

		h0 = (h0 + a) >>> 0;
		h1 = (h1 + b) >>> 0;
		h2 = (h2 + c) >>> 0;
		h3 = (h3 + d) >>> 0;
		h4 = (h4 + e) >>> 0;
		h5 = (h5 + f) >>> 0;
		h6 = (h6 + g) >>> 0;
		h7 = (h7 + h) >>> 0;
	}

	return [h0, h1, h2, h3, h4, h5, h6, h7]
		.map(word => word.toString(16).padStart(8, '0'))
		.join('');
}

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

/** Allow only safe local /media/ paths or inline data:image/ URLs for profile avatars. */
export function isSafeAvatar(value: unknown): value is string {
	if (typeof value !== 'string' || value.length === 0) return false;
	if (SAFE_LOCAL_WALLPAPER_RE.test(value) && !value.includes('..')) {
		return true;
	}
	if (
		value.startsWith('data:image/') &&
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

/** Allow only safe local media paths, data:image URLs, hex colors, or safe CSS gradients. */
export function isSafeWallpaper(value: unknown): value is string {
	if (typeof value !== 'string' || value.length === 0) return false;
	if (SAFE_LOCAL_WALLPAPER_RE.test(value) && !value.includes('..')) {
		return true;
	}
	if (value.startsWith('data:image/') && !/[\r\n<>"]/.test(value)) {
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
	return (value.startsWith('/') && !value.startsWith('//')) || value.startsWith('data:image/');
}

/** Map removed assets to their replacements so old persisted settings keep working. */
const RENAMED_WALLPAPERS: Record<string, string> = {
	'/media/Wallpaper-desktop-1.jpg': '/media/Wallpaper-desktop-1.webp',
	'/media/Wallpaper-1.png': '/media/Wallpaper-1.webp',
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
 * Derive CSS custom properties for the iOS 27 / macOS 27 Liquid Glass token layer.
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
		'--lg-pill-light-top': `rgba(255, 255, 255, ${a(0.58, 0.4, 0.96)})`,
		'--lg-pill-light-bot': `rgba(248, 248, 252, ${a(0.46, 0.4, 0.92)})`,
		'--lg-pill-dark-top': `rgba(46, 46, 52, ${a(0.48, 0.48, 0.94)})`,
		'--lg-pill-dark-bot': `rgba(28, 28, 32, ${a(0.4, 0.48, 0.9)})`,
		'--lg-pill-always-dark-top': `rgba(48, 48, 54, ${a(0.44, 0.48, 0.92)})`,
		'--lg-pill-always-dark-bot': `rgba(26, 26, 30, ${a(0.36, 0.48, 0.88)})`,
		'--lg-ios-dock-light-top': `rgba(255, 255, 255, ${a(0.14, 0.28, 0.56)})`,
		'--lg-ios-dock-light-bot': `rgba(255, 255, 255, ${a(0.06, 0.2, 0.44)})`,
		'--lg-ios-dock-dark-top': `rgba(44, 44, 50, ${a(0.28, 0.44, 0.82)})`,
		'--lg-ios-dock-dark-bot': `rgba(24, 24, 28, ${a(0.22, 0.4, 0.76)})`,
		'--lg-mac-dock-light-top': `rgba(255, 255, 255, ${a(0.16, 0.36, 0.62)})`,
		'--lg-mac-dock-light-bot': `rgba(255, 255, 255, ${a(0.08, 0.24, 0.48)})`,
		'--lg-mac-dock-dark-top': `rgba(36, 36, 42, ${a(0.3, 0.44, 0.84)})`,
		'--lg-mac-dock-dark-bot': `rgba(18, 18, 22, ${a(0.22, 0.4, 0.76)})`,
		'--lg-menubar-light-top': `rgba(255, 255, 255, ${a(0.14, 0.44, 0.72)})`,
		'--lg-menubar-light-bot': `rgba(255, 255, 255, ${a(0.06, 0.32, 0.58)})`,
		'--lg-menubar-dark-top': `rgba(24, 24, 28, ${a(0.2, 0.48, 0.82)})`,
		'--lg-menubar-dark-bot': `rgba(16, 16, 20, ${a(0.1, 0.4, 0.7)})`,
	};
}

type PersistedSettingsData = Pick<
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
export function migrateSettingsState(persisted: unknown): SettingsState {
	if (!persisted || typeof persisted !== 'object' || Array.isArray(persisted)) {
		return { ...DEFAULT_SETTINGS_DATA } as SettingsState;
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
	} as SettingsState;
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
