import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { parseSharePlaySession, type OnlinePeer, type SharePlaySession } from './protocol';
import { getSupabaseClient, normalizeDisplayName } from './supabase';

export interface CloudSubscriptionHandle {
	disconnect: () => void;
	broadcastLobby: (event: string, payload: Record<string, unknown>) => void;
	updatePresence: (displayName: string) => void;
}

interface PooledInboxChannel {
	client: SupabaseClient;
	channel: RealtimeChannel;
	ready: Promise<boolean>;
	lastUsedAt: number;
}

const MAX_POOLED_INBOX_CHANNELS = 16;
const INBOX_SUBSCRIBE_TIMEOUT_MS = 1500;
const pooledInboxChannels = new Map<string, PooledInboxChannel>();

function evictPooledChannel(key: string): void {
	const existing = pooledInboxChannels.get(key);
	if (!existing) return;
	pooledInboxChannels.delete(key);
	void existing.client.removeChannel(existing.channel);
}

function getOrCreatePooledInboxChannel(
	client: SupabaseClient,
	toHandle: string
): PooledInboxChannel {
	const key = toHandle.toLowerCase();
	const existing = pooledInboxChannels.get(key);
	if (existing && existing.client === client) {
		existing.lastUsedAt = Date.now();
		return existing;
	}
	if (existing) {
		evictPooledChannel(key);
	}

	if (pooledInboxChannels.size >= MAX_POOLED_INBOX_CHANNELS) {
		let oldestKey: string | null = null;
		let oldestTime = Infinity;
		for (const [candidateKey, candidate] of pooledInboxChannels.entries()) {
			if (candidate.lastUsedAt < oldestTime) {
				oldestTime = candidate.lastUsedAt;
				oldestKey = candidateKey;
			}
		}
		if (oldestKey !== null) {
			evictPooledChannel(oldestKey);
		}
	}

	const channel = client.channel(`ilmi:inbox:${toHandle}`);
	const entry: PooledInboxChannel = {
		client,
		channel,
		ready: Promise.resolve(false),
		lastUsedAt: Date.now(),
	};
	pooledInboxChannels.set(key, entry);

	entry.ready = new Promise<boolean>(resolve => {
		let settled = false;
		const finish = (ok: boolean) => {
			if (settled) return;
			settled = true;
			clearTimeout(timeout);
			if (!ok && pooledInboxChannels.get(key) === entry) {
				pooledInboxChannels.delete(key);
				void client.removeChannel(channel);
			}
			resolve(ok);
		};

		const timeout = setTimeout(() => finish(false), INBOX_SUBSCRIBE_TIMEOUT_MS);
		channel.subscribe(status => {
			if (status === 'SUBSCRIBED') {
				finish(true);
			} else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
				finish(false);
			}
		});
	});

	return entry;
}

export function clearPooledInboxChannels(): void {
	for (const entry of pooledInboxChannels.values()) {
		void entry.client.removeChannel(entry.channel);
	}
	pooledInboxChannels.clear();
}

export async function pingRecipientInbox(
	client: SupabaseClient,
	toHandle: string,
	event: 'new_message' | 'new_mail' | 'dm_typing' | 'reaction_ping',
	payload: Record<string, unknown> = { ts: Date.now() }
): Promise<void> {
	const key = toHandle.toLowerCase();
	const pooled = pooledInboxChannels.get(key);
	if (pooled && pooled.client === client) {
		pooled.lastUsedAt = Date.now();
		try {
			const isReady = await pooled.ready;
			if (isReady) {
				await pooled.channel.send({ type: 'broadcast', event, payload });
			}
		} catch {
			if (pooledInboxChannels.get(key) === pooled) {
				evictPooledChannel(key);
			}
		}
		return;
	}

	const channel = client.channel(`ilmi:inbox:${toHandle}`);
	try {
		await new Promise<void>(resolve => {
			const timeout = setTimeout(resolve, INBOX_SUBSCRIBE_TIMEOUT_MS);
			channel.subscribe(status => {
				if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
					clearTimeout(timeout);
					resolve();
				}
			});
		});
		await channel.send({
			type: 'broadcast',
			event,
			payload,
		});
	} catch {
		// Best-effort instant wake-up; recipient still receives via periodic/startup sync.
	} finally {
		void client.removeChannel(channel);
	}
}

export async function sendDmTypingPing(toHandle: string, fromHandle: string): Promise<void> {
	if (!toHandle || toHandle.toLowerCase() === fromHandle.toLowerCase()) return;
	const client = await getSupabaseClient();
	if (!client) return;

	const key = toHandle.toLowerCase();
	const entry = getOrCreatePooledInboxChannel(client, toHandle);
	try {
		const isReady = await entry.ready;
		if (!isReady) return;
		await entry.channel.send({
			type: 'broadcast',
			event: 'dm_typing',
			payload: { fromHandle },
		});
	} catch {
		if (pooledInboxChannels.get(key) === entry) {
			evictPooledChannel(key);
		}
	}
}

export async function subscribeCloudRealtime(options: {
	handle: string;
	displayName: string;
	onPeersChanged: (peers: OnlinePeer[]) => void;
	onMessagePing: () => void;
	onMailPing: () => void;
	onLoungePing: () => void;
	onReactionPing: (messageId?: string) => void;
	onSharedNotesPing: () => void;
	onSharedNoteEditing: (noteId: string, fromHandle: string) => void;
	onSharedPhotosPing: () => void;
	onMapPinsPing: () => void;
	onLeaderboardPing: () => void;
	onSharePlaySync: (session: SharePlaySession) => void;
	onSharePlayRequest: () => void;
	onTyping: (threadKey: string, fromHandle: string) => void;
	onStatus: (connected: boolean) => void;
}): Promise<CloudSubscriptionHandle | null> {
	const client = await getSupabaseClient();
	if (!client) return null;

	const channels: RealtimeChannel[] = [];

	const lobby = client.channel('ilmi:lobby', {
		config: { presence: { key: options.handle } },
	});
	lobby.on('presence', { event: 'sync' }, () => {
		const state = lobby.presenceState<Record<string, unknown>>();
		const peers: OnlinePeer[] = [];
		for (const [key, metas] of Object.entries(state)) {
			if (key === options.handle) continue;
			const first = Array.isArray(metas) ? metas[0] : undefined;
			const displayName =
				first && typeof first.displayName === 'string' && first.displayName.trim().length > 0
					? first.displayName.trim()
					: key;
			const onlineAt =
				first && typeof first.onlineAt === 'string' ? first.onlineAt : new Date().toISOString();
			peers.push({ handle: key, displayName, onlineAt });
		}
		peers.sort((a, b) => a.handle.localeCompare(b.handle));
		options.onPeersChanged(peers);
	});
	lobby
		.on('broadcast', { event: 'lounge_ping' }, () => {
			options.onLoungePing();
		})
		.on('broadcast', { event: 'lounge_typing' }, msg => {
			const payload = msg.payload as Record<string, unknown> | undefined;
			const from = typeof payload?.fromHandle === 'string' ? payload.fromHandle : '';
			if (from && from !== options.handle) {
				options.onTyping('lounge', from);
			}
		})
		.on('broadcast', { event: 'reaction_ping' }, msg => {
			const payload = msg.payload as Record<string, unknown> | undefined;
			const messageId = typeof payload?.messageId === 'string' ? payload.messageId : undefined;
			options.onReactionPing(messageId);
		})
		.on('broadcast', { event: 'shared_notes_ping' }, () => {
			options.onSharedNotesPing();
		})
		.on('broadcast', { event: 'shared_photos_ping' }, () => {
			options.onSharedPhotosPing();
		})
		.on('broadcast', { event: 'map_pins_ping' }, () => {
			options.onMapPinsPing();
		})
		.on('broadcast', { event: 'leaderboard_ping' }, () => {
			options.onLeaderboardPing();
		})
		.on('broadcast', { event: 'shared_note_editing' }, msg => {
			const payload = msg.payload as Record<string, unknown> | undefined;
			const noteId = typeof payload?.noteId === 'string' ? payload.noteId : '';
			const from = typeof payload?.fromHandle === 'string' ? payload.fromHandle : '';
			if (noteId && from && from !== options.handle) {
				options.onSharedNoteEditing(noteId, from);
			}
		})
		.on('broadcast', { event: 'shareplay_sync' }, msg => {
			const parsed = parseSharePlaySession(msg.payload);
			if (parsed && parsed.hostHandle !== options.handle) {
				options.onSharePlaySync(parsed);
			}
		})
		.on('broadcast', { event: 'shareplay_request' }, msg => {
			const payload = msg.payload as Record<string, unknown> | undefined;
			const from = typeof payload?.fromHandle === 'string' ? payload.fromHandle : '';
			if (from && from !== options.handle) {
				options.onSharePlayRequest();
			}
		});
	lobby.subscribe(status => {
		if (status === 'SUBSCRIBED') {
			options.onStatus(true);
			void lobby.track({
				handle: options.handle,
				displayName: options.displayName,
				onlineAt: new Date().toISOString(),
			});
		} else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
			options.onStatus(false);
		}
	});
	channels.push(lobby);

	const inbox = client.channel(`ilmi:inbox:${options.handle}`);
	inbox
		.on('broadcast', { event: 'new_message' }, () => {
			options.onMessagePing();
		})
		.on('broadcast', { event: 'new_mail' }, () => {
			options.onMailPing();
		})
		.on('broadcast', { event: 'dm_typing' }, msg => {
			const payload = msg.payload as Record<string, unknown> | undefined;
			const from = typeof payload?.fromHandle === 'string' ? payload.fromHandle : '';
			if (from && from !== options.handle) {
				options.onTyping(from, from);
			}
		})
		.on('broadcast', { event: 'reaction_ping' }, msg => {
			const payload = msg.payload as Record<string, unknown> | undefined;
			const messageId = typeof payload?.messageId === 'string' ? payload.messageId : undefined;
			options.onReactionPing(messageId);
		})
		.subscribe();
	channels.push(inbox);

	return {
		disconnect: () => {
			for (const ch of channels) {
				void client.removeChannel(ch);
			}
			clearPooledInboxChannels();
		},
		broadcastLobby: (event, payload) => {
			void lobby.send({ type: 'broadcast', event, payload });
		},
		updatePresence: displayName => {
			void lobby.track({
				handle: options.handle,
				displayName: normalizeDisplayName(displayName, options.handle),
				onlineAt: new Date().toISOString(),
			});
		},
	};
}
