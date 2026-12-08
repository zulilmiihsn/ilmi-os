import { create } from 'zustand';
import {
	decodeRecoveryKey,
	encodeRecoveryKey,
	formatIlmiAddress,
	generateDefaultHandle,
	generateTokenHash,
	getCloudConfig,
	isValidHandle,
	loadCloudIdentityResult,
	normalizeHandle,
	saveCloudIdentity,
	sortSharedNotes,
	type CloudIdentity,
} from '@/utils/ilmiCloud/protocol';
import {
	claimCloudHandle,
	fetchCloudContacts,
	fetchCloudDirectory,
	fetchCloudLoungeMessages,
	fetchCloudMails,
	fetchCloudMessages,
	fetchCloudProfile,
	fetchCloudReactions,
	fetchCloudSharedNotes,
	saveCloudContactsRpc,
	subscribeCloudRealtime,
	updateCloudProfileRpc,
	verifyCloudAccount,
} from '@/utils/ilmiCloud/client';
import {
	decodeContacts,
	loadContactsResult,
	saveContacts,
	type Contact,
} from '@/components/Apps/Contacts/contactsStorage';
import {
	loadConversationsResult,
	mergeCloudMessages,
	saveConversations,
} from '@/components/Apps/Messages/conversations';
import { loadEmailsResult, mergeCloudMails, saveEmails } from '@/components/Apps/Mail/utils';
import { useSettingsStore } from './settings';
import {
	CLOUD_MAILS_EVENT,
	CLOUD_MESSAGES_EVENT,
	MAIL_COMPOSE_EVENT,
	MESSAGES_DM_EVENT,
	type CloudRealtimeHandles,
	type CloudRuntimeContext,
	type CloudState,
	type CloudStatus,
} from './cloud/types';
import {
	FALLBACK_POLL_MS,
	buildRealtimeSubscriptionOptions,
	collectTrackedMessageIds,
	dispatchWindowEvent,
	getCurrentDisplayName,
	getInitialCloudState,
	groupReactions,
	maxTimestamp,
	notifyIncomingMails,
	notifyIncomingMessages,
	stopRealtimeHandles,
} from './cloud/helpers';
import { createMessagingActions } from './cloud/messagingActions';
import { createCommunityActions } from './cloud/communityActions';

export {
	CLOUD_MAILS_EVENT,
	CLOUD_MESSAGES_EVENT,
	MAIL_COMPOSE_EVENT,
	MESSAGES_DM_EVENT,
	type CloudState,
	type CloudStatus,
};

const realtimeHandles: CloudRealtimeHandles = {
	activeSub: null,
	pollTimer: null,
	typingClearTimers: new Map(),
};

let connectInFlight: Promise<void> | null = null;
let connectGeneration = 0;
let syncInFlight: Promise<void> | null = null;
let lastMsgWatermark: string | undefined;
let lastMailWatermark: string | undefined;
let initialSyncDone = false;
let pendingMailComposeTo: string | null = null;
let pendingMessagesDmTo: string | null = null;
const lastTypingSentAt = new Map<string, number>();

export function consumePendingMailComposeTo(): string | null {
	const value = pendingMailComposeTo;
	pendingMailComposeTo = null;
	return value;
}

export function consumePendingMessagesDmTo(): string | null {
	const value = pendingMessagesDmTo;
	pendingMessagesDmTo = null;
	return value;
}

const runtimeCtx: CloudRuntimeContext = {
	getActiveSub: () => realtimeHandles.activeSub,
	setPendingMailComposeTo: address => {
		pendingMailComposeTo = address;
	},
	setPendingMessagesDmTo: address => {
		pendingMessagesDmTo = address;
	},
	lastTypingSentAt,
};

export const useCloudStore = create<CloudState>((set, get) => ({
	...getInitialCloudState(),

	// --- Connection & Profile ---

	initIdentity: () => {
		const current = get();
		if (current.handle && current.tokenHash) {
			return { handle: current.handle, tokenHash: current.tokenHash };
		}
		const loaded = loadCloudIdentityResult();
		if (loaded.status === 'ok') {
			set({
				handle: loaded.identity.handle,
				tokenHash: loaded.identity.tokenHash,
				identityCorrupted: false,
			});
			return loaded.identity;
		}
		if (loaded.status === 'invalid') {
			set({
				identityCorrupted: true,
				status: current.configured ? 'error' : current.status,
				lastError:
					'Saved cloud identity is corrupted and was left untouched. Restore a Sync Key or reset storage to recover.',
			});
			return null;
		}
		const fresh: CloudIdentity = {
			handle: generateDefaultHandle(useSettingsStore.getState().userName),
			tokenHash: generateTokenHash(),
		};
		let saveError: string | null = null;
		if (loaded.status === 'absent' && !saveCloudIdentity(fresh)) {
			saveError = 'Could not save cloud identity to browser storage.';
		}
		set({
			handle: fresh.handle,
			tokenHash: fresh.tokenHash,
			identityCorrupted: false,
			...(saveError ? { lastError: saveError } : {}),
		});
		return fresh;
	},

	disconnect: () => {
		connectGeneration += 1;
		stopRealtimeHandles(realtimeHandles);
		lastTypingSentAt.clear();
		set(state => ({
			status: state.configured ? 'idle' : 'unconfigured',
			onlinePeers: [],
			typingByThread: {},
			noteEditorsById: {},
		}));
	},

	connect: async () => {
		const configured = getCloudConfig() !== null;
		let identity = get().initIdentity();
		if (!configured) {
			set(prev => ({
				configured: false,
				status: 'unconfigured',
				lastError: prev.identityCorrupted ? prev.lastError : null,
			}));
			return;
		}
		if (!identity) {
			set(prev => ({
				configured: true,
				status: 'error',
				lastError: prev.lastError ?? 'Saved cloud identity is corrupted and was left untouched.',
			}));
			return;
		}
		if (realtimeHandles.activeSub) return;
		if (connectInFlight) return connectInFlight;

		const generation = connectGeneration;
		set({ configured: true, status: 'connecting', lastError: null });

		connectInFlight = (async () => {
			if (!identity) return;
			const displayName = getCurrentDisplayName(identity.handle);
			let claim = await claimCloudHandle(identity, displayName);
			if (generation !== connectGeneration) return;
			if (!claim.ok && claim.taken) {
				const retryIdentity: CloudIdentity = {
					handle: generateDefaultHandle(displayName),
					tokenHash: identity.tokenHash,
				};
				claim = await claimCloudHandle(retryIdentity, displayName);
				if (generation !== connectGeneration) return;
				if (claim.ok) {
					identity = retryIdentity;
					if (!saveCloudIdentity(identity)) {
						set({
							status: 'error',
							lastError: 'Could not save cloud identity to browser storage.',
						});
						return;
					}
					set({ handle: identity.handle });
				}
			}

			if (!claim.ok) {
				set({ status: 'error', lastError: claim.error ?? 'Could not connect to iLmi Cloud.' });
				return;
			}

			const sub = await subscribeCloudRealtime(
				buildRealtimeSubscriptionOptions({
					handle: identity.handle,
					displayName,
					set,
					get,
					realtimeHandles,
				})
			);

			if (generation !== connectGeneration) {
				sub?.disconnect();
				return;
			}

			if (!sub) {
				set({ status: 'error', lastError: 'Could not subscribe to realtime relay.' });
				return;
			}

			realtimeHandles.activeSub = sub;
			set({ status: 'connected', lastError: null });
			await get().syncNow();

			if (generation !== connectGeneration) return;
			if (realtimeHandles.pollTimer === null) {
				realtimeHandles.pollTimer = setInterval(() => {
					void get().syncNow();
				}, FALLBACK_POLL_MS);
			}
		})().finally(() => {
			connectInFlight = null;
		});

		return connectInFlight;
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
		if (!current) {
			return {
				ok: false,
				error: 'Saved cloud identity is corrupted. Restore a Sync Key or reset storage first.',
			};
		}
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

	syncProfile: async (displayName?: string, avatarUrl?: string) => {
		const state = get();
		const settings = useSettingsStore.getState();
		const nextName = (displayName ?? settings.userName).trim() || state.handle || 'User';
		const nextAvatar = avatarUrl ?? settings.userAvatar;

		// Keep My Card in local Contacts aligned when user updates their Display Name
		const loaded = loadContactsResult();
		if (!loaded.corrupted && displayName !== undefined) {
			const parts = nextName.split(/\s+/).filter(Boolean);
			const myCard = loaded.data.find(c => c.isMyCard);
			if (myCard && parts.length > 0) {
				const updatedContacts = loaded.data.map(c =>
					c.id === myCard.id
						? {
								...c,
								firstName: parts[0] ?? c.firstName,
								lastName: parts.slice(1).join(' '),
								email: state.handle ? formatIlmiAddress(state.handle) : c.email,
							}
						: c
				);
				if (saveContacts(updatedContacts)) {
					if (state.configured && state.handle && state.tokenHash) {
						void saveCloudContactsRpc(
							{ handle: state.handle, tokenHash: state.tokenHash },
							updatedContacts
						);
					}
				} else {
					set({ lastError: 'Could not save updated contact card to browser storage.' });
				}
			}
		}

		if (!state.configured || !state.handle || !state.tokenHash) return false;
		const res = await updateCloudProfileRpc(
			{ handle: state.handle, tokenHash: state.tokenHash },
			nextName,
			nextAvatar
		);
		if (res.ok) {
			realtimeHandles.activeSub?.updatePresence(nextName);
			void get().refreshDirectory();
		}
		return res.ok;
	},

	getRecoveryKey: () => {
		const identity = get().initIdentity();
		return identity ? encodeRecoveryKey(identity) : '';
	},

	restoreAccount: async (rawKey: string) => {
		const parsed = decodeRecoveryKey(rawKey);
		if (!parsed) {
			return {
				ok: false,
				error: 'Invalid Sync Key format. Expected ilmi1.<handle>.<key>.',
			};
		}

		if (get().configured) {
			const verified = await verifyCloudAccount(parsed);
			if (!verified.ok) {
				return { ok: false, error: verified.error ?? 'Could not verify Sync Key.' };
			}
		}

		if (!saveCloudIdentity(parsed)) {
			return { ok: false, error: 'Could not save restored identity to browser storage.' };
		}

		lastMsgWatermark = undefined;
		lastMailWatermark = undefined;
		initialSyncDone = false;
		set({
			handle: parsed.handle,
			tokenHash: parsed.tokenHash,
			identityCorrupted: false,
			lastError: null,
		});

		if (get().configured) {
			get().disconnect();
			await get().connect();
			const [profile] = await Promise.all([
				fetchCloudProfile(parsed.handle),
				get().pullCloudContacts(),
			]);
			if (profile) {
				const settings = useSettingsStore.getState();
				if (profile.displayName) settings.setUserName(profile.displayName);
				settings.setUserAvatar(profile.avatarUrl);
			}
		}

		return { ok: true, handle: parsed.handle };
	},

	syncContactsToCloud: async (contacts: readonly Contact[]) => {
		const state = get();
		if (!state.configured || !state.handle || !state.tokenHash) return false;
		const res = await saveCloudContactsRpc(
			{ handle: state.handle, tokenHash: state.tokenHash },
			contacts
		);
		return res.ok;
	},

	pullCloudContacts: async () => {
		const state = get();
		if (!state.configured || !state.handle || !state.tokenHash) return false;
		const raw = await fetchCloudContacts({ handle: state.handle, tokenHash: state.tokenHash });
		if (raw === null) return false;
		const decoded = decodeContacts(raw);
		if (!decoded) return false;
		const loaded = loadContactsResult();
		if (loaded.corrupted) return false;
		return saveContacts(decoded);
	},

	refreshDirectory: async () => {
		if (!get().configured) return;
		const profiles = await fetchCloudDirectory();
		set({ directory: profiles });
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
				const loaded = loadConversationsResult();
				if (!loaded.corrupted) {
					const merged = mergeCloudMessages(loaded.conversations, msgRecords, identity.handle);
					if (!merged.changed) {
						lastMsgWatermark = maxTimestamp(lastMsgWatermark, msgRecords);
					} else if (saveConversations(merged.conversations)) {
						lastMsgWatermark = maxTimestamp(lastMsgWatermark, msgRecords);
						dispatchWindowEvent(CLOUD_MESSAGES_EVENT);
						notifyIncomingMessages(merged.newIncoming, initialSyncDone);
					} else {
						set({ lastError: 'Could not save incoming messages to browser storage.' });
					}
				}
			}

			if (mailRecords.length > 0) {
				const loaded = loadEmailsResult();
				if (loaded.status !== 'invalid') {
					const merged = mergeCloudMails(loaded.emails, mailRecords);
					if (!merged.changed) {
						lastMailWatermark = maxTimestamp(lastMailWatermark, mailRecords);
					} else if (saveEmails(merged.emails)) {
						lastMailWatermark = maxTimestamp(lastMailWatermark, mailRecords);
						dispatchWindowEvent(CLOUD_MAILS_EVENT);
						notifyIncomingMails(merged.newIncoming, initialSyncDone);
					} else {
						set({ lastError: 'Could not save incoming mail to browser storage.' });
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

	...createMessagingActions(set, get, runtimeCtx),
	...createCommunityActions(set, get, runtimeCtx),
}));
