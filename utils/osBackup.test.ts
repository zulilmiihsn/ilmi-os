import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	OS_BACKUP_ALLOWED_KEYS,
	OS_BACKUP_APP,
	OS_BACKUP_VERSION,
	MAX_BACKUP_VALUE_BYTES,
	exportOsBackup,
	validateOsBackup,
	importOsBackup,
	factoryResetOs,
	formatBackupFilename,
} from './osBackup';

function installMemoryStorage() {
	const store = new Map<string, string>();
	const mockStorage: Storage = {
		get length() {
			return store.size;
		},
		clear: () => store.clear(),
		getItem: (key: string) => (store.has(key) ? (store.get(key) ?? null) : null),
		key: (index: number) => Array.from(store.keys())[index] ?? null,
		removeItem: (key: string) => {
			store.delete(key);
		},
		setItem: (key: string, value: string) => {
			store.set(key, value);
		},
	};
	vi.stubGlobal('localStorage', mockStorage);
	vi.stubGlobal('window', { localStorage: mockStorage });
	return store;
}

describe('osBackup (Time Machine backup, restore, factory reset)', () => {
	beforeEach(() => {
		installMemoryStorage();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('exports only present allowlisted keys in a versioned envelope', () => {
		localStorage.setItem(
			'settings-storage',
			JSON.stringify({ state: { darkMode: true }, version: 1 })
		);
		localStorage.setItem('ilmi:notes:v1', JSON.stringify([{ id: 'n1', title: 'Hello' }]));
		localStorage.setItem('unrelated_third_party_key', 'should-not-be-exported');

		const backup = exportOsBackup();

		expect(backup.app).toBe(OS_BACKUP_APP);
		expect(backup.version).toBe(OS_BACKUP_VERSION);
		expect(Date.parse(backup.exportedAt)).not.toBeNaN();
		expect(Object.keys(backup.keys).sort()).toEqual(['ilmi:notes:v1', 'settings-storage']);
		expect(backup.keys['unrelated_third_party_key']).toBeUndefined();
	});

	it('round-trips export -> factoryResetOs -> importOsBackup cleanly', () => {
		localStorage.setItem('settings-storage', '{"state":{"darkMode":true}}');
		localStorage.setItem('ilmi:notes:v1', '[{"id":"1"}]');
		localStorage.setItem('ilmi:clock-alarms:v1', '[]');
		localStorage.setItem('external_key', 'keep-me');

		const exportedJson = JSON.stringify(exportOsBackup());

		expect(factoryResetOs()).toBe(true);
		expect(localStorage.getItem('settings-storage')).toBeNull();
		expect(localStorage.getItem('ilmi:notes:v1')).toBeNull();
		expect(localStorage.getItem('ilmi:clock-alarms:v1')).toBeNull();
		// Non-iLmi origin keys are untouched by factory reset
		expect(localStorage.getItem('external_key')).toBe('keep-me');

		const result = importOsBackup(exportedJson);
		expect(result).toEqual({ ok: true, restoredCount: 3 });
		expect(localStorage.getItem('settings-storage')).toBe('{"state":{"darkMode":true}}');
		expect(localStorage.getItem('ilmi:notes:v1')).toBe('[{"id":"1"}]');
		expect(localStorage.getItem('ilmi:clock-alarms:v1')).toBe('[]');
	});

	it('rejects unknown, tampered, or prototype-polluting keys', () => {
		const unknownKey = validateOsBackup({
			app: OS_BACKUP_APP,
			version: OS_BACKUP_VERSION,
			exportedAt: new Date().toISOString(),
			keys: {
				'settings-storage': '{}',
				evil_injected_key: 'pwned',
			},
		});
		expect(unknownKey.ok).toBe(false);

		const protoJson = JSON.stringify({
			app: OS_BACKUP_APP,
			version: OS_BACKUP_VERSION,
			exportedAt: new Date().toISOString(),
		}).replace(/\}$/, ',"keys":{"__proto__":"bad"}}');
		const protoResult = importOsBackup(protoJson);
		expect(protoResult.ok).toBe(false);
		expect(localStorage.getItem('settings-storage')).toBeNull();
	});

	it('rejects invalid envelopes, non-string values, and values exceeding 2 MB', () => {
		expect(validateOsBackup(null).ok).toBe(false);
		expect(validateOsBackup([]).ok).toBe(false);
		expect(validateOsBackup({ app: 'Other OS', version: 1, keys: {} }).ok).toBe(false);
		expect(validateOsBackup({ app: OS_BACKUP_APP, version: 2, keys: {} }).ok).toBe(false);
		expect(validateOsBackup({ app: OS_BACKUP_APP, version: 1, keys: [] }).ok).toBe(false);
		expect(
			validateOsBackup({
				app: OS_BACKUP_APP,
				version: 1,
				keys: { 'settings-storage': 123 },
			}).ok
		).toBe(false);

		const oversized = 'x'.repeat(MAX_BACKUP_VALUE_BYTES + 1);
		const oversizeResult = validateOsBackup({
			app: OS_BACKUP_APP,
			version: 1,
			keys: { camera_photos: oversized },
		});
		expect(oversizeResult.ok).toBe(false);
	});

	it('rejects malformed or empty JSON without mutating storage', () => {
		localStorage.setItem('settings-storage', '{"original":true}');

		expect(importOsBackup('').ok).toBe(false);
		expect(importOsBackup('{not valid json').ok).toBe(false);
		expect(localStorage.getItem('settings-storage')).toBe('{"original":true}');
	});

	it('rolls back partial writes when localStorage throws mid-import', () => {
		localStorage.setItem('settings-storage', '{"before":true}');
		let calls = 0;
		const origSetItem = localStorage.setItem.bind(localStorage);
		vi.spyOn(localStorage, 'setItem').mockImplementation((key: string, value: string) => {
			calls += 1;
			if (calls === 2) {
				throw new DOMException('Quota exceeded', 'QuotaExceededError');
			}
			origSetItem(key, value);
		});

		const payload = JSON.stringify({
			app: OS_BACKUP_APP,
			version: OS_BACKUP_VERSION,
			exportedAt: new Date().toISOString(),
			keys: {
				'settings-storage': '{"after":true}',
				'ilmi:notes:v1': '[]',
			},
		});

		const result = importOsBackup(payload);
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.error).toMatch(/quota/i);
		}
		expect(localStorage.getItem('settings-storage')).toBe('{"before":true}');
		expect(localStorage.getItem('ilmi:notes:v1')).toBeNull();
	});

	it('returns false on factoryResetOs when storage is unavailable or throws', () => {
		vi.stubGlobal('window', undefined);
		expect(factoryResetOs()).toBe(false);

		installMemoryStorage();
		vi.spyOn(localStorage, 'removeItem').mockImplementation(() => {
			throw new DOMException('Denied', 'SecurityError');
		});
		expect(factoryResetOs()).toBe(false);
	});

	it('removes all allowlisted keys during factoryResetOs and formats backup filenames', () => {
		for (const key of OS_BACKUP_ALLOWED_KEYS) {
			localStorage.setItem(key, 'value');
		}
		localStorage.setItem('ilmi:cloud:identity:v1', '{"version":1,"data":{"handle":"me"}}');
		expect(factoryResetOs()).toBe(true);
		for (const key of OS_BACKUP_ALLOWED_KEYS) {
			expect(localStorage.getItem(key)).toBeNull();
		}
		expect(localStorage.getItem('ilmi:cloud:identity:v1')).toBeNull();
		expect(formatBackupFilename(new Date(2026, 4, 9))).toBe('ilmi-os-backup-2026-05-09.json');
	});

	it('includes contacts, flappy, saved music, voice memos, and weather unit in backups while keeping cloud identity out of exports', () => {
		const extraAllowedKeys = [
			'ilmi:contacts:v1',
			'ilmi:flappy:best:v1',
			'ilmi_music_saved_tracks_v1',
			'ilmi:voicememos:v1',
			'ilmi:weather-unit:v1',
		] as const;

		for (const key of extraAllowedKeys) {
			expect(OS_BACKUP_ALLOWED_KEYS).toContain(key);
			localStorage.setItem(key, `payload:${key}`);
		}
		localStorage.setItem('ilmi:cloud:identity:v1', '{"secret":"sync-key"}');

		const backup = exportOsBackup();
		for (const key of extraAllowedKeys) {
			expect(backup.keys[key]).toBe(`payload:${key}`);
		}
		expect(backup.keys['ilmi:cloud:identity:v1']).toBeUndefined();

		const identityImport = validateOsBackup({
			app: OS_BACKUP_APP,
			version: OS_BACKUP_VERSION,
			exportedAt: new Date().toISOString(),
			keys: { 'ilmi:cloud:identity:v1': '{"secret":"sync-key"}' },
		});
		expect(identityImport.ok).toBe(false);

		expect(factoryResetOs()).toBe(true);
		expect(localStorage.getItem('ilmi:cloud:identity:v1')).toBeNull();
		const restored = importOsBackup(JSON.stringify(backup));
		expect(restored).toEqual({ ok: true, restoredCount: extraAllowedKeys.length });
		for (const key of extraAllowedKeys) {
			expect(localStorage.getItem(key)).toBe(`payload:${key}`);
		}
	});
});
