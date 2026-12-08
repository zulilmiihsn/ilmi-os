import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { installMemoryStorage } from './testStorage';
import {
	PHOTO_STORAGE_KEY,
	appendPhoto,
	computeScaledDimensions,
	deletePhoto,
	isSafePhotoUrl,
	isValidStoredPhoto,
	loadPhotos,
	savePhotos,
	subscribePhotosChanged,
	togglePhotoFavorite,
	type StoredPhoto,
} from './photoStorage';

function makePhoto(overrides: Partial<StoredPhoto> = {}): StoredPhoto {
	return {
		id: 'photo-1',
		url: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
		date: '2026-11-25T10:00:00.000Z',
		type: 'photo',
		source: 'camera',
		isFavorite: false,
		...overrides,
	};
}

describe('photoStorage', () => {
	const listeners = new Map<string, Set<(event?: unknown) => void>>();
	let restoreStorage: (() => void) | null = null;

	beforeEach(() => {
		listeners.clear();
		const fakeWindow = {
			addEventListener: (type: string, cb: (event?: unknown) => void) => {
				let set = listeners.get(type);
				if (!set) {
					set = new Set();
					listeners.set(type, set);
				}
				set.add(cb);
			},
			removeEventListener: (type: string, cb: (event?: unknown) => void) => {
				listeners.get(type)?.delete(cb);
			},
			dispatchEvent: (event: { type: string }) => {
				listeners.get(event.type)?.forEach(cb => cb(event));
				return true;
			},
		};

		({ restore: restoreStorage } = installMemoryStorage({ windowProps: fakeWindow }));
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		restoreStorage?.();
		restoreStorage = null;
		vi.restoreAllMocks();
	});

	it('distinguishes absent storage from valid empty array without seeding mocks', () => {
		expect(loadPhotos()).toEqual({ status: 'absent', photos: [] });

		expect(savePhotos([])).toEqual({ ok: true });
		expect(loadPhotos()).toEqual({ status: 'ok', photos: [], skippedCount: 0 });
	});

	it('preserves corrupted payloads untouched and refuses destructive append', () => {
		globalThis.localStorage.setItem(PHOTO_STORAGE_KEY, '{not-json');
		const loaded = loadPhotos();
		expect(loaded.status).toBe('corrupted');
		expect(loaded.photos).toEqual([]);
		expect(globalThis.localStorage.getItem(PHOTO_STORAGE_KEY)).toBe('{not-json');

		const write = appendPhoto(makePhoto());
		expect(write.ok).toBe(false);
		expect(globalThis.localStorage.getItem(PHOTO_STORAGE_KEY)).toBe('{not-json');
	});

	it('rejects non-array payloads while keeping raw storage intact', () => {
		const raw = JSON.stringify({ photos: [] });
		globalThis.localStorage.setItem(PHOTO_STORAGE_KEY, raw);
		expect(loadPhotos().status).toBe('corrupted');
		expect(globalThis.localStorage.getItem(PHOTO_STORAGE_KEY)).toBe(raw);
	});

	it('normalizes legacy camera records and skips malformed entries', () => {
		globalThis.localStorage.setItem(
			PHOTO_STORAGE_KEY,
			JSON.stringify([
				{
					id: 'legacy-1',
					url: 'data:image/png;base64,abc',
					date: '2026-01-01T00:00:00.000Z',
					type: 'photo',
				},
				{ broken: true },
				null,
			])
		);

		const loaded = loadPhotos();
		expect(loaded.status).toBe('ok');
		if (loaded.status === 'ok') {
			expect(loaded.skippedCount).toBe(2);
			expect(loaded.photos).toEqual([
				{
					id: 'legacy-1',
					url: 'data:image/png;base64,abc',
					date: '2026-01-01T00:00:00.000Z',
					type: 'photo',
					source: 'camera',
					isFavorite: false,
				},
			]);
		}
	});

	it('appends, favorites, deletes, and notifies same-document subscribers', () => {
		let notifications = 0;
		const unsubscribe = subscribePhotosChanged(() => {
			notifications += 1;
		});

		expect(appendPhoto(makePhoto({ id: 'p1' }))).toEqual({ ok: true });
		expect(appendPhoto(makePhoto({ id: 'p2', source: 'import', title: 'sunset.jpg' }))).toEqual({
			ok: true,
		});
		expect(notifications).toBe(2);

		let loaded = loadPhotos();
		expect(loaded.photos.map(p => p.id)).toEqual(['p2', 'p1']);

		expect(togglePhotoFavorite('p1')).toEqual({ ok: true });
		loaded = loadPhotos();
		expect(loaded.photos.find(p => p.id === 'p1')?.isFavorite).toBe(true);
		expect(notifications).toBe(3);

		expect(deletePhoto('p2')).toEqual({ ok: true });
		loaded = loadPhotos();
		expect(loaded.photos.map(p => p.id)).toEqual(['p1']);
		expect(notifications).toBe(4);

		unsubscribe();
		expect(deletePhoto('p1')).toEqual({ ok: true });
		expect(notifications).toBe(4);
	});

	it('reports quota errors cleanly and stays silent on failed saves', () => {
		let notifications = 0;
		const unsubscribe = subscribePhotosChanged(() => {
			notifications += 1;
		});

		vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation(() => {
			throw new DOMException('Quota reached', 'QuotaExceededError');
		});

		const res = appendPhoto(makePhoto());
		expect(res.ok).toBe(false);
		if (!res.ok) {
			expect(res.reason).toBe('quota');
			expect(res.message).toContain('Storage full');
		}
		expect(notifications).toBe(0);
		unsubscribe();
	});

	it('scales oversized dimensions without upscaling small frames', () => {
		expect(computeScaledDimensions(2560, 1440, 1280)).toEqual({ width: 1280, height: 720 });
		expect(computeScaledDimensions(1080, 1920, 1280)).toEqual({ width: 720, height: 1280 });
		expect(computeScaledDimensions(640, 480, 1280)).toEqual({ width: 640, height: 480 });
		expect(computeScaledDimensions(0, 100, 1280)).toEqual({ width: 0, height: 0 });
	});

	it('rejects unsafe photo URLs including SVG data URLs, javascript:, and external origins', () => {
		expect(isSafePhotoUrl('data:image/jpeg;base64,/9j/')).toBe(true);
		expect(isSafePhotoUrl('data:image/webp;base64,UklGRh4AAABXRUJQ')).toBe(true);
		expect(isSafePhotoUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
		expect(isSafePhotoUrl('data:image/gif;base64,R0lGODlh')).toBe(true);
		expect(isSafePhotoUrl('data:image/avif;base64,AAAA')).toBe(true);
		expect(isSafePhotoUrl('data:video/mp4;base64,AAAA')).toBe(true);
		expect(isSafePhotoUrl('blob:https://example.com/123')).toBe(true);
		expect(isSafePhotoUrl('/media/Gallery.webp')).toBe(true);

		expect(isSafePhotoUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
		expect(isSafePhotoUrl('data:image/svg+xml,<svg onload=alert(1)>')).toBe(false);
		expect(isSafePhotoUrl('data:image/png,not-base64')).toBe(false);
		expect(isSafePhotoUrl('javascript:alert(1)')).toBe(false);
		expect(isSafePhotoUrl('https://evil.example/payload.jpg')).toBe(false);
		expect(isSafePhotoUrl('http://evil.example/payload.jpg')).toBe(false);
		expect(isSafePhotoUrl('//evil.example/payload.jpg')).toBe(false);
		expect(isSafePhotoUrl('')).toBe(false);

		expect(isValidStoredPhoto(makePhoto({ url: 'data:image/svg+xml;base64,PHN2Zz4=' }))).toBe(
			false
		);
		expect(isValidStoredPhoto(makePhoto({ url: 'javascript:alert(1)' }))).toBe(false);
		expect(isValidStoredPhoto(makePhoto({ url: 'https://evil.example/x.png' }))).toBe(false);
		expect(isValidStoredPhoto(makePhoto({ url: '/media/photo.webp' }))).toBe(true);

		globalThis.localStorage.setItem(
			PHOTO_STORAGE_KEY,
			JSON.stringify([
				makePhoto({ id: 'svg', url: 'data:image/svg+xml;base64,PHN2Zz4=' }),
				makePhoto({ id: 'xss', url: 'javascript:alert(1)' }),
				makePhoto({ id: 'ext', url: 'https://evil.example/x.png' }),
				makePhoto({ id: 'proto-rel', url: '//evil.example/x.png' }),
				makePhoto({ id: 'safe', url: '/media/ok.webp' }),
			])
		);

		const loaded = loadPhotos();
		expect(loaded.status).toBe('ok');
		if (loaded.status === 'ok') {
			expect(loaded.skippedCount).toBe(4);
			expect(loaded.photos.map(p => p.id)).toEqual(['safe']);
		}
	});
});
