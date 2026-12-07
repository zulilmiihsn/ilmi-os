import { create } from 'zustand';
import {
	applyOptimisticReaction,
	formatIlmiAddress,
	generateDefaultHandle,
	generateTokenHash,
	getCloudConfig,
	isValidHandle,
	loadCloudIdentity,
	normalizeHandle,
	saveCloudIdentity,
	sortSharedNotes,
	type CloudDirectoryProfile,
	type CloudIdentity,
	type CloudMailRecord,
	type CloudMessageRecord,
	type LoungeMessageRecord,
	type MessageReaction,
	type OnlinePeer,
	type SharedNoteRecord,
	type TapbackKind,
} from '../utils/ilmiCloud/protocol';
import {
	claimCloudHandle,
	createCloudSharedNoteRpc,
	deleteCloudSharedNoteRpc,
	fetchCloudDirectory,
	fetchCloudLoungeMessages,
	fetchCloudMails,
	fetchCloudMessages,
	fetchCloudReactions,
	fetchCloudSharedNotes,
	sendCloudLoungeMessageRpc,
	sendCloudMailRpc,
	sendCloudMessageRpc,
	sendDmTypingPing,
	subscribeCloudRealtime,
	toggleCloudReactionRpc,
	updateCloudSharedNoteRpc,
	type CloudSubscriptionHandle,
} from '../utils/ilmiCloud/client';
import {
	loadConversationsResult,
	mergeCloudMessages,
	saveConversations,
} from '../components/Apps/Messages/conversations';
import { loadEmailsResult, mergeCloudMails, saveEmails } from '../components/Apps/Mail/utils';
import { useNotificationsStore } from './notifications';
import { useSettingsStore } from './settings';

export const CLOUD_MESSAGES_EVENT = 'ilmi:cloud-messages-updated';
export const CLOUD_MAILS_EVENT = 'ilmi:cloud-mails-updated';
export const MAIL_COMPOSE_EVENT = 'ilmi:mail-compose-to';

export type CloudStatus = 'unconfigured' | 'idle' | 'connecting' | 'connected' | 'error';

interface CloudState {
	configured: boolean;
	status: CloudStatus;
	handle: string;
	tokenHash: string;
	onlinePeers: OnlinePeer[];
	directory: CloudDirectoryProfile[];
	loungeMessages: LoungeMessageRecord[];
	loungeUnread: number;
	sharedNotes: SharedNoteRecord[];
	noteEditorsById: Record<string, string[]>;
	reactionsByMessage: Record<string, MessageReaction[]>;
	typingByThread: Record<string, string[]>;
	lastError: string | null;
	initIdentity: () => CloudIdentity;
	connect: () => Promise<void>;
	disconnect: () => void;
	changeHandle: (rawHandle: string) => Promise<{ ok: boolean; error?: string }>;
	syncNow: () => Promise<void>;
	refreshLounge: () => Promise<void>;
	refreshSharedNotes: () => Promise<void>;
	refreshDirectory: () => Promise<void>;
	refreshReactions: (messageIds?: readonly string[]) => Promise<void>;
	markLoungeRead: () => void;
	createSharedNote: (
		title: string,
		content: string
	) => Promise<{ ok: boolean; record?: SharedNoteRecord; error?: string }>;
	updateSharedNote: (
		id: string,
		title: string,
		content: string
	) => Promise<{ ok: boolean; record?: SharedNoteRecord; error?: string }>;
	deleteSharedNote: (id: string) => Promise<{ ok: boolean; error?: string }>;
	broadcastSharedNoteEditing: (noteId: string) => void;
	sendMessage: (
		toHandle: string,
		body: string
	) => Promise<{ ok: boolean; record?: CloudMessageRecord; error?: string }>;
	sendLoungeMessage: (
		body: string
	) => Promise<{ ok: boolean; record?: LoungeMessageRecord; error?: string }>;
	sendMail: (
		toHandle: string,
		subject: string,
		body: string
	) => Promise<{ ok: boolean; record?: CloudMailRecord; error?: string }>;
	toggleReaction: (
		messageId: string,
		reaction: TapbackKind,
		targetPeerHandle?: string
	) => Promise<{ ok: boolean; error?: string }>;
	sendTyping: (target: { kind: 'lounge' } | { kind: 'dm'; toHandle: string }) => void;
	openMailTo: (address: string) => void;
}

const FALLBACK_POLL_MS = 25_000;
const TYPING_THROTTLE_MS = 2_000;
const TYPING_EXPIRE_MS = 3_500;

let activeSub: CloudSubscriptionHandle | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let syncInFlight: Promise<void> | null = null;
let lastMsgWatermark: string | undefined;
let lastMailWatermark: string | undefined;
let initialSyncDone = false;
let pendingMailComposeTo: string | null = null;
const lastTypingSentAt = new Map<string, number>();
const typingClearTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function consumePendingMailComposeTo(): string | null {
	const value = pendingMailComposeTo;
	pendingMailComposeTo = null;
	return value;
}

function dispatchWindowEvent(name: string, detail?: unknown): void {
	if (typeof window !== 'undefined') {
		window.dispatchEvent(new CustomEvent(name, { detail }));
	}
}

function getCurrentDisplayName(fallbackHandle: string): string {
	const name = useSettingsStore.getState().userName.trim();
	return name.length > 0 ? name : fallbackHandle;
}

function maxTimestamp(prev: string | undefined, items: readonly { createdAt: string }[]): string | undefined {
	let latest = prev;
	for (const item of items) {
		if (!latest || item.createdAt > latest) {
			latest = item.createdAt;
		}
	}
	return latest;
}

function notifyIncomingMessages(records: readonly CloudMessageRecord[]): void {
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

function notifyIncomingMails(records: readonly CloudMailRecord[]): void {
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

function collectTrackedMessageIds(loungeMessages: readonly LoungeMessageRecord[]): string[] {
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

function groupReactions(list: readonly MessageReaction[]): Record<string, MessageReaction[]> {
	const grouped: Record<string, MessageReaction[]> = {};
	for (const item of list) {
		const bucket = grouped[item.messageId];
		if (bucket) bucket.push(item);
		else grouped[item.messageId] = [item];
	}
	return grouped;
}

function stopRealtimeHandles(): void {
	if (activeSub) {
		activeSub.disconnect();
		activeSub = null;
	}
	if (pollTimer !== null) {
		clearInterval(pollTimer);
		pollTimer = null;
	}
	for (const timer of typingClearTimers.values()) {
		clearTimeout(timer);
	}
	typingClearTimers.clear();
}

export const useCloudStore = create<CloudState>((set, get) => ({
	configured: getCloudConfig() !== null,
	status: getCloudConfig() !== null ? 'idle' : 'unconfigured',
	handle: '',
	tokenHash: '',
	onlinePeers: [],
	directory: [],
	loungeMessages: [],
	loungeUnread: 0,
	sharedNotes: [],
	noteEditorsById: {},
	reactionsByMessage: {},
	typingByThread: {},
	lastError: null,

	initIdentity: () => {
		const current = get();
		if (current.handle && current.tokenHash) {
			return { handle: current.handle, tokenHash: current.tokenHash };
		}
		const stored = loadCloudIdentity();
		if (stored) {
			set({ handle: stored.handle, tokenHash: stored.tokenHash });
			return stored;
		}
		const fresh: CloudIdentity = {
			handle: generateDefaultHandle(useSettingsStore.getState().userName),
			tokenHash: generateTokenHash(),
		};
		saveCloudIdentity(fresh);
		set({ handle: fresh.handle, tokenHash: fresh.tokenHash });
		return fresh;
	},

	disconnect: () => {
		stopRealtimeHandles();
		set(state => ({
			status: state.configured ? 'idle' : 'unconfigured',
			onlinePeers: [],
			typingByThread: {},
			noteEditorsById: {},
		}));
	},

	markLoungeRead: () => {
		if (get().loungeUnread !== 0) {
			set({ loungeUnread: 0 });
		}
	},

	refreshSharedNotes: async () => {
		if (!get().configured) return;
		const records = await fetchCloudSharedNotes(40);
		set({ sharedNotes: sortSharedNotes(records) });
	},

	refreshDirectory: async () => {
		if (!get().configured) return;
		const profiles = await fetchCloudDirectory();
		set({ directory: profiles });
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

	syncNow: async () => {
		const state = get();
		if (!state.configured || !state.handle || !state.tokenHash) return;
		if (syncInFlight) return syncInFlight;

		const identity: CloudIdentity = { handle: state.handle, tokenHash: state.tokenHash };
		syncInFlight = (async () => {
			const [msgRecords, mailRecords, loungeRecords, dirProfiles, sharedNoteRecords] =
				await Promise.all([
					fetchCloudMessages(identity, lastMsgWatermark),
					fetchCloudMails(identity, lastMailWatermark),
					fetchCloudLoungeMessages(80),
					fetchCloudDirectory(),
					fetchCloudSharedNotes(40),
				]);

			if (msgRecords.length > 0) {
				lastMsgWatermark = maxTimestamp(lastMsgWatermark, msgRecords);
				const loaded = loadConversationsResult();
				if (!loaded.corrupted) {
					const merged = mergeCloudMessages(loaded.conversations, msgRecords, identity.handle);
					if (merged.changed) {
						saveConversations(merged.conversations);
						dispatchWindowEvent(CLOUD_MESSAGES_EVENT);
						notifyIncomingMessages(merged.newIncoming);
					}
				}
			}

			if (mailRecords.length > 0) {
				lastMailWatermark = maxTimestamp(lastMailWatermark, mailRecords);
				const loaded = loadEmailsResult();
				if (loaded.status !== 'invalid') {
					const merged = mergeCloudMails(loaded.emails, mailRecords);
					if (merged.changed) {
						saveEmails(merged.emails);
						dispatchWindowEvent(CLOUD_MAILS_EVENT);
						notifyIncomingMails(merged.newIncoming);
					}
				}
			}

			const prevLoungeIds = new Set(get().loungeMessages.map(m => m.id));
			const newLoungeCount =
				initialSyncDone && prevLoungeIds.size > 0
					? loungeRecords.filter(
							r => !prevLoungeIds.has(r.id) && r.fromHandle.toLowerCase() !== identity.handle
						).length
					: 0;

			set(prev => ({
				directory: dirProfiles,
				loungeMessages: loungeRecords,
				loungeUnread: prev.loungeUnread + newLoungeCount,
				sharedNotes: sortSharedNotes(sharedNoteRecords),
			}));

			const trackedIds = collectTrackedMessageIds(loungeRecords);
			if (trackedIds.length > 0) {
				const reactionRows = await fetchCloudReactions(trackedIds);
				set({ reactionsByMessage: groupReactions(reactionRows) });
			}

			initialSyncDone = true;
		})().finally(() => {
			syncInFlight = null;
		});

		return syncInFlight;
	},

	connect: async () => {
		const configured = getCloudConfig() !== null;
		let identity = get().initIdentity();
		if (!configured) {
			set({ configured: false, status: 'unconfigured', lastError: null });
			return;
		}
		if (activeSub || get().status === 'connecting') return;

		set({ configured: true, status: 'connecting', lastError: null });

		const displayName = getCurrentDisplayName(identity.handle);
		let claim = await claimCloudHandle(identity, displayName);
		if (!claim.ok && claim.taken) {
			const retryIdentity: CloudIdentity = {
				handle: generateDefaultHandle(displayName),
				tokenHash: identity.tokenHash,
			};
			claim = await claimCloudHandle(retryIdentity, displayName);
			if (claim.ok) {
				identity = retryIdentity;
				saveCloudIdentity(identity);
				set({ handle: identity.handle });
			}
		}

		if (!claim.ok) {
			set({ status: 'error', lastError: claim.error ?? 'Could not connect to iLmi Cloud.' });
			return;
		}

		const sub = await subscribeCloudRealtime({
			handle: identity.handle,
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
			onSharedNoteEditing: (noteId, fromHandle) => {
				const timerKey = `note:${noteId}:${fromHandle}`;
				const existing = typingClearTimers.get(timerKey);
				if (existing) clearTimeout(existing);

				set(prev => {
					const list = prev.noteEditorsById[noteId] ?? [];
					if (list.includes(fromHandle)) return prev;
					return {
						noteEditorsById: {
							...prev.noteEditorsById,
							[noteId]: [...list, fromHandle],
						},
					};
				});

				const timer = setTimeout(() => {
					typingClearTimers.delete(timerKey);
					set(prev => {
						const list = prev.noteEditorsById[noteId] ?? [];
						return {
							noteEditorsById: {
								...prev.noteEditorsById,
								[noteId]: list.filter(h => h !== fromHandle),
							},
						};
					});
				}, TYPING_EXPIRE_MS);
				typingClearTimers.set(timerKey, timer);
			},
			onTyping: (threadKey, fromHandle) => {
				const timerKey = `${threadKey}:${fromHandle}`;
				const existing = typingClearTimers.get(timerKey);
				if (existing) clearTimeout(existing);

				set(prev => {
					const list = prev.typingByThread[threadKey] ?? [];
					if (list.includes(fromHandle)) return prev;
					return {
						typingByThread: {
							...prev.typingByThread,
							[threadKey]: [...list, fromHandle],
						},
					};
				});

				const timer = setTimeout(() => {
					typingClearTimers.delete(timerKey);
					set(prev => {
						const list = prev.typingByThread[threadKey] ?? [];
						const filtered = list.filter(h => h !== fromHandle);
						return {
							typingByThread: {
								...prev.typingByThread,
								[threadKey]: filtered,
							},
						};
					});
				}, TYPING_EXPIRE_MS);
				typingClearTimers.set(timerKey, timer);
			},
			onStatus: connected => {
				set(prev => ({
					status: connected ? 'connected' : prev.status === 'connected' ? 'connecting' : prev.status,
				}));
			},
		});

		if (!sub) {
			set({ status: 'error', lastError: 'Could not subscribe to realtime relay.' });
			return;
		}

		activeSub = sub;
		set({ status: 'connected', lastError: null });
		await get().syncNow();

		if (pollTimer === null) {
			pollTimer = setInterval(() => {
				void get().syncNow();
			}, FALLBACK_POLL_MS);
		}
	},

	changeHandle: async (rawHandle: string) => {
		const normalized = normalizeHandle(rawHandle);
		if (!isValidHandle(normalized)) {
			return {
				ok: false,
				error: 'Use 2–24 lowercase letters, digits, dots, hyphens, or underscores.',
			};
		}

		const current = get().initIdentity();
		if (normalized === current.handle) {
			return { ok: true };
		}

		const nextIdentity: CloudIdentity = {
			handle: normalized,
			tokenHash: current.tokenHash,
		};

		if (get().configured) {
			const claim = await claimCloudHandle(nextIdentity, getCurrentDisplayName(normalized));
			if (!claim.ok) {
				return { ok: false, error: claim.error ?? 'Could not claim handle.' };
			}
		}

		if (!saveCloudIdentity(nextIdentity)) {
			return { ok: false, error: 'Could not save handle to browser storage.' };
		}

		lastMsgWatermark = undefined;
		lastMailWatermark = undefined;
		initialSyncDone = false;
		set({ handle: normalized, lastError: null });

		if (get().configured) {
			get().disconnect();
			await get().connect();
		}
		return { ok: true };
	},

	sendMessage: async (toHandle: string, body: string) => {
		const state = get();
		if (!state.configured) {
			return { ok: false, error: 'Live @ilmi.os messaging requires Supabase keys in .env.local.' };
		}
		if (state.status !== 'connected') {
			await get().connect();
		}
		const fresh = get();
		if (!fresh.handle || !fresh.tokenHash) {
			return { ok: false, error: 'Cloud identity not initialized.' };
		}

		const res = await sendCloudMessageRpc(
			{ handle: fresh.handle, tokenHash: fresh.tokenHash },
			toHandle,
			body
		);
		if (!res.ok || !res.record) {
			return { ok: false, error: res.error ?? 'Could not deliver message.' };
		}

		const loaded = loadConversationsResult();
		if (!loaded.corrupted) {
			const merged = mergeCloudMessages(loaded.conversations, [res.record], fresh.handle);
			if (merged.changed) {
				saveConversations(merged.conversations);
				dispatchWindowEvent(CLOUD_MESSAGES_EVENT);
			}
		}
		return { ok: true, record: res.record };
	},

	sendLoungeMessage: async (body: string) => {
		const state = get();
		if (!state.configured) {
			return { ok: false, error: 'Public iLmi Lounge requires Supabase keys in .env.local.' };
		}
		if (state.status !== 'connected') {
			await get().connect();
		}
		const fresh = get();
		if (!fresh.handle || !fresh.tokenHash) {
			return { ok: false, error: 'Cloud identity not initialized.' };
		}

		const res = await sendCloudLoungeMessageRpc(
			{ handle: fresh.handle, tokenHash: fresh.tokenHash },
			getCurrentDisplayName(fresh.handle),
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
		activeSub?.broadcastLobby('lounge_ping', { id: record.id });
		return { ok: true, record };
	},

	sendMail: async (toHandle: string, subject: string, body: string) => {
		const state = get();
		if (!state.configured) {
			return { ok: false, error: 'Live @ilmi.os mail requires Supabase keys in .env.local.' };
		}
		if (state.status !== 'connected') {
			await get().connect();
		}
		const fresh = get();
		if (!fresh.handle || !fresh.tokenHash) {
			return { ok: false, error: 'Cloud identity not initialized.' };
		}

		const res = await sendCloudMailRpc(
			{ handle: fresh.handle, tokenHash: fresh.tokenHash },
			getCurrentDisplayName(fresh.handle),
			toHandle,
			subject,
			body
		);
		if (!res.ok || !res.record) {
			return { ok: false, error: res.error ?? 'Could not deliver email.' };
		}

		if (toHandle.toLowerCase() === fresh.handle.toLowerCase()) {
			void get().syncNow();
		}
		return { ok: true, record: res.record };
	},

	toggleReaction: async (
		messageId: string,
		reaction: TapbackKind,
		targetPeerHandle?: string
	) => {
		const state = get();
		if (!state.configured) {
			return { ok: false, error: 'Reactions require live Supabase connection.' };
		}
		if (state.status !== 'connected') {
			await get().connect();
		}
		const fresh = get();
		if (!fresh.handle || !fresh.tokenHash) {
			return { ok: false, error: 'Cloud identity not initialized.' };
		}

		const prevForMsg = fresh.reactionsByMessage[messageId] ?? [];
		const optimistic = applyOptimisticReaction(prevForMsg, messageId, fresh.handle, reaction);
		set(prev => ({
			reactionsByMessage: { ...prev.reactionsByMessage, [messageId]: optimistic },
		}));

		const res = await toggleCloudReactionRpc(
			{ handle: fresh.handle, tokenHash: fresh.tokenHash },
			messageId,
			reaction,
			targetPeerHandle
		);
		if (!res.ok) {
			set(prev => ({
				reactionsByMessage: { ...prev.reactionsByMessage, [messageId]: prevForMsg },
			}));
			return res;
		}
		if (messageId.startsWith('lounge:')) {
			activeSub?.broadcastLobby('reaction_ping', { messageId });
		}
		return { ok: true };
	},

	sendTyping: target => {
		const state = get();
		if (!state.configured || state.status !== 'connected' || !state.handle) return;
		const key = target.kind === 'lounge' ? 'lounge' : `dm:${target.toHandle}`;
		const now = Date.now();
		if (now - (lastTypingSentAt.get(key) ?? 0) < TYPING_THROTTLE_MS) return;
		lastTypingSentAt.set(key, now);

		if (target.kind === 'lounge') {
			activeSub?.broadcastLobby('lounge_typing', { fromHandle: state.handle });
		} else {
			void sendDmTypingPing(target.toHandle, state.handle);
		}
	},

	createSharedNote: async (title: string, content: string) => {
		const state = get();
		if (!state.configured) {
			return {
				ok: false,
				error: 'Shared Notes require NEXT_PUBLIC_SUPABASE_URL & ANON_KEY in .env.local.',
			};
		}
		if (state.status !== 'connected') {
			await get().connect();
		}
		const fresh = get();
		if (!fresh.handle || !fresh.tokenHash) {
			return { ok: false, error: 'Cloud identity not initialized.' };
		}
		const res = await createCloudSharedNoteRpc(
			{ handle: fresh.handle, tokenHash: fresh.tokenHash },
			getCurrentDisplayName(fresh.handle),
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
		activeSub?.broadcastLobby('shared_notes_ping', { id: created.id });
		return { ok: true, record: created };
	},

	updateSharedNote: async (id: string, title: string, content: string) => {
		const state = get();
		if (!state.configured) {
			return {
				ok: false,
				error: 'Shared Notes require NEXT_PUBLIC_SUPABASE_URL & ANON_KEY in .env.local.',
			};
		}
		if (state.status !== 'connected') {
			await get().connect();
		}
		const fresh = get();
		if (!fresh.handle || !fresh.tokenHash) {
			return { ok: false, error: 'Cloud identity not initialized.' };
		}
		const res = await updateCloudSharedNoteRpc(
			{ handle: fresh.handle, tokenHash: fresh.tokenHash },
			getCurrentDisplayName(fresh.handle),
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
		activeSub?.broadcastLobby('shared_notes_ping', { id: updated.id });
		return { ok: true, record: updated };
	},

	deleteSharedNote: async (id: string) => {
		const state = get();
		if (!state.configured) {
			return { ok: false, error: 'Cloud relay is not configured.' };
		}
		if (state.status !== 'connected') {
			await get().connect();
		}
		const fresh = get();
		if (!fresh.handle || !fresh.tokenHash) {
			return { ok: false, error: 'Cloud identity not initialized.' };
		}
		const res = await deleteCloudSharedNoteRpc(
			{ handle: fresh.handle, tokenHash: fresh.tokenHash },
			id
		);
		if (!res.ok) return res;
		set(prev => ({
			sharedNotes: prev.sharedNotes.filter(n => n.id !== id),
		}));
		activeSub?.broadcastLobby('shared_notes_ping', { id });
		return { ok: true };
	},

	broadcastSharedNoteEditing: (noteId: string) => {
		const state = get();
		if (!state.configured || state.status !== 'connected' || !state.handle) return;
		const key = `note:${noteId}`;
		const now = Date.now();
		if (now - (lastTypingSentAt.get(key) ?? 0) < TYPING_THROTTLE_MS) return;
		lastTypingSentAt.set(key, now);
		activeSub?.broadcastLobby('shared_note_editing', {
			noteId,
			fromHandle: state.handle,
		});
	},

	openMailTo: address => {
		pendingMailComposeTo = address;
		dispatchWindowEvent('ilmi:open-app', 'mail');
		dispatchWindowEvent(MAIL_COMPOSE_EVENT, address);
	},
}));
