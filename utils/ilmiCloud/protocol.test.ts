import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	CLOUD_IDENTITY_STORAGE_KEY,
	ClientRateLimiter,
	MAX_MAIL_BODY,
	MAX_MAIL_SUBJECT,
	MAX_MESSAGE_BODY,
	MAX_SHARED_NOTE_CONTENT,
	MAX_SHARED_NOTE_TITLE,
	applyOptimisticReaction,
	buildDirectoryUsers,
	computeSyncedPosition,
	decodeRecoveryKey,
	encodeRecoveryKey,
	formatIlmiAddress,
	fuzzMapCoord,
	generateDefaultHandle,
	generateTokenHash,
	getCloudConfig,
	isIlmiAddress,
	isPlausibleFlappyScore,
	isSafeAvatarDataUrl,
	isSafeHttpsUrl,
	isTapbackKind,
	isValidCloudIdentity,
	isValidHandle,
	loadCloudIdentity,
	loadCloudIdentityResult,
	normalizeHandle,
	parseIlmiAddress,
	parseSharePlaySession,
	sanitizeCityLabel,
	sanitizeMailBody,
	sanitizeMailSubject,
	sanitizeMapPinNote,
	sanitizeMessageBody,
	sanitizeSharedNoteContent,
	sanitizeSharedNoteTitle,
	sortLeaderboardEntries,
	saveCloudIdentity,
	sortSharedNotes,
} from './protocol';

function mockBrowserStorage() {
	const store = new Map<string, string>();
	vi.stubGlobal('window', {
		localStorage: {
			getItem: (key: string) => store.get(key) ?? null,
			setItem: (key: string, value: string) => store.set(key, value),
			removeItem: (key: string) => store.delete(key),
			clear: () => store.clear(),
		},
	});
	return store;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('ilmiCloud protocol', () => {
	it('normalizes, validates, and formats @ilmi.os handles cleanly', () => {
		expect(normalizeHandle('  @Zul.Ilmi@ilmi.os ')).toBe('zul.ilmi');
		expect(normalizeHandle('Raka!@#_01')).toBe('raka_01');
		expect(isValidHandle('zulilmi')).toBe(true);
		expect(isValidHandle('a')).toBe(false);
		expect(isValidHandle('-badstart')).toBe(false);
		expect(formatIlmiAddress('ZulIlmi')).toBe('zulilmi@ilmi.os');
		expect(formatIlmiAddress('!')).toBe('');
	});

	it('distinguishes @ilmi.os addresses from local contacts and external emails', () => {
		expect(parseIlmiAddress('nadia@ilmi.os')).toBe('nadia');
		expect(parseIlmiAddress('Nadia Putri <nadia@ilmi.os>')).toBe('nadia');
		expect(parseIlmiAddress('@nadia')).toBe('nadia');
		expect(isIlmiAddress('NADIA@ILMI.OS')).toBe(true);
		expect(parseIlmiAddress('nadia@gmail.com')).toBeNull();
		expect(parseIlmiAddress('Nadia <nadia@gmail.com>')).toBeNull();
		expect(parseIlmiAddress('Ilham')).toBeNull();
		expect(parseIlmiAddress('+62 812 5550 1234')).toBeNull();
		expect(parseIlmiAddress('@x')).toBeNull();
	});

	it('generates valid default handles and 64-hex SHA-256 token hashes', () => {
		const handle = generateDefaultHandle('Zul Ilmi!');
		expect(isValidHandle(handle)).toBe(true);
		const hash = generateTokenHash();
		expect(hash).toMatch(/^[0-9a-f]{64}$/);
	});

	it('sanitizes control chars and bounds message & mail payloads', () => {
		expect(sanitizeMessageBody('  hello\u0000world  ')).toBe('helloworld');
		expect(sanitizeMessageBody('a'.repeat(3000)).length).toBe(MAX_MESSAGE_BODY);
		expect(sanitizeMailSubject('Line 1\nLine 2')).toBe('Line 1 Line 2');
		expect(sanitizeMailSubject('   ')).toBe('(No Subject)');
		expect(sanitizeMailSubject('s'.repeat(300)).length).toBe(MAX_MAIL_SUBJECT);
		expect(sanitizeMailBody('b'.repeat(9500)).length).toBe(MAX_MAIL_BODY);
	});

	it('accepts only https or localhost Supabase URLs', () => {
		expect(getCloudConfig('https://abc.supabase.co/', 'anon-key')).toEqual({
			url: 'https://abc.supabase.co',
			anonKey: 'anon-key',
		});
		expect(getCloudConfig('http://localhost:54321', 'local-key')).toEqual({
			url: 'http://localhost:54321',
			anonKey: 'local-key',
		});
		expect(getCloudConfig('http://evil.example', 'key')).toBeNull();
		expect(getCloudConfig('javascript:alert(1)', 'key')).toBeNull();
		expect(getCloudConfig('', '')).toBeNull();
	});

	it('persists and validates cloud identities cleanly without crashing on corrupt payloads', () => {
		const store = mockBrowserStorage();
		expect(loadCloudIdentityResult()).toEqual({ status: 'absent', identity: null });
		expect(loadCloudIdentity()).toBeNull();

		const identity = { handle: 'zulilmi', tokenHash: generateTokenHash() };
		expect(saveCloudIdentity(identity)).toBe(true);
		expect(loadCloudIdentityResult()).toEqual({ status: 'ok', identity });
		expect(loadCloudIdentity()).toEqual(identity);

		expect(saveCloudIdentity({ handle: 'x', tokenHash: 'bad' })).toBe(false);
		expect(isValidCloudIdentity({ handle: 'zulilmi', tokenHash: 'short' })).toBe(false);

		store.set(CLOUD_IDENTITY_STORAGE_KEY, '{"broken":true}');
		expect(loadCloudIdentityResult()).toEqual({ status: 'invalid', identity: null });
		expect(loadCloudIdentity()).toBeNull();

		store.set(CLOUD_IDENTITY_STORAGE_KEY, '{not-json');
		expect(loadCloudIdentityResult()).toEqual({ status: 'invalid', identity: null });

		vi.stubGlobal('window', {
			localStorage: {
				getItem: () => {
					throw new DOMException('Denied', 'SecurityError');
				},
			},
		});
		expect(loadCloudIdentityResult()).toEqual({ status: 'unavailable', identity: null });

		vi.stubGlobal('window', undefined);
		expect(loadCloudIdentityResult()).toEqual({ status: 'unavailable', identity: null });
	});

	it('validates HTTPS URLs strictly via URL parsing', () => {
		expect(isSafeHttpsUrl('https://audio.example.com/preview.m4a')).toBe(true);
		expect(isSafeHttpsUrl('https://')).toBe(false);
		expect(isSafeHttpsUrl('https://bad host/path')).toBe(false);
		expect(isSafeHttpsUrl('http://example.com/preview.m4a')).toBe(false);
		expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
		expect(isSafeHttpsUrl(`https://example.com/${'a'.repeat(1024)}`)).toBe(false);
		expect(isSafeHttpsUrl(null)).toBe(false);
	});

	it('enforces sliding-window client rate limits', () => {
		const limiter = new ClientRateLimiter(2, 1000);
		expect(limiter.tryConsume(1000)).toBe(true);
		expect(limiter.tryConsume(1200)).toBe(true);
		expect(limiter.tryConsume(1500)).toBe(false);
		expect(limiter.tryConsume(2001)).toBe(true);
	});

	it('merges online peers and recent profiles with online first and self excluded', () => {
		const list = buildDirectoryUsers(
			[
				{ handle: 'raka', displayName: 'Raka', onlineAt: '2026-12-07T06:00:00.000Z' },
				{ handle: 'me', displayName: 'Me', onlineAt: '2026-12-07T06:00:00.000Z' },
			],
			[
				{ handle: 'nadia', displayName: 'Nadia', lastSeenAt: '2026-12-07T05:50:00.000Z' },
				{ handle: 'raka', displayName: 'Raka Full', lastSeenAt: '2026-12-07T05:55:00.000Z' },
				{ handle: 'budi', displayName: 'Budi', lastSeenAt: '2026-12-07T05:59:00.000Z' },
				{ handle: 'me', displayName: 'Me', lastSeenAt: '2026-12-07T06:00:00.000Z' },
			],
			'me'
		);
		expect(list.map(u => ({ handle: u.handle, online: u.online }))).toEqual([
			{ handle: 'raka', online: true },
			{ handle: 'budi', online: false },
			{ handle: 'nadia', online: false },
		]);
	});

	it('validates tapback kinds and toggles optimistic reactions cleanly', () => {
		expect(isTapbackKind('heart')).toBe(true);
		expect(isTapbackKind('rocket')).toBe(false);

		const added = applyOptimisticReaction([], 'cloud:1', 'zul', 'heart');
		expect(added).toEqual([{ messageId: 'cloud:1', fromHandle: 'zul', reaction: 'heart' }]);

		const switched = applyOptimisticReaction(added, 'cloud:1', 'zul', 'haha');
		expect(switched).toEqual([{ messageId: 'cloud:1', fromHandle: 'zul', reaction: 'haha' }]);

		const removed = applyOptimisticReaction(switched, 'cloud:1', 'zul', 'haha');
		expect(removed).toEqual([]);
	});

	it('sanitizes and sorts shared notes with pinned notes first', () => {
		expect(sanitizeSharedNoteTitle('Line1\nLine2\u0000')).toBe('Line1 Line2');
		expect(sanitizeSharedNoteTitle('t'.repeat(200)).length).toBe(MAX_SHARED_NOTE_TITLE);
		expect(sanitizeSharedNoteContent('c'.repeat(25000)).length).toBe(MAX_SHARED_NOTE_CONTENT);

		const sorted = sortSharedNotes([
			{
				id: 'note-1',
				title: 'Older',
				content: '',
				ownerHandle: 'a',
				updatedByHandle: 'a',
				updatedByName: 'A',
				isPinned: false,
				createdAt: '2026-12-07T01:00:00.000Z',
				updatedAt: '2026-12-07T01:00:00.000Z',
			},
			{
				id: 'guestbook',
				title: 'Guestbook',
				content: '',
				ownerHandle: 'ilmi',
				updatedByHandle: 'ilmi',
				updatedByName: 'iLmi',
				isPinned: true,
				createdAt: '2026-12-07T00:00:00.000Z',
				updatedAt: '2026-12-07T00:00:00.000Z',
			},
			{
				id: 'note-2',
				title: 'Newer',
				content: '',
				ownerHandle: 'b',
				updatedByHandle: 'b',
				updatedByName: 'B',
				isPinned: false,
				createdAt: '2026-12-07T02:00:00.000Z',
				updatedAt: '2026-12-07T02:00:00.000Z',
			},
		]);
		expect(sorted.map(n => n.id)).toEqual(['guestbook', 'note-2', 'note-1']);
	});

	it('validates SharePlay sessions and rejects unsafe audio URLs', () => {
		const valid = parseSharePlaySession({
			hostHandle: 'raka',
			hostName: 'Raka',
			isPlaying: true,
			position: 12,
			updatedAt: 10_000,
			track: {
				id: 'itunes-1',
				title: 'Midnight',
				artist: 'Neon',
				durationSec: 30,
				seed: 7,
				hue: ['#fa2d48', '#5e5ce6'],
				source: 'itunes',
				audioUrl: 'https://audio.example.com/preview.m4a',
				artworkUrl: 'https://img.example.com/cover.jpg',
			},
		});
		expect(valid).not.toBeNull();
		if (!valid) return;
		expect(computeSyncedPosition(valid, 15_000)).toBe(17);
		expect(computeSyncedPosition({ ...valid, isPlaying: false }, 25_000)).toBe(12);

		const unsafe = parseSharePlaySession({
			...valid,
			track: { ...valid.track, audioUrl: 'javascript:alert(1)' },
		});
		expect(unsafe?.track.audioUrl).toBeUndefined();
		expect(parseSharePlaySession({ hostHandle: '!' })).toBeNull();
	});

	it('encodes and decodes portable Sync Keys including dotted handles', () => {
		const identity = { handle: 'zul.ilmi', tokenHash: generateTokenHash() };
		const key = encodeRecoveryKey(identity);
		expect(key).toBe(`ilmi1.zul.ilmi.${identity.tokenHash}`);
		expect(decodeRecoveryKey(`  ${key} \n`)).toEqual(identity);
		expect(decodeRecoveryKey('ilmi1.x.short')).toBeNull();
		expect(decodeRecoveryKey('invalid-format')).toBeNull();
	});

	it('validates safe avatar data URLs and rejects SVG/script payloads', () => {
		expect(isSafeAvatarDataUrl('')).toBe(true);
		expect(isSafeAvatarDataUrl('data:image/webp;base64,UklGRh4AAABXRUJQ')).toBe(true);
		expect(isSafeAvatarDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
		expect(isSafeAvatarDataUrl('javascript:alert(1)')).toBe(false);
		expect(isSafeAvatarDataUrl('data:image/png;base64,' + 'A'.repeat(50_000))).toBe(false);
	});

	it('fuzzes map coordinates to city precision and sanitizes check-in labels', () => {
		expect(fuzzMapCoord(-0.502218)).toBe(-0.5);
		expect(fuzzMapCoord(117.153642)).toBe(117.15);
		expect(sanitizeCityLabel('  Samarinda\nCity  ')).toBe('Samarinda City');
		expect(sanitizeCityLabel('   ')).toBe('Earth');
		expect(sanitizeMapPinNote('Halo\u0000dari sini!').length).toBe(14);
	});

	it('validates flappy scores and sorts leaderboard entries deterministically', () => {
		expect(isPlausibleFlappyScore(1, 900)).toBe(true);
		expect(isPlausibleFlappyScore(10, 12_000)).toBe(true);
		expect(isPlausibleFlappyScore(0, 5_000)).toBe(false);
		expect(isPlausibleFlappyScore(10, 500)).toBe(false);
		expect(isPlausibleFlappyScore(1200, 999_999)).toBe(false);

		const sorted = sortLeaderboardEntries([
			{
				gameId: 'flappy',
				ownerHandle: 'late',
				ownerName: 'Late',
				bestScore: 20,
				plays: 2,
				updatedAt: '2026-12-07T02:00:00.000Z',
			},
			{
				gameId: 'flappy',
				ownerHandle: 'champ',
				ownerName: 'Champ',
				bestScore: 42,
				plays: 5,
				updatedAt: '2026-12-07T03:00:00.000Z',
			},
			{
				gameId: 'flappy',
				ownerHandle: 'early',
				ownerName: 'Early',
				bestScore: 20,
				plays: 1,
				updatedAt: '2026-12-07T01:00:00.000Z',
			},
		]);
		expect(sorted.map(e => e.ownerHandle)).toEqual(['champ', 'early', 'late']);
	});
});
