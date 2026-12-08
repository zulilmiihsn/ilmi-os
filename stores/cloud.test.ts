import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	CLOUD_IDENTITY_STORAGE_KEY,
	encodeRecoveryKey,
	generateTokenHash,
	saveCloudIdentity,
} from '../utils/ilmiCloud/protocol';
import { installMemoryStorage } from '../utils/testStorage';
import { useCloudStore } from './cloud';

function resetCloudStoreState(): void {
	useCloudStore.setState({
		configured: false,
		status: 'unconfigured',
		handle: '',
		tokenHash: '',
		onlinePeers: [],
		directory: [],
		loungeMessages: [],
		loungeUnread: 0,
		sharedNotes: [],
		noteEditorsById: {},
		sharedPhotos: [],
		mapPins: [],
		flappyLeaderboard: [],
		sharePlayJoined: false,
		sharePlaySession: null,
		reactionsByMessage: {},
		typingByThread: {},
		identityCorrupted: false,
		lastError: null,
	});
}

describe('cloud store', () => {
	const origUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
	const origKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
	let restoreStorage: (() => void) | null = null;

	beforeEach(() => {
		delete process.env.NEXT_PUBLIC_SUPABASE_URL;
		delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
		resetCloudStoreState();
	});

	afterEach(() => {
		restoreStorage?.();
		restoreStorage = null;
		if (origUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
		else process.env.NEXT_PUBLIC_SUPABASE_URL = origUrl;
		if (origKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
		else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = origKey;
		vi.restoreAllMocks();
	});

	it('initializes offline-first with configured=false when Supabase env vars are unset', async () => {
		const { map, restore } = installMemoryStorage();
		restoreStorage = restore;

		vi.resetModules();
		const { useCloudStore: freshStore } = await import('./cloud');
		expect(freshStore.getState().configured).toBe(false);
		expect(freshStore.getState().status).toBe('unconfigured');

		await freshStore.getState().connect();
		const afterConnect = freshStore.getState();
		expect(afterConnect.configured).toBe(false);
		expect(afterConnect.status).toBe('unconfigured');
		expect(afterConnect.identityCorrupted).toBe(false);
		expect(afterConnect.handle.length).toBeGreaterThanOrEqual(2);
		expect(afterConnect.tokenHash).toMatch(/^[0-9a-f]{64}$/);
		expect(map.has(CLOUD_IDENTITY_STORAGE_KEY)).toBe(true);
	});

	it('marks identityCorrupted=true and leaves raw stored payload untouched on corrupt identity', async () => {
		const corruptedRaw = '{corrupt-sync-key-payload';
		const { map, restore } = installMemoryStorage({
			initial: { [CLOUD_IDENTITY_STORAGE_KEY]: corruptedRaw },
		});
		restoreStorage = restore;

		const identity = useCloudStore.getState().initIdentity();
		expect(identity).toBeNull();

		const state = useCloudStore.getState();
		expect(state.identityCorrupted).toBe(true);
		expect(state.handle).toBe('');
		expect(state.tokenHash).toBe('');
		expect(state.lastError).toBeTruthy();
		expect(map.get(CLOUD_IDENTITY_STORAGE_KEY)).toBe(corruptedRaw);

		await useCloudStore.getState().connect();
		expect(useCloudStore.getState().identityCorrupted).toBe(true);
		expect(map.get(CLOUD_IDENTITY_STORAGE_KEY)).toBe(corruptedRaw);
	});

	it('preserves structurally invalid identity envelopes without overwriting with a new Sync Key', () => {
		const invalidEnvelope = JSON.stringify({
			version: 1,
			data: { handle: 'invalid handle!', tokenHash: 'short' },
		});
		const { map, restore } = installMemoryStorage({
			initial: { [CLOUD_IDENTITY_STORAGE_KEY]: invalidEnvelope },
		});
		restoreStorage = restore;

		expect(useCloudStore.getState().initIdentity()).toBeNull();
		expect(useCloudStore.getState().identityCorrupted).toBe(true);
		expect(map.get(CLOUD_IDENTITY_STORAGE_KEY)).toBe(invalidEnvelope);
	});

	it('loads a valid persisted identity cleanly with identityCorrupted=false', () => {
		const { restore } = installMemoryStorage();
		restoreStorage = restore;

		const saved = { handle: 'zul.ilmi', tokenHash: generateTokenHash() };
		expect(saveCloudIdentity(saved)).toBe(true);

		const loaded = useCloudStore.getState().initIdentity();
		expect(loaded).toEqual(saved);

		const state = useCloudStore.getState();
		expect(state.identityCorrupted).toBe(false);
		expect(state.handle).toBe(saved.handle);
		expect(state.tokenHash).toBe(saved.tokenHash);
		expect(state.getRecoveryKey()).toBe(encodeRecoveryKey(saved));
	});

	it('clears transient connection state cleanly on disconnect() without throwing', () => {
		const { restore } = installMemoryStorage();
		restoreStorage = restore;

		useCloudStore.setState({
			configured: false,
			status: 'connected',
			onlinePeers: [{ handle: 'raka', displayName: 'Raka', onlineAt: '2026-12-08T10:00:00.000Z' }],
			typingByThread: { lounge: ['raka'] },
			noteEditorsById: { 'note-1': ['raka'] },
		});

		expect(() => useCloudStore.getState().disconnect()).not.toThrow();
		expect(useCloudStore.getState()).toMatchObject({
			status: 'unconfigured',
			onlinePeers: [],
			typingByThread: {},
			noteEditorsById: {},
		});

		useCloudStore.setState({
			configured: true,
			status: 'connected',
			onlinePeers: [
				{ handle: 'nadia', displayName: 'Nadia', onlineAt: '2026-12-08T10:00:00.000Z' },
			],
			typingByThread: { nadia: ['nadia'] },
			noteEditorsById: { 'note-2': ['nadia'] },
		});

		expect(() => useCloudStore.getState().disconnect()).not.toThrow();
		expect(useCloudStore.getState()).toMatchObject({
			status: 'idle',
			onlinePeers: [],
			typingByThread: {},
			noteEditorsById: {},
		});
	});
});
