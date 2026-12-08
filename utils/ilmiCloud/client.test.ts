import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CloudIdentity } from './protocol';

const rpcMock = vi.fn();
const fromMock = vi.fn();
const removeChannelMock = vi.fn();
const channelSendMock = vi.fn().mockResolvedValue('ok');
const channelSubscribeMock = vi.fn((cb?: (status: string) => void) => {
	cb?.('SUBSCRIBED');
});
const channelMock = vi.fn(() => ({
	subscribe: channelSubscribeMock,
	send: channelSendMock,
	on: vi.fn().mockReturnThis(),
	track: vi.fn().mockResolvedValue('ok'),
	presenceState: vi.fn(() => ({})),
}));
const createClientMock = vi.fn((..._args: unknown[]) => ({
	rpc: rpcMock,
	from: fromMock,
	channel: channelMock,
	removeChannel: removeChannelMock,
}));

vi.mock('@supabase/supabase-js', () => ({
	createClient: (...args: unknown[]) => createClientMock(...args),
}));

import {
	claimCloudHandle,
	clearPooledInboxChannels,
	createCloudSharedNoteRpc,
	deleteCloudMapPinRpc,
	deleteCloudSharedNoteRpc,
	fetchCloudContacts,
	fetchCloudDirectory,
	fetchCloudLeaderboard,
	fetchCloudLoungeMessages,
	fetchCloudMails,
	fetchCloudMapPins,
	fetchCloudMessages,
	fetchCloudProfile,
	fetchCloudReactions,
	fetchCloudSharedNotes,
	fetchCloudSharedPhotos,
	publishCloudSharedPhotoRpc,
	saveCloudContactsRpc,
	sendCloudLoungeMessageRpc,
	sendCloudMailRpc,
	sendCloudMessageRpc,
	sendDmTypingPing,
	submitCloudGameScoreRpc,
	subscribeCloudRealtime,
	toggleCloudReactionRpc,
	updateCloudProfileRpc,
	upsertCloudMapPinRpc,
	verifyCloudAccount,
} from './client';

const IDENTITY: CloudIdentity = {
	handle: 'zulilmi',
	tokenHash: 'a'.repeat(64),
};

const RAW_POSTGRES_ERROR = {
	code: '23505',
	message:
		'ERROR: duplicate key value violates unique constraint "ilmi_profiles_pkey" on relation "public.ilmi_profiles"',
	details: 'Key (handle)=(zulilmi) already exists in pg_catalog.',
};

const VALID_TINY_PNG =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function assertSanitizedError(error: string | undefined): void {
	expect(error).toBeTruthy();
	expect(error).not.toMatch(
		/23505|duplicate key|ilmi_profiles|pg_catalog|relation|ECONNREFUSED|secret-db/i
	);
}

describe('ilmiCloud client', () => {
	const origUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
	const origKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

	beforeEach(() => {
		rpcMock.mockReset();
		fromMock.mockReset();
		removeChannelMock.mockReset();
		channelMock.mockClear();
		channelSendMock.mockClear();
		channelSubscribeMock.mockClear();
		createClientMock.mockClear();
		vi.spyOn(console, 'warn').mockImplementation(() => {});
	});

	afterEach(() => {
		clearPooledInboxChannels();
		if (origUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
		else process.env.NEXT_PUBLIC_SUPABASE_URL = origUrl;
		if (origKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
		else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = origKey;
		vi.restoreAllMocks();
	});

	describe('offline / unconfigured paths', () => {
		beforeEach(() => {
			delete process.env.NEXT_PUBLIC_SUPABASE_URL;
			delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
		});

		it('returns honest unconfigured errors for write RPCs without touching Supabase', async () => {
			expect(await claimCloudHandle(IDENTITY, 'Zul')).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await verifyCloudAccount(IDENTITY)).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await updateCloudProfileRpc(IDENTITY, 'Zul', '')).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await saveCloudContactsRpc(IDENTITY, [])).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await sendCloudMessageRpc(IDENTITY, 'raka', 'Halo')).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await sendCloudMailRpc(IDENTITY, 'Zul', 'raka', 'Subj', 'Body')).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await sendCloudLoungeMessageRpc(IDENTITY, 'Zul', 'Hi lounge')).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await toggleCloudReactionRpc(IDENTITY, 'cloud:1', 'heart')).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await createCloudSharedNoteRpc(IDENTITY, 'Zul', 'Title', 'Body')).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await deleteCloudSharedNoteRpc(IDENTITY, 'note-1')).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await publishCloudSharedPhotoRpc(IDENTITY, 'Zul', VALID_TINY_PNG, 'Hi')).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await upsertCloudMapPinRpc(IDENTITY, 'Zul', 'Jakarta', 'Hi', -6.2, 106.8)).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await deleteCloudMapPinRpc(IDENTITY)).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(await submitCloudGameScoreRpc(IDENTITY, 'Zul', 'flappy', 5, 6000)).toEqual({
				ok: false,
				error: 'Cloud relay is not configured.',
			});
			expect(createClientMock).not.toHaveBeenCalled();
		});

		it('returns safe empty or null values for read queries and realtime subscriptions', async () => {
			expect(await fetchCloudProfile('zulilmi')).toBeNull();
			expect(await fetchCloudContacts(IDENTITY)).toBeNull();
			expect(await fetchCloudMessages(IDENTITY)).toEqual([]);
			expect(await fetchCloudMails(IDENTITY)).toEqual([]);
			expect(await fetchCloudDirectory()).toEqual([]);
			expect(await fetchCloudLoungeMessages()).toEqual([]);
			expect(await fetchCloudReactions(['cloud:1'])).toEqual([]);
			expect(await fetchCloudSharedNotes()).toEqual([]);
			expect(await fetchCloudSharedPhotos()).toEqual([]);
			expect(await fetchCloudMapPins()).toEqual([]);
			expect(await fetchCloudLeaderboard()).toEqual([]);
			expect(
				await subscribeCloudRealtime({
					handle: 'zulilmi',
					displayName: 'Zul',
					onPeersChanged: vi.fn(),
					onMessagePing: vi.fn(),
					onMailPing: vi.fn(),
					onLoungePing: vi.fn(),
					onReactionPing: vi.fn(),
					onSharedNotesPing: vi.fn(),
					onSharedNoteEditing: vi.fn(),
					onSharedPhotosPing: vi.fn(),
					onMapPinsPing: vi.fn(),
					onLeaderboardPing: vi.fn(),
					onSharePlaySync: vi.fn(),
					onSharePlayRequest: vi.fn(),
					onTyping: vi.fn(),
					onStatus: vi.fn(),
				})
			).toBeNull();
		});

		it('validates client-side payload guards before touching the relay', async () => {
			expect(await sendCloudMessageRpc(IDENTITY, 'raka', '   ')).toEqual({
				ok: false,
				error: 'Message cannot be empty.',
			});
			expect(await sendCloudMailRpc(IDENTITY, 'Zul', 'raka', 'Hi', '   ')).toEqual({
				ok: false,
				error: 'Email body cannot be empty.',
			});
			expect(
				await publishCloudSharedPhotoRpc(
					IDENTITY,
					'Zul',
					'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
					'XSS attempt'
				)
			).toEqual({
				ok: false,
				error: 'Photo is too large or unsupported format.',
			});
			expect(await submitCloudGameScoreRpc(IDENTITY, 'Zul', 'flappy', 50, 100)).toEqual({
				ok: false,
				error: 'Score did not pass validation.',
			});
		});
	});

	describe('configured Supabase RPC error sanitization & rejection handling', () => {
		beforeEach(() => {
			process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://mock.supabase.co';
			process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'mock-anon-key';
		});

		it('never leaks raw Postgres errors to callers across write RPCs', async () => {
			rpcMock.mockResolvedValue({ data: null, error: RAW_POSTGRES_ERROR });

			const claimRes = await claimCloudHandle(IDENTITY, 'Zul');
			expect(claimRes.ok).toBe(false);
			assertSanitizedError(claimRes.error);

			const verifyRes = await verifyCloudAccount(IDENTITY);
			expect(verifyRes.ok).toBe(false);
			assertSanitizedError(verifyRes.error);

			const profileRes = await updateCloudProfileRpc(IDENTITY, 'Zul', '');
			expect(profileRes.ok).toBe(false);
			assertSanitizedError(profileRes.error);

			const msgRes = await sendCloudMessageRpc(IDENTITY, 'raka', 'Hello');
			expect(msgRes.ok).toBe(false);
			assertSanitizedError(msgRes.error);

			const mailRes = await sendCloudMailRpc(IDENTITY, 'Zul', 'raka', 'Subject', 'Hello mail');
			expect(mailRes.ok).toBe(false);
			assertSanitizedError(mailRes.error);

			const noteRes = await createCloudSharedNoteRpc(IDENTITY, 'Zul', 'Note', 'Body');
			expect(noteRes.ok).toBe(false);
			assertSanitizedError(noteRes.error);

			const delNoteRes = await deleteCloudSharedNoteRpc(IDENTITY, 'note-1');
			expect(delNoteRes.ok).toBe(false);
			assertSanitizedError(delNoteRes.error);

			const pinRes = await upsertCloudMapPinRpc(IDENTITY, 'Zul', 'Samarinda', 'Hi', -0.5, 117.15);
			expect(pinRes.ok).toBe(false);
			assertSanitizedError(pinRes.error);
		});

		it('catches rejected RPC and query promises cleanly without exposing raw network errors', async () => {
			const networkErr = new Error('ECONNREFUSED secret-db.internal:5432');
			rpcMock.mockRejectedValue(networkErr);
			fromMock.mockImplementation(() => {
				throw networkErr;
			});

			const claimRes = await claimCloudHandle(IDENTITY, 'Zul');
			expect(claimRes.ok).toBe(false);
			assertSanitizedError(claimRes.error);

			const verifyRes = await verifyCloudAccount(IDENTITY);
			expect(verifyRes.ok).toBe(false);
			assertSanitizedError(verifyRes.error);

			const msgRes = await sendCloudMessageRpc(IDENTITY, 'raka', 'Ping');
			expect(msgRes.ok).toBe(false);
			assertSanitizedError(msgRes.error);

			expect(await fetchCloudMessages(IDENTITY)).toEqual([]);
			expect(await fetchCloudMails(IDENTITY)).toEqual([]);
			expect(await fetchCloudProfile('zulilmi')).toBeNull();
			expect(await fetchCloudDirectory()).toEqual([]);
		});

		it('distinguishes taken handles and invalid Sync Keys cleanly', async () => {
			rpcMock.mockResolvedValueOnce({ data: false, error: null });
			const takenRes = await claimCloudHandle(IDENTITY, 'Zul');
			expect(takenRes).toEqual({
				ok: false,
				taken: true,
				error: '@zulilmi is already claimed by another user.',
			});

			rpcMock.mockResolvedValueOnce({ data: false, error: null });
			const badKeyRes = await verifyCloudAccount(IDENTITY);
			expect(badKeyRes).toEqual({
				ok: false,
				error: 'Invalid Sync Key or account does not exist.',
			});

			rpcMock.mockResolvedValueOnce({ data: true, error: null });
			expect(await claimCloudHandle(IDENTITY, 'Zul')).toEqual({ ok: true });
		});

		it('sanitizes outbound avatars, message bodies, and map coordinates before calling RPCs', async () => {
			rpcMock.mockResolvedValueOnce({ data: true, error: null });
			const profRes = await updateCloudProfileRpc(
				IDENTITY,
				'  Zul Ilmi  ',
				'data:image/svg+xml;base64,PHN2Zz4='
			);
			expect(profRes).toEqual({ ok: true });
			expect(rpcMock).toHaveBeenLastCalledWith('ilmi_update_profile', {
				p_handle: 'zulilmi',
				p_token_hash: IDENTITY.tokenHash,
				p_display_name: 'Zul Ilmi',
				p_avatar_url: '',
			});

			rpcMock.mockResolvedValueOnce({
				data: {
					id: 'msg-1',
					from_handle: 'zulilmi',
					to_handle: 'raka',
					body: 'hello world',
					created_at: '2026-12-08T10:00:00.000Z',
				},
				error: null,
			});
			const msgRes = await sendCloudMessageRpc(IDENTITY, 'raka', '  hello\u0000 world  ');
			expect(msgRes).toEqual({
				ok: true,
				record: {
					id: 'msg-1',
					fromHandle: 'zulilmi',
					toHandle: 'raka',
					body: 'hello world',
					createdAt: '2026-12-08T10:00:00.000Z',
				},
			});
			expect(rpcMock).toHaveBeenLastCalledWith('ilmi_send_message', {
				p_from_handle: 'zulilmi',
				p_token_hash: IDENTITY.tokenHash,
				p_to_handle: 'raka',
				p_body: 'hello world',
			});

			rpcMock.mockResolvedValueOnce({
				data: {
					owner_handle: 'zulilmi',
					owner_name: 'Zul',
					city_label: 'Samarinda',
					note: 'Halo',
					lat: -85,
					lon: 117.15,
					updated_at: '2026-12-08T10:00:00.000Z',
				},
				error: null,
			});
			const pinRes = await upsertCloudMapPinRpc(
				IDENTITY,
				'Zul',
				'Samarinda',
				'Halo',
				-99.999,
				117.1536
			);
			expect(pinRes.ok).toBe(true);
			expect(rpcMock).toHaveBeenLastCalledWith('ilmi_upsert_map_pin', {
				p_handle: 'zulilmi',
				p_name: 'Zul',
				p_token_hash: IDENTITY.tokenHash,
				p_city_label: 'Samarinda',
				p_note: 'Halo',
				p_lat: -85,
				p_lon: 117.15,
			});
		});

		it('strips unsafe SVG avatar data URLs returned by fetchCloudProfile', async () => {
			fromMock.mockReturnValueOnce({
				select: () => ({
					eq: () => ({
						maybeSingle: async () => ({
							data: {
								display_name: 'Zul',
								avatar_url: 'data:image/svg+xml;base64,PHN2Zz4=',
							},
							error: null,
						}),
					}),
				}),
			});

			expect(await fetchCloudProfile('zulilmi')).toEqual({
				displayName: 'Zul',
				avatarUrl: '',
			});
		});

		it('reuses a pooled Supabase channel across repeated DM typing pings and cleans up on disconnect', async () => {
			await sendDmTypingPing('raka', 'zulilmi');
			await sendDmTypingPing('raka', 'zulilmi');

			expect(channelMock).toHaveBeenCalledTimes(1);
			expect(channelMock).toHaveBeenCalledWith('ilmi:inbox:raka');
			expect(channelSendMock).toHaveBeenCalledTimes(2);
			expect(channelSendMock).toHaveBeenLastCalledWith({
				type: 'broadcast',
				event: 'dm_typing',
				payload: { fromHandle: 'zulilmi' },
			});
			expect(removeChannelMock).not.toHaveBeenCalled();

			const sub = await subscribeCloudRealtime({
				handle: 'zulilmi',
				displayName: 'Zul',
				onPeersChanged: vi.fn(),
				onMessagePing: vi.fn(),
				onMailPing: vi.fn(),
				onLoungePing: vi.fn(),
				onReactionPing: vi.fn(),
				onSharedNotesPing: vi.fn(),
				onSharedNoteEditing: vi.fn(),
				onSharedPhotosPing: vi.fn(),
				onMapPinsPing: vi.fn(),
				onLeaderboardPing: vi.fn(),
				onSharePlaySync: vi.fn(),
				onSharePlayRequest: vi.fn(),
				onTyping: vi.fn(),
				onStatus: vi.fn(),
			});
			expect(sub).not.toBeNull();
			sub?.disconnect();

			// Lobby + own inbox + pooled DM typing channel all cleaned up on disconnect
			expect(removeChannelMock).toHaveBeenCalledTimes(3);

			// Subsequent typing ping after disconnect allocates a fresh pooled channel
			channelMock.mockClear();
			await sendDmTypingPing('raka', 'zulilmi');
			expect(channelMock).toHaveBeenCalledTimes(1);
			expect(channelMock).toHaveBeenCalledWith('ilmi:inbox:raka');
		});
	});
});
