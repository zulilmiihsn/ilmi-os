export const OS_BACKUP_APP = 'iLmi OS' as const;
export const OS_BACKUP_VERSION = 1 as const;
export const MAX_BACKUP_VALUE_BYTES = 2 * 1024 * 1024;

export const OS_BACKUP_ALLOWED_KEYS = [
	'settings-storage',
	'camera_photos',
	'ilmi_file_system',
	'ilmi:notes:v1',
	'ilmi:calendar:v1',
	'ilmi:notifications:v1',
	'ilmi_mail_data_v1',
	'ilmi_mail_hidden_v1',
	'ilmi_messages_v1',
	'ilmi_music_liked_v1',
	'ilmi_music_saved_tracks_v1',
	'ilmi_phone_recents_v1',
	'ilmi_phone_favorites_v1',
	'ilmi_safari_history_v1',
	'ilmi_safari_bookmarks_v1',
	'ilmi:windows:v1',
	'ilmi:control-center:v1',
	'ilmi:ios-layout:v1',
	'ilmi:dock-pinned:v1',
	'ilmi:clock-cities:v1',
	'ilmi:clock-alarms:v1',
	'ilmi:clock-timer:v1',
	'ilmi:calc-history:v1',
	'ilmi:terminal-history:v1',
	'ilmi:maps-places:v1',
	'ilmi:spotlight-usage:v1',
	'ilmi:weather-cities:v1',
	'ilmi:weather-unit:v1',
	'ilmi:reminders:v1',
	'ilmi:desktop-positions:v1',
	'ilmi:contacts:v1',
	'ilmi:flappy:best:v1',
	'ilmi:voicememos:v1',
] as const;

/**
 * Sensitive device-local keys cleared on factory reset but intentionally excluded
 * from portable JSON backup exports (e.g., cloud Sync Key credentials).
 */
const OS_FACTORY_RESET_ONLY_KEYS = ['ilmi:cloud:identity:v1'] as const;

export type OsBackupAllowedKey = (typeof OS_BACKUP_ALLOWED_KEYS)[number];

const ALLOWED_KEY_SET: ReadonlySet<string> = new Set<string>(OS_BACKUP_ALLOWED_KEYS);

export interface OsBackupPayload {
	app: typeof OS_BACKUP_APP;
	version: typeof OS_BACKUP_VERSION;
	exportedAt: string;
	keys: Record<string, string>;
}

export type OsBackupValidationResult =
	| { ok: true; data: OsBackupPayload }
	| { ok: false; error: string };

export type OsBackupImportResult =
	| { ok: true; restoredCount: number }
	| { ok: false; error: string };

function getStorage(): Storage | null {
	if (typeof window === 'undefined') return null;
	try {
		const storage = window.localStorage;
		return storage ?? null;
	} catch {
		return null;
	}
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		return false;
	}
	const proto = Object.getPrototypeOf(value) as unknown;
	return proto === Object.prototype || proto === null;
}

function getUtf8ByteLength(value: string): number {
	if (typeof TextEncoder !== 'undefined') {
		return new TextEncoder().encode(value).byteLength;
	}
	return value.length * 2;
}

export function isAllowedBackupKey(key: string): key is OsBackupAllowedKey {
	return ALLOWED_KEY_SET.has(key);
}

export function formatBackupFilename(date: Date = new Date()): string {
	const yyyy = date.getFullYear();
	const mm = String(date.getMonth() + 1).padStart(2, '0');
	const dd = String(date.getDate()).padStart(2, '0');
	return `ilmi-os-backup-${yyyy}-${mm}-${dd}.json`;
}

/**
 * Collect all present allowlisted iLmi localStorage entries into a versioned backup envelope.
 */
export function exportOsBackup(): OsBackupPayload {
	const keys: Record<string, string> = {};
	const storage = getStorage();

	if (storage) {
		for (const key of OS_BACKUP_ALLOWED_KEYS) {
			try {
				const value = storage.getItem(key);
				if (typeof value === 'string') {
					keys[key] = value;
				}
			} catch {
				// Skip unreadable key rather than crashing export.
			}
		}
	}

	return {
		app: OS_BACKUP_APP,
		version: OS_BACKUP_VERSION,
		exportedAt: new Date().toISOString(),
		keys,
	};
}

/**
 * Strictly validate an untrusted backup payload before writing anything to storage.
 */
export function validateOsBackup(raw: unknown): OsBackupValidationResult {
	if (!isPlainRecord(raw)) {
		return { ok: false, error: 'Backup payload must be a JSON object.' };
	}

	if (raw.app !== OS_BACKUP_APP) {
		return { ok: false, error: 'Unsupported backup application identifier.' };
	}

	if (raw.version !== OS_BACKUP_VERSION) {
		return { ok: false, error: 'Unsupported backup format version.' };
	}

	if (raw.exportedAt !== undefined && typeof raw.exportedAt !== 'string') {
		return { ok: false, error: 'Invalid backup export timestamp.' };
	}

	if (!isPlainRecord(raw.keys)) {
		return { ok: false, error: 'Backup keys must be a plain key-value object.' };
	}

	const sanitizedKeys: Record<string, string> = {};
	for (const key of Object.keys(raw.keys)) {
		if (!ALLOWED_KEY_SET.has(key)) {
			return { ok: false, error: `Backup contains an unrecognized storage key: "${key}".` };
		}
		const value = raw.keys[key];
		if (typeof value !== 'string') {
			return { ok: false, error: `Backup value for "${key}" must be a string.` };
		}
		if (getUtf8ByteLength(value) > MAX_BACKUP_VALUE_BYTES) {
			return { ok: false, error: `Backup value for "${key}" exceeds the 2 MB limit.` };
		}
		sanitizedKeys[key] = value;
	}

	return {
		ok: true,
		data: {
			app: OS_BACKUP_APP,
			version: OS_BACKUP_VERSION,
			exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
			keys: sanitizedKeys,
		},
	};
}

/**
 * Parse, validate, and restore an iLmi OS backup JSON string into localStorage.
 * Rolls back partial writes if a storage error (such as quota exhaustion) occurs.
 */
export function importOsBackup(jsonText: string): OsBackupImportResult {
	if (typeof jsonText !== 'string' || jsonText.trim().length === 0) {
		return { ok: false, error: 'Backup file is empty.' };
	}

	let parsed: unknown;
	try {
		parsed = JSON.parse(jsonText) as unknown;
	} catch {
		return { ok: false, error: 'Backup file is not valid JSON.' };
	}

	const validation = validateOsBackup(parsed);
	if (!validation.ok) {
		return validation;
	}

	const storage = getStorage();
	if (!storage) {
		return { ok: false, error: 'Browser storage is not available in this session.' };
	}

	const entries = Object.entries(validation.data.keys);
	const previousValues = new Map<string, string | null>();
	const writtenKeys: string[] = [];

	try {
		for (const [key, value] of entries) {
			previousValues.set(key, storage.getItem(key));
			storage.setItem(key, value);
			writtenKeys.push(key);
		}
		return { ok: true, restoredCount: entries.length };
	} catch (error) {
		for (const key of writtenKeys) {
			try {
				const prev = previousValues.get(key);
				if (prev === null || prev === undefined) {
					storage.removeItem(key);
				} else {
					storage.setItem(key, prev);
				}
			} catch {
				// Best-effort rollback when storage itself is failing.
			}
		}

		if (
			error instanceof DOMException &&
			(error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')
		) {
			return {
				ok: false,
				error: 'Browser storage quota exceeded while restoring backup.',
			};
		}
		return {
			ok: false,
			error: 'Could not write backup data to browser storage.',
		};
	}
}

/**
 * Remove all allowlisted iLmi storage keys from localStorage without touching unrelated origin keys.
 */
export function factoryResetOs(): boolean {
	const storage = getStorage();
	if (!storage) return false;

	try {
		for (const key of OS_BACKUP_ALLOWED_KEYS) {
			storage.removeItem(key);
		}
		for (const key of OS_FACTORY_RESET_ONLY_KEYS) {
			storage.removeItem(key);
		}
		return true;
	} catch {
		return false;
	}
}
