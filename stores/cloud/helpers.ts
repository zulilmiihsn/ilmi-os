import {
	formatIlmiAddress,
	getCloudConfig,
	type CloudMailRecord,
	type CloudMessageRecord,
	type LoungeMessageRecord,
	type MessageReaction,
} from '@/utils/ilmiCloud/protocol';
import { clearPooledInboxChannels, type subscribeCloudRealtime } from '@/utils/ilmiCloud/client';
import { loadConversationsResult } from '@/components/Apps/Messages/conversations';
import { useNotificationsStore } from '@/stores/notifications';
import { useSettingsStore } from '@/stores/settings';
import type {
	CloudDataState,
	CloudRealtimeHandles,
	CloudState,
	CloudStoreGet,
	CloudStoreSet,
	ConnectedIdentityResult,
} from './types';

export const FALLBACK_POLL_MS = 25_000;
export const TYPING_THROTTLE_MS = 2_000;
export const TYPING_EXPIRE_MS = 3_500;

export function getInitialCloudState(): CloudDataState {
	const configured = getCloudConfig() !== null;
	return {
		configured,
		status: configured ? 'idle' : 'unconfigured',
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
	};
}

export function dispatchWindowEvent(name: string, detail?: unknown): void {
	if (typeof window !== 'undefined') {
		window.dispatchEvent(new CustomEvent(name, { detail }));
	}
}

export function getCurrentDisplayName(fallbackHandle: string): string {
	const name = useSettingsStore.getState().userName.trim();
	return name.length > 0 ? name : fallbackHandle;
}

export function maxTimestamp(
	prev: string | undefined,
	items: readonly { createdAt: string }[]
): string | undefined {
	let latest = prev;
	for (const item of items) {
		if (!latest || item.createdAt > latest) {
			latest = item.createdAt;
		}
	}
	return latest;
}

export function notifyIncomingMessages(
	records: readonly CloudMessageRecord[],
	initialSyncDone: boolean
): void {
	if (!initialSyncDone || records.length === 0) return;
	const store = useNotificationsStore.getState();
	const capped = records.slice(-3);
	for (const rec of capped) {
		store.addNotification({
			appId: 'messages',
			appName: 'Messages',
			appIcon: '/media/Message.webp',
			title: formatIlmiAddress(rec.fromHandle) || `@${rec.fromHandle}`,
			message: rec.body.slice(0, 140),
			time: 'now',
			unread: true,
		});
	}
}

export function notifyIncomingMails(
	records: readonly CloudMailRecord[],
	initialSyncDone: boolean
): void {
	if (!initialSyncDone || records.length === 0) return;
	const store = useNotificationsStore.getState();
	const capped = records.slice(-3);
	for (const rec of capped) {
		const sender = rec.fromName.trim() || formatIlmiAddress(rec.fromHandle) || `@${rec.fromHandle}`;
		store.addNotification({
			appId: 'mail',
			appName: 'Mail',
			appIcon: '/media/Mail.webp',
			title: `${sender} — ${rec.subject}`,
			message: rec.body.slice(0, 140),
			time: 'now',
			unread: true,
		});
	}
}

export function collectTrackedMessageIds(loungeMessages: readonly LoungeMessageRecord[]): string[] {
	const ids: string[] = loungeMessages.map(m => `lounge:${m.id}`);
	const loaded = loadConversationsResult();
	if (!loaded.corrupted) {
		for (const c of loaded.conversations) {
			if (!c.id.startsWith('cloud:')) continue;
			for (const m of c.messages) {
				if (m.id.startsWith('cloud:')) ids.push(m.id);
			}
		}
	}
	return ids;
}

export function groupReactions(
	list: readonly MessageReaction[]
): Record<string, MessageReaction[]> {
	const grouped: Record<string, MessageReaction[]> = {};
	for (const item of list) {
		const bucket = grouped[item.messageId];
		if (bucket) bucket.push(item);
		else grouped[item.messageId] = [item];
	}
	return grouped;
}

export function stopRealtimeHandles(handles: CloudRealtimeHandles): void {
	if (handles.activeSub) {
		handles.activeSub.disconnect();
		handles.activeSub = null;
	}
	clearPooledInboxChannels();
	if (handles.pollTimer !== null) {
		clearInterval(handles.pollTimer);
		handles.pollTimer = null;
	}
	for (const timer of handles.typingClearTimers.values()) {
		clearTimeout(timer);
	}
	handles.typingClearTimers.clear();
}

export function trackExpiringHandle(
	timers: Map<string, ReturnType<typeof setTimeout>>,
	timerKey: string,
	field: 'noteEditorsById' | 'typingByThread',
	bucketKey: string,
	fromHandle: string,
	set: CloudStoreSet
): void {
	const existing = timers.get(timerKey);
	if (existing) clearTimeout(existing);

	if (field === 'noteEditorsById') {
		set(prev => {
			const list = prev.noteEditorsById[bucketKey] ?? [];
			if (list.includes(fromHandle)) return prev;
			return {
				noteEditorsById: {
					...prev.noteEditorsById,
					[bucketKey]: [...list, fromHandle],
				},
			};
		});
	} else {
		set(prev => {
			const list = prev.typingByThread[bucketKey] ?? [];
			if (list.includes(fromHandle)) return prev;
			return {
				typingByThread: {
					...prev.typingByThread,
					[bucketKey]: [...list, fromHandle],
				},
			};
		});
	}

	const timer = setTimeout(() => {
		timers.delete(timerKey);
		if (field === 'noteEditorsById') {
			set(prev => {
				const list = prev.noteEditorsById[bucketKey] ?? [];
				return {
					noteEditorsById: {
						...prev.noteEditorsById,
						[bucketKey]: list.filter(h => h !== fromHandle),
					},
				};
			});
		} else {
			set(prev => {
				const list = prev.typingByThread[bucketKey] ?? [];
				return {
					typingByThread: {
						...prev.typingByThread,
						[bucketKey]: list.filter(h => h !== fromHandle),
					},
				};
			});
		}
	}, TYPING_EXPIRE_MS);
	timers.set(timerKey, timer);
}

export async function ensureConnectedIdentity(
	get: () => CloudState,
	unconfiguredError = 'Cloud relay is not configured.'
): Promise<ConnectedIdentityResult> {
	const state = get();
	if (!state.configured) {
		return { ok: false, error: unconfiguredError };
	}
	if (state.status !== 'connected') {
		await get().connect();
	}
	const fresh = get();
	if (!fresh.handle || !fresh.tokenHash) {
		return { ok: false, error: 'Cloud identity not initialized.' };
	}
	return {
		ok: true,
		identity: { handle: fresh.handle, tokenHash: fresh.tokenHash },
		state: fresh,
	};
}

export function buildRealtimeSubscriptionOptions(params: {
	handle: string;
	displayName: string;
	set: CloudStoreSet;
	get: CloudStoreGet;
	realtimeHandles: CloudRealtimeHandles;
}): Parameters<typeof subscribeCloudRealtime>[0] {
	const { handle, displayName, set, get, realtimeHandles } = params;
	return {
		handle,
		displayName,
		onPeersChanged: peers => set({ onlinePeers: peers }),
		onMessagePing: () => {
			void get().syncNow();
		},
		onMailPing: () => {
			void get().syncNow();
		},
		onLoungePing: () => {
			void get().refreshLounge();
		},
		onReactionPing: messageId => {
			void get().refreshReactions(messageId ? [messageId] : undefined);
		},
		onSharedNotesPing: () => {
			void get().refreshSharedNotes();
		},
		onSharedPhotosPing: () => {
			void get().refreshSharedPhotos();
		},
		onMapPinsPing: () => {
			void get().refreshMapPins();
		},
		onLeaderboardPing: () => {
			void get().refreshFlappyLeaderboard();
		},
		onSharedNoteEditing: (noteId, fromHandle) => {
			trackExpiringHandle(
				realtimeHandles.typingClearTimers,
				`note:${noteId}:${fromHandle}`,
				'noteEditorsById',
				noteId,
				fromHandle,
				set
			);
		},
		onSharePlaySync: session => {
			set({ sharePlaySession: session });
		},
		onSharePlayRequest: () => {
			const cur = get();
			if (cur.sharePlayJoined && cur.sharePlaySession) {
				const s = cur.sharePlaySession;
				realtimeHandles.activeSub?.broadcastLobby('shareplay_sync', {
					hostHandle: s.hostHandle,
					hostName: s.hostName,
					track: s.track,
					isPlaying: s.isPlaying,
					position: s.position,
					updatedAt: s.updatedAt,
				});
			}
		},
		onTyping: (threadKey, fromHandle) => {
			trackExpiringHandle(
				realtimeHandles.typingClearTimers,
				`${threadKey}:${fromHandle}`,
				'typingByThread',
				threadKey,
				fromHandle,
				set
			);
		},
		onStatus: connected => {
			set(prev => ({
				status: connected ? 'connected' : prev.status === 'connected' ? 'connecting' : prev.status,
			}));
			if (connected) {
				const cur = get();
				if (cur.sharePlayJoined && cur.handle && !cur.sharePlaySession) {
					realtimeHandles.activeSub?.broadcastLobby('shareplay_request', {
						fromHandle: cur.handle,
					});
				}
			}
		},
	};
}
