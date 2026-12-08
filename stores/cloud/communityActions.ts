import {
	sortLeaderboardEntries,
	sortSharedNotes,
	type SharePlaySession,
	type SharePlayTrack,
} from '@/utils/ilmiCloud/protocol';
import {
	createCloudSharedNoteRpc,
	deleteCloudMapPinRpc,
	deleteCloudSharedNoteRpc,
	deleteCloudSharedPhotoRpc,
	fetchCloudLeaderboard,
	fetchCloudMapPins,
	fetchCloudSharedNotes,
	fetchCloudSharedPhotos,
	publishCloudSharedPhotoRpc,
	submitCloudGameScoreRpc,
	toggleCloudSharedPhotoLikeRpc,
	updateCloudSharedNoteRpc,
	upsertCloudMapPinRpc,
} from '@/utils/ilmiCloud/client';
import type {
	CloudCommunityActions,
	CloudRuntimeContext,
	CloudStoreGet,
	CloudStoreSet,
} from './types';
import { TYPING_THROTTLE_MS, ensureConnectedIdentity, getCurrentDisplayName } from './helpers';

export function createCommunityActions(
	set: CloudStoreSet,
	get: CloudStoreGet,
	ctx: CloudRuntimeContext
): CloudCommunityActions {
	return {
		// --- Shared Notes ---

		refreshSharedNotes: async () => {
			if (!get().configured) return;
			const records = await fetchCloudSharedNotes(40);
			set({ sharedNotes: sortSharedNotes(records) });
		},

		createSharedNote: async (title: string, content: string) => {
			const guard = await ensureConnectedIdentity(
				get,
				'Shared Notes are unavailable because cloud sync is not configured.'
			);
			if (!guard.ok) return guard;

			const res = await createCloudSharedNoteRpc(
				guard.identity,
				getCurrentDisplayName(guard.identity.handle),
				title,
				content
			);
			if (!res.ok || !res.record) {
				return { ok: false, error: res.error ?? 'Could not create shared note.' };
			}
			const created = res.record;
			set(prev => ({
				sharedNotes: sortSharedNotes([
					created,
					...prev.sharedNotes.filter(n => n.id !== created.id),
				]),
			}));
			ctx.getActiveSub()?.broadcastLobby('shared_notes_ping', { id: created.id });
			return { ok: true, record: created };
		},

		updateSharedNote: async (id: string, title: string, content: string) => {
			const guard = await ensureConnectedIdentity(
				get,
				'Shared Notes are unavailable because cloud sync is not configured.'
			);
			if (!guard.ok) return guard;

			const res = await updateCloudSharedNoteRpc(
				guard.identity,
				getCurrentDisplayName(guard.identity.handle),
				id,
				title,
				content
			);
			if (!res.ok || !res.record) {
				return { ok: false, error: res.error ?? 'Could not save shared note.' };
			}
			const updated = res.record;
			set(prev => ({
				sharedNotes: sortSharedNotes(
					prev.sharedNotes.map(n => (n.id === updated.id ? updated : n))
				),
			}));
			ctx.getActiveSub()?.broadcastLobby('shared_notes_ping', { id: updated.id });
			return { ok: true, record: updated };
		},

		deleteSharedNote: async (id: string) => {
			const guard = await ensureConnectedIdentity(get);
			if (!guard.ok) return guard;

			const res = await deleteCloudSharedNoteRpc(guard.identity, id);
			if (!res.ok) return res;
			set(prev => ({
				sharedNotes: prev.sharedNotes.filter(n => n.id !== id),
			}));
			ctx.getActiveSub()?.broadcastLobby('shared_notes_ping', { id });
			return { ok: true };
		},

		broadcastSharedNoteEditing: (noteId: string) => {
			const state = get();
			if (!state.configured || state.status !== 'connected' || !state.handle) return;
			const key = `note:${noteId}`;
			const now = Date.now();
			if (now - (ctx.lastTypingSentAt.get(key) ?? 0) < TYPING_THROTTLE_MS) return;
			ctx.lastTypingSentAt.set(key, now);
			ctx.getActiveSub()?.broadcastLobby('shared_note_editing', {
				noteId,
				fromHandle: state.handle,
			});
		},

		// --- Shared Photos ---

		refreshSharedPhotos: async () => {
			if (!get().configured) return;
			const photos = await fetchCloudSharedPhotos(30);
			set({ sharedPhotos: photos });
		},

		publishSharedPhoto: async (imageData: string, caption: string) => {
			const guard = await ensureConnectedIdentity(
				get,
				'Shared Photo Wall is unavailable because cloud sync is not configured.'
			);
			if (!guard.ok) return guard;

			const res = await publishCloudSharedPhotoRpc(
				guard.identity,
				getCurrentDisplayName(guard.identity.handle),
				imageData,
				caption
			);
			if (!res.ok || !res.record) {
				return { ok: false, error: res.error ?? 'Could not share photo.' };
			}
			const created = res.record;
			set(prev => ({
				sharedPhotos: [created, ...prev.sharedPhotos.filter(p => p.id !== created.id)],
			}));
			ctx.getActiveSub()?.broadcastLobby('shared_photos_ping', { id: created.id });
			return { ok: true, record: created };
		},

		toggleSharedPhotoLike: async (photoId: string) => {
			const guard = await ensureConnectedIdentity(get);
			if (!guard.ok) return guard;

			const { identity, state: fresh } = guard;
			const me = identity.handle.toLowerCase();
			const targetPhoto = fresh.sharedPhotos.find(p => p.id === photoId);
			const prevLikedHandle = targetPhoto?.likes.find(h => h.toLowerCase() === me) ?? null;
			set(prev => ({
				sharedPhotos: prev.sharedPhotos.map(p => {
					if (p.id !== photoId) return p;
					const hasLiked = p.likes.some(h => h.toLowerCase() === me);
					return {
						...p,
						likes: hasLiked
							? p.likes.filter(h => h.toLowerCase() !== me)
							: [...p.likes, identity.handle],
					};
				}),
			}));
			const res = await toggleCloudSharedPhotoLikeRpc(identity, photoId);
			if (!res.ok) {
				set(prev => ({
					sharedPhotos: prev.sharedPhotos.map(p => {
						if (p.id !== photoId) return p;
						const withoutMe = p.likes.filter(h => h.toLowerCase() !== me);
						return {
							...p,
							likes: prevLikedHandle ? [...withoutMe, prevLikedHandle] : withoutMe,
						};
					}),
				}));
				return { ok: false, error: res.error };
			}
			ctx.getActiveSub()?.broadcastLobby('shared_photos_ping', { id: photoId });
			return { ok: true };
		},

		deleteSharedPhoto: async (photoId: string) => {
			const guard = await ensureConnectedIdentity(get);
			if (!guard.ok) return guard;

			const res = await deleteCloudSharedPhotoRpc(guard.identity, photoId);
			if (!res.ok) return res;
			set(prev => ({
				sharedPhotos: prev.sharedPhotos.filter(p => p.id !== photoId),
			}));
			ctx.getActiveSub()?.broadcastLobby('shared_photos_ping', { id: photoId });
			return { ok: true };
		},

		// --- Visitor Map Pins ---

		refreshMapPins: async () => {
			if (!get().configured) return;
			const pins = await fetchCloudMapPins(60);
			set({ mapPins: pins });
		},

		checkInMapPin: async (cityLabel: string, note: string, lat: number, lon: number) => {
			const guard = await ensureConnectedIdentity(
				get,
				'Visitor Map Check-In is unavailable because cloud sync is not configured.'
			);
			if (!guard.ok) return guard;

			const res = await upsertCloudMapPinRpc(
				guard.identity,
				getCurrentDisplayName(guard.identity.handle),
				cityLabel,
				note,
				lat,
				lon
			);
			if (!res.ok || !res.pin) {
				return { ok: false, error: res.error ?? 'Could not drop pin.' };
			}
			const pin = res.pin;
			set(prev => ({
				mapPins: [pin, ...prev.mapPins.filter(p => p.ownerHandle !== pin.ownerHandle)],
			}));
			ctx.getActiveSub()?.broadcastLobby('map_pins_ping', { handle: pin.ownerHandle });
			return { ok: true, pin };
		},

		removeMyMapPin: async () => {
			const state = get();
			if (!state.configured || !state.handle || !state.tokenHash) {
				return { ok: false, error: 'Cloud relay is not configured.' };
			}
			const res = await deleteCloudMapPinRpc({ handle: state.handle, tokenHash: state.tokenHash });
			if (!res.ok) return res;
			const me = state.handle.toLowerCase();
			set(prev => ({
				mapPins: prev.mapPins.filter(p => p.ownerHandle.toLowerCase() !== me),
			}));
			ctx.getActiveSub()?.broadcastLobby('map_pins_ping', { handle: state.handle });
			return { ok: true };
		},

		// --- Flappy Leaderboard ---

		refreshFlappyLeaderboard: async () => {
			if (!get().configured) return;
			const entries = await fetchCloudLeaderboard('flappy', 25);
			set({ flappyLeaderboard: sortLeaderboardEntries(entries) });
		},

		submitFlappyScore: async (score: number, durationMs: number) => {
			const guard = await ensureConnectedIdentity(get, 'Offline — score saved locally.');
			if (!guard.ok) return guard;

			const { identity, state: fresh } = guard;
			const prevEntry = fresh.flappyLeaderboard.find(
				e => e.ownerHandle.toLowerCase() === identity.handle.toLowerCase()
			);
			const prevBest = prevEntry?.bestScore ?? 0;
			const res = await submitCloudGameScoreRpc(
				identity,
				getCurrentDisplayName(identity.handle),
				'flappy',
				score,
				durationMs
			);
			if (!res.ok || !res.entry) {
				return { ok: false, error: res.error ?? 'Could not save score.' };
			}
			const entry = res.entry;
			const isNewBest = entry.bestScore > prevBest;
			set(prev => ({
				flappyLeaderboard: sortLeaderboardEntries([
					entry,
					...prev.flappyLeaderboard.filter(e => e.ownerHandle !== entry.ownerHandle),
				]).slice(0, 25),
			}));
			if (isNewBest) {
				ctx.getActiveSub()?.broadcastLobby('leaderboard_ping', {
					handle: entry.ownerHandle,
					score: entry.bestScore,
				});
			}
			return { ok: true, entry, isNewBest };
		},

		// --- SharePlay ---

		joinSharePlay: () => {
			const state = get();
			if (!state.configured) {
				return {
					ok: false,
					error: 'Live SharePlay is unavailable because cloud sync is not configured.',
				};
			}
			set({ sharePlayJoined: true });
			const requestSync = () => {
				const latest = get();
				const activeSub = ctx.getActiveSub();
				if (latest.sharePlayJoined && latest.handle && activeSub) {
					activeSub.broadcastLobby('shareplay_request', { fromHandle: latest.handle });
				}
			};
			if (state.status === 'connected' && ctx.getActiveSub()) {
				requestSync();
			} else {
				void (async () => {
					await get().connect();
					requestSync();
				})();
			}
			return { ok: true };
		},

		leaveSharePlay: () => {
			set({ sharePlayJoined: false });
		},

		publishSharePlay: (track: SharePlayTrack, isPlaying: boolean, position: number) => {
			const state = get();
			if (!state.configured || !state.sharePlayJoined || !state.handle) return;
			const session: SharePlaySession = {
				hostHandle: state.handle,
				hostName: getCurrentDisplayName(state.handle),
				track,
				isPlaying,
				position,
				updatedAt: Date.now(),
			};
			set({ sharePlaySession: session });
			ctx.getActiveSub()?.broadcastLobby('shareplay_sync', {
				hostHandle: session.hostHandle,
				hostName: session.hostName,
				track: session.track,
				isPlaying: session.isPlaying,
				position: session.position,
				updatedAt: session.updatedAt,
			});
		},
	};
}
