import { applyOptimisticReaction, type TapbackKind } from '@/utils/ilmiCloud/protocol';
import {
	fetchCloudLoungeMessages,
	fetchCloudReactions,
	sendCloudLoungeMessageRpc,
	sendCloudMailRpc,
	sendCloudMessageRpc,
	sendDmTypingPing,
	toggleCloudReactionRpc,
} from '@/utils/ilmiCloud/client';
import {
	loadConversationsResult,
	mergeCloudMessages,
	saveConversations,
} from '@/components/Apps/Messages/conversations';
import {
	CLOUD_MESSAGES_EVENT,
	MAIL_COMPOSE_EVENT,
	MESSAGES_DM_EVENT,
	type CloudMessagingActions,
	type CloudRuntimeContext,
	type CloudStoreGet,
	type CloudStoreSet,
} from './types';
import {
	TYPING_THROTTLE_MS,
	collectTrackedMessageIds,
	dispatchWindowEvent,
	ensureConnectedIdentity,
	getCurrentDisplayName,
	groupReactions,
} from './helpers';

export function createMessagingActions(
	set: CloudStoreSet,
	get: CloudStoreGet,
	ctx: CloudRuntimeContext
): CloudMessagingActions {
	return {
		// --- Direct Messages & Mail ---

		sendMessage: async (toHandle: string, body: string) => {
			const guard = await ensureConnectedIdentity(
				get,
				'Live @ilmi.os messaging is unavailable because cloud sync is not configured.'
			);
			if (!guard.ok) return guard;

			const res = await sendCloudMessageRpc(guard.identity, toHandle, body);
			if (!res.ok || !res.record) {
				return { ok: false, error: res.error ?? 'Could not deliver message.' };
			}

			const loaded = loadConversationsResult();
			if (!loaded.corrupted) {
				const merged = mergeCloudMessages(
					loaded.conversations,
					[res.record],
					guard.identity.handle
				);
				if (merged.changed) {
					if (saveConversations(merged.conversations)) {
						dispatchWindowEvent(CLOUD_MESSAGES_EVENT);
					} else {
						set({ lastError: 'Message sent, but could not save to local browser storage.' });
					}
				}
			}
			return { ok: true, record: res.record };
		},

		sendMail: async (toHandle: string, subject: string, body: string) => {
			const guard = await ensureConnectedIdentity(
				get,
				'Live @ilmi.os mail is unavailable because cloud sync is not configured.'
			);
			if (!guard.ok) return guard;

			const res = await sendCloudMailRpc(
				guard.identity,
				getCurrentDisplayName(guard.identity.handle),
				toHandle,
				subject,
				body
			);
			if (!res.ok || !res.record) {
				return { ok: false, error: res.error ?? 'Could not deliver email.' };
			}

			if (toHandle.toLowerCase() === guard.identity.handle.toLowerCase()) {
				void get().syncNow();
			}
			return { ok: true, record: res.record };
		},

		sendTyping: target => {
			const state = get();
			if (!state.configured || state.status !== 'connected' || !state.handle) return;
			const key = target.kind === 'lounge' ? 'lounge' : `dm:${target.toHandle}`;
			const now = Date.now();
			if (now - (ctx.lastTypingSentAt.get(key) ?? 0) < TYPING_THROTTLE_MS) return;
			ctx.lastTypingSentAt.set(key, now);

			if (target.kind === 'lounge') {
				ctx.getActiveSub()?.broadcastLobby('lounge_typing', { fromHandle: state.handle });
			} else {
				void sendDmTypingPing(target.toHandle, state.handle);
			}
		},

		openMailTo: address => {
			ctx.setPendingMailComposeTo(address);
			dispatchWindowEvent('ilmi:open-app', 'mail');
			dispatchWindowEvent(MAIL_COMPOSE_EVENT, address);
		},

		openMessagesTo: address => {
			ctx.setPendingMessagesDmTo(address);
			dispatchWindowEvent('ilmi:open-app', 'messages');
			dispatchWindowEvent(MESSAGES_DM_EVENT, address);
		},

		// --- Lounge & Reactions ---

		markLoungeRead: () => {
			if (get().loungeUnread !== 0) {
				set({ loungeUnread: 0 });
			}
		},

		refreshLounge: async () => {
			if (!get().configured) return;
			const prevIds = new Set(get().loungeMessages.map(m => m.id));
			const hadPrev = prevIds.size > 0;
			const me = get().handle.toLowerCase();
			const records = await fetchCloudLoungeMessages(80);
			const newlyArrived = hadPrev
				? records.filter(r => !prevIds.has(r.id) && r.fromHandle.toLowerCase() !== me)
				: [];
			set(prev => ({
				loungeMessages: records,
				loungeUnread: prev.loungeUnread + newlyArrived.length,
			}));
			if (records.length > 0) {
				void get().refreshReactions(records.map(r => `lounge:${r.id}`));
			}
		},

		sendLoungeMessage: async (body: string) => {
			const guard = await ensureConnectedIdentity(
				get,
				'Public iLmi Lounge is unavailable because cloud sync is not configured.'
			);
			if (!guard.ok) return guard;

			const res = await sendCloudLoungeMessageRpc(
				guard.identity,
				getCurrentDisplayName(guard.identity.handle),
				body
			);
			if (!res.ok || !res.record) {
				return { ok: false, error: res.error ?? 'Could not post to iLmi Lounge.' };
			}

			const record = res.record;
			set(prev => ({
				loungeMessages: prev.loungeMessages.some(m => m.id === record.id)
					? prev.loungeMessages
					: [...prev.loungeMessages, record],
			}));
			ctx.getActiveSub()?.broadcastLobby('lounge_ping', { id: record.id });
			return { ok: true, record };
		},

		refreshReactions: async (explicitIds?: readonly string[]) => {
			if (!get().configured) return;
			const ids = explicitIds ?? collectTrackedMessageIds(get().loungeMessages);
			if (ids.length === 0) return;
			const rows = await fetchCloudReactions(ids);
			if (explicitIds) {
				set(prev => {
					const next = { ...prev.reactionsByMessage };
					for (const id of explicitIds) {
						next[id] = [];
					}
					for (const r of rows) {
						const arr = next[r.messageId] ?? [];
						arr.push(r);
						next[r.messageId] = arr;
					}
					return { reactionsByMessage: next };
				});
			} else {
				set({ reactionsByMessage: groupReactions(rows) });
			}
		},

		toggleReaction: async (messageId: string, reaction: TapbackKind, targetPeerHandle?: string) => {
			const guard = await ensureConnectedIdentity(
				get,
				'Reactions are unavailable because cloud sync is not configured.'
			);
			if (!guard.ok) return guard;

			const { identity, state: fresh } = guard;
			const me = identity.handle.toLowerCase();
			const prevMyReaction =
				(fresh.reactionsByMessage[messageId] ?? []).find(r => r.fromHandle.toLowerCase() === me) ??
				null;

			set(prev => {
				const currentForMsg = prev.reactionsByMessage[messageId] ?? [];
				const optimistic = applyOptimisticReaction(
					currentForMsg,
					messageId,
					identity.handle,
					reaction
				);
				return {
					reactionsByMessage: { ...prev.reactionsByMessage, [messageId]: optimistic },
				};
			});

			const res = await toggleCloudReactionRpc(identity, messageId, reaction, targetPeerHandle);
			if (!res.ok) {
				set(prev => {
					const currentForMsg = prev.reactionsByMessage[messageId] ?? [];
					const withoutMe = currentForMsg.filter(r => r.fromHandle.toLowerCase() !== me);
					const restored = prevMyReaction ? [...withoutMe, prevMyReaction] : withoutMe;
					return {
						reactionsByMessage: { ...prev.reactionsByMessage, [messageId]: restored },
					};
				});
				return res;
			}
			if (messageId.startsWith('lounge:')) {
				ctx.getActiveSub()?.broadcastLobby('reaction_ping', { messageId });
			}
			return { ok: true };
		},
	};
}
