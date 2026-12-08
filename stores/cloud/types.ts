import type { StoreApi } from 'zustand';
import type {
	CloudDirectoryProfile,
	CloudIdentity,
	CloudMailRecord,
	CloudMessageRecord,
	GameLeaderboardEntry,
	LoungeMessageRecord,
	MessageReaction,
	OnlinePeer,
	SharePlaySession,
	SharePlayTrack,
	SharedNoteRecord,
	SharedPhotoRecord,
	TapbackKind,
	VisitorMapPin,
} from '@/utils/ilmiCloud/protocol';
import type { CloudSubscriptionHandle } from '@/utils/ilmiCloud/client';
import type { Contact } from '@/components/Apps/Contacts/contactsStorage';

export const CLOUD_MESSAGES_EVENT = 'ilmi:cloud-messages-updated';
export const CLOUD_MAILS_EVENT = 'ilmi:cloud-mails-updated';
export const MAIL_COMPOSE_EVENT = 'ilmi:mail-compose-to';
export const MESSAGES_DM_EVENT = 'ilmi:messages-dm-to';

export type CloudStatus = 'unconfigured' | 'idle' | 'connecting' | 'connected' | 'error';

export interface CloudDataState {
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
	sharedPhotos: SharedPhotoRecord[];
	mapPins: VisitorMapPin[];
	flappyLeaderboard: GameLeaderboardEntry[];
	sharePlayJoined: boolean;
	sharePlaySession: SharePlaySession | null;
	reactionsByMessage: Record<string, MessageReaction[]>;
	typingByThread: Record<string, string[]>;
	identityCorrupted: boolean;
	lastError: string | null;
}

export interface CloudMessagingActions {
	refreshLounge: () => Promise<void>;
	refreshReactions: (messageIds?: readonly string[]) => Promise<void>;
	markLoungeRead: () => void;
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
	openMessagesTo: (address: string) => void;
}

export interface CloudCommunityActions {
	refreshSharedNotes: () => Promise<void>;
	refreshSharedPhotos: () => Promise<void>;
	refreshMapPins: () => Promise<void>;
	refreshFlappyLeaderboard: () => Promise<void>;
	checkInMapPin: (
		cityLabel: string,
		note: string,
		lat: number,
		lon: number
	) => Promise<{ ok: boolean; pin?: VisitorMapPin; error?: string }>;
	removeMyMapPin: () => Promise<{ ok: boolean; error?: string }>;
	submitFlappyScore: (
		score: number,
		durationMs: number
	) => Promise<{ ok: boolean; entry?: GameLeaderboardEntry; isNewBest?: boolean; error?: string }>;
	publishSharedPhoto: (
		imageData: string,
		caption: string
	) => Promise<{ ok: boolean; record?: SharedPhotoRecord; error?: string }>;
	toggleSharedPhotoLike: (photoId: string) => Promise<{ ok: boolean; error?: string }>;
	deleteSharedPhoto: (photoId: string) => Promise<{ ok: boolean; error?: string }>;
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
	joinSharePlay: () => { ok: boolean; error?: string };
	leaveSharePlay: () => void;
	publishSharePlay: (track: SharePlayTrack, isPlaying: boolean, position: number) => void;
}

export interface CloudState extends CloudDataState, CloudMessagingActions, CloudCommunityActions {
	initIdentity: () => CloudIdentity | null;
	connect: () => Promise<void>;
	disconnect: () => void;
	changeHandle: (rawHandle: string) => Promise<{ ok: boolean; error?: string }>;
	syncProfile: (displayName?: string, avatarUrl?: string) => Promise<boolean>;
	getRecoveryKey: () => string;
	restoreAccount: (rawKey: string) => Promise<{ ok: boolean; handle?: string; error?: string }>;
	syncContactsToCloud: (contacts: readonly Contact[]) => Promise<boolean>;
	pullCloudContacts: () => Promise<boolean>;
	syncNow: () => Promise<void>;
	refreshDirectory: () => Promise<void>;
}

export type ConnectedIdentityResult =
	| { ok: true; identity: CloudIdentity; state: CloudState }
	| { ok: false; error: string };

export interface CloudRealtimeHandles {
	activeSub: CloudSubscriptionHandle | null;
	pollTimer: ReturnType<typeof setInterval> | null;
	typingClearTimers: Map<string, ReturnType<typeof setTimeout>>;
}

export interface CloudRuntimeContext {
	getActiveSub: () => CloudSubscriptionHandle | null;
	setPendingMailComposeTo: (address: string | null) => void;
	setPendingMessagesDmTo: (address: string | null) => void;
	lastTypingSentAt: Map<string, number>;
}

export type CloudStoreSet = StoreApi<CloudState>['setState'];
export type CloudStoreGet = StoreApi<CloudState>['getState'];
