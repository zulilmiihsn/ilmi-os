import { sha256Hex } from '../crypto';
import { appStorage } from '../storage';

export const ILMI_DOMAIN = 'ilmi.os';
export const CLOUD_IDENTITY_STORAGE_KEY = 'ilmi:cloud:identity:v1';

export const HANDLE_RE = /^[a-z0-9][a-z0-9._-]{1,23}$/;
export const MAX_MESSAGE_BODY = 2000;
export const MAX_MAIL_SUBJECT = 140;
export const MAX_MAIL_BODY = 8000;
export const MAX_SHARED_NOTE_TITLE = 120;
export const MAX_SHARED_NOTE_CONTENT = 20000;
export const MAX_SHARED_PHOTO_CAPTION = 140;
export const MAX_SHARED_PHOTO_DATA_CHARS = 180_000;
export const MAX_MAP_CITY_LABEL = 60;
export const MAX_MAP_PIN_NOTE = 100;

export interface CloudIdentity {
	handle: string;
	tokenHash: string;
}

export interface CloudConfig {
	url: string;
	anonKey: string;
}

export interface OnlinePeer {
	handle: string;
	displayName: string;
	onlineAt: string;
}

export interface CloudDirectoryProfile {
	handle: string;
	displayName: string;
	lastSeenAt: string;
	avatarUrl?: string;
}

export interface DirectoryUser {
	handle: string;
	displayName: string;
	online: boolean;
	lastSeenAt: string;
	avatarUrl?: string;
}

const SAFE_AVATAR_DATA_URL_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

export function isSafeAvatarDataUrl(value: unknown): value is string {
	if (typeof value !== 'string') return false;
	if (value === '') return true;
	return value.length <= 45_000 && SAFE_AVATAR_DATA_URL_RE.test(value);
}

export interface LoungeMessageRecord {
	id: string;
	fromHandle: string;
	fromName: string;
	body: string;
	createdAt: string;
}

export interface SharedNoteRecord {
	id: string;
	title: string;
	content: string;
	ownerHandle: string;
	updatedByHandle: string;
	updatedByName: string;
	isPinned: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface SharedPhotoRecord {
	id: string;
	ownerHandle: string;
	ownerName: string;
	imageData: string;
	caption: string;
	createdAt: string;
	likes: string[];
}

export function isSafeSharedPhotoDataUrl(value: unknown): value is string {
	return (
		typeof value === 'string' &&
		value.length >= 30 &&
		value.length <= MAX_SHARED_PHOTO_DATA_CHARS &&
		SAFE_AVATAR_DATA_URL_RE.test(value)
	);
}

export function sanitizePhotoCaption(raw: string): string {
	return raw
		.replace(CONTROL_CHARS_RE, '')
		.replace(/\r?\n/g, ' ')
		.trim()
		.slice(0, MAX_SHARED_PHOTO_CAPTION);
}

export interface VisitorMapPin {
	ownerHandle: string;
	ownerName: string;
	cityLabel: string;
	note: string;
	lat: number;
	lon: number;
	updatedAt: string;
	avatarUrl?: string;
}

/** Round coordinates to 2 decimals (~1.1 km) for privacy-safe city check-ins. */
export function fuzzMapCoord(value: number): number {
	return Math.round(value * 100) / 100;
}

export function sanitizeCityLabel(raw: string): string {
	return (
		raw.replace(CONTROL_CHARS_RE, '').replace(/\r?\n/g, ' ').trim().slice(0, MAX_MAP_CITY_LABEL) ||
		'Earth'
	);
}

export function sanitizeMapPinNote(raw: string): string {
	return raw.replace(CONTROL_CHARS_RE, '').replace(/\r?\n/g, ' ').trim().slice(0, MAX_MAP_PIN_NOTE);
}

export interface SharePlayTrack {
	id: string;
	title: string;
	artist: string;
	durationSec: number;
	seed: number;
	hue: [string, string];
	album?: string;
	audioUrl?: string;
	artworkUrl?: string;
	source: 'demo' | 'itunes';
}

export interface SharePlaySession {
	hostHandle: string;
	hostName: string;
	track: SharePlayTrack;
	isPlaying: boolean;
	position: number;
	updatedAt: number;
}

export function isSafeHttpsUrl(value: unknown): value is string {
	if (typeof value !== 'string' || value.length === 0 || value.length > 1024) return false;
	try {
		const parsed = new URL(value);
		return parsed.protocol === 'https:' && parsed.hostname.length > 0;
	} catch {
		return false;
	}
}

/** Validate an incoming SharePlay broadcast payload safely. */
export function parseSharePlaySession(payload: unknown): SharePlaySession | null {
	if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
	const p = payload as Record<string, unknown>;
	if (
		typeof p.hostHandle !== 'string' ||
		!isValidHandle(p.hostHandle) ||
		typeof p.hostName !== 'string' ||
		typeof p.isPlaying !== 'boolean' ||
		typeof p.position !== 'number' ||
		!Number.isFinite(p.position) ||
		typeof p.updatedAt !== 'number' ||
		!Number.isFinite(p.updatedAt) ||
		!p.track ||
		typeof p.track !== 'object' ||
		Array.isArray(p.track)
	) {
		return null;
	}
	const t = p.track as Record<string, unknown>;
	if (
		typeof t.id !== 'string' ||
		!t.id.trim() ||
		t.id.length > 80 ||
		typeof t.title !== 'string' ||
		!t.title.trim() ||
		typeof t.artist !== 'string' ||
		!t.artist.trim() ||
		typeof t.durationSec !== 'number' ||
		!Number.isFinite(t.durationSec) ||
		t.durationSec <= 0 ||
		typeof t.seed !== 'number' ||
		!Number.isFinite(t.seed) ||
		(t.source !== 'demo' && t.source !== 'itunes')
	) {
		return null;
	}
	const rawHue = Array.isArray(t.hue) ? t.hue : [];
	const h0 =
		typeof rawHue[0] === 'string' && /^#[0-9a-f]{3,8}$/i.test(rawHue[0]) ? rawHue[0] : '#fa2d48';
	const h1 =
		typeof rawHue[1] === 'string' && /^#[0-9a-f]{3,8}$/i.test(rawHue[1]) ? rawHue[1] : '#ff6482';

	const track: SharePlayTrack = {
		id: t.id.trim(),
		title: t.title.trim().slice(0, 100),
		artist: t.artist.trim().slice(0, 80),
		durationSec: Math.min(3600, Math.max(1, t.durationSec)),
		seed: t.seed,
		hue: [h0, h1],
		source: t.source,
		album: typeof t.album === 'string' ? t.album.trim().slice(0, 80) : undefined,
		audioUrl: isSafeHttpsUrl(t.audioUrl) ? t.audioUrl : undefined,
		artworkUrl: isSafeHttpsUrl(t.artworkUrl) ? t.artworkUrl : undefined,
	};

	return {
		hostHandle: p.hostHandle,
		hostName: p.hostName.trim().slice(0, 40) || p.hostHandle,
		track,
		isPlaying: p.isPlaying,
		position: Math.max(0, Math.min(track.durationSec, p.position)),
		updatedAt: p.updatedAt,
	};
}

/** Drift-compensated playback position for late SharePlay joiners. */
export function computeSyncedPosition(
	session: SharePlaySession,
	nowMs: number = Date.now()
): number {
	if (!session.isPlaying) {
		return Math.max(0, Math.min(session.track.durationSec, session.position));
	}
	const elapsedSec = Math.max(0, (nowMs - session.updatedAt) / 1000);
	return Math.max(0, Math.min(session.track.durationSec, session.position + elapsedSec));
}

export const TAPBACK_KINDS = [
	'heart',
	'thumbs_up',
	'thumbs_down',
	'haha',
	'exclaim',
	'question',
] as const;

export type TapbackKind = (typeof TAPBACK_KINDS)[number];

export interface MessageReaction {
	messageId: string;
	fromHandle: string;
	reaction: TapbackKind;
}

export function isTapbackKind(value: unknown): value is TapbackKind {
	return typeof value === 'string' && (TAPBACK_KINDS as readonly string[]).includes(value);
}

/**
 * Merge live Presence online peers with recently active DB profiles into a single
 * deduplicated directory (excluding the current user): online peers first, then recent.
 */
export function buildDirectoryUsers(
	onlinePeers: readonly OnlinePeer[],
	profiles: readonly CloudDirectoryProfile[],
	myHandle: string
): DirectoryUser[] {
	const me = myHandle.trim().toLowerCase();
	const onlineMap = new Map<string, OnlinePeer>();
	for (const p of onlinePeers) {
		const h = p.handle.trim().toLowerCase();
		if (h && h !== me) onlineMap.set(h, p);
	}

	const merged = new Map<string, DirectoryUser>();
	for (const [h, peer] of onlineMap.entries()) {
		merged.set(h, {
			handle: h,
			displayName: peer.displayName.trim() || h,
			online: true,
			lastSeenAt: peer.onlineAt,
		});
	}

	for (const prof of profiles) {
		const h = prof.handle.trim().toLowerCase();
		if (!h || h === me) continue;
		const safeAvatar =
			isSafeAvatarDataUrl(prof.avatarUrl) && prof.avatarUrl ? prof.avatarUrl : undefined;
		const existing = merged.get(h);
		if (existing) {
			if (existing.displayName === h && prof.displayName.trim()) {
				existing.displayName = prof.displayName.trim();
			}
			if (safeAvatar) {
				existing.avatarUrl = safeAvatar;
			}
			continue;
		}
		merged.set(h, {
			handle: h,
			displayName: prof.displayName.trim() || h,
			online: false,
			lastSeenAt: prof.lastSeenAt,
			avatarUrl: safeAvatar,
		});
	}

	return Array.from(merged.values()).sort((a, b) => {
		if (a.online !== b.online) return a.online ? -1 : 1;
		if (a.online) return a.handle.localeCompare(b.handle);
		return b.lastSeenAt.localeCompare(a.lastSeenAt);
	});
}

/** Apply an optimistic tapback toggle to a message's reaction list. */
export function applyOptimisticReaction(
	current: readonly MessageReaction[],
	messageId: string,
	fromHandle: string,
	reaction: TapbackKind
): MessageReaction[] {
	const me = fromHandle.trim().toLowerCase();
	const existing = current.find(r => r.fromHandle.toLowerCase() === me);
	if (existing && existing.reaction === reaction) {
		return current.filter(r => r.fromHandle.toLowerCase() !== me);
	}
	if (existing) {
		return current.map(r => (r.fromHandle.toLowerCase() === me ? { ...r, reaction } : r));
	}
	return [...current, { messageId, fromHandle: me, reaction }];
}

export interface CloudMessageRecord {
	id: string;
	fromHandle: string;
	toHandle: string;
	body: string;
	createdAt: string;
}

export interface CloudMailRecord {
	id: string;
	fromHandle: string;
	fromName: string;
	toHandle: string;
	subject: string;
	body: string;
	createdAt: string;
}

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/** Normalize user input into a lowercase @ilmi.os handle candidate (strips domain & leading @). */
export function normalizeHandle(raw: string): string {
	const trimmed = raw.trim().toLowerCase().replace(/^@+/, '');
	const withoutDomain = trimmed.endsWith(`@${ILMI_DOMAIN}`)
		? trimmed.slice(0, -(ILMI_DOMAIN.length + 1))
		: trimmed;
	return withoutDomain.replace(/[^a-z0-9._-]/g, '').slice(0, 24);
}

export function isValidHandle(handle: string): boolean {
	return HANDLE_RE.test(handle);
}

export function formatIlmiAddress(handle: string): string {
	const normalized = normalizeHandle(handle);
	return isValidHandle(normalized) ? `${normalized}@${ILMI_DOMAIN}` : '';
}

/**
 * Parse a recipient string targeting an @ilmi.os user:
 * - `alex@ilmi.os`
 * - `Alex <alex@ilmi.os>`
 * - `@alex`
 * Returns the validated handle, or null when the recipient is a plain local contact/number/external email.
 */
export function parseIlmiAddress(raw: string): string | null {
	const trimmed = raw.trim().toLowerCase();
	if (!trimmed) return null;
	const angleMatch = /<([^<>]+)>/.exec(trimmed);
	const candidate = (angleMatch?.[1] ?? trimmed).trim();
	if (candidate.endsWith(`@${ILMI_DOMAIN}`)) {
		const local = candidate.slice(0, -(ILMI_DOMAIN.length + 1));
		return isValidHandle(local) ? local : null;
	}
	if (!angleMatch && candidate.startsWith('@')) {
		const local = candidate.slice(1);
		return isValidHandle(local) ? local : null;
	}
	return null;
}

export function isIlmiAddress(raw: string): boolean {
	return parseIlmiAddress(raw) !== null;
}

/** Derive a friendly default handle from display name + 4-digit random suffix. */
export function generateDefaultHandle(displayName?: string): string {
	const base = (displayName ?? 'user')
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '')
		.slice(0, 14);
	const prefix = base.length >= 2 ? base : 'ilmi';
	const suffix = String(Math.floor(1000 + Math.random() * 9000));
	const candidate = `${prefix}-${suffix}`.slice(0, 24);
	return isValidHandle(candidate) ? candidate : `ilmi-${suffix}`;
}

export function sanitizeMessageBody(raw: string): string {
	return raw.replace(CONTROL_CHARS_RE, '').trim().slice(0, MAX_MESSAGE_BODY);
}

export function sanitizeMailSubject(raw: string): string {
	const cleaned = raw.replace(CONTROL_CHARS_RE, '').replace(/\r?\n/g, ' ').trim();
	return cleaned.slice(0, MAX_MAIL_SUBJECT) || '(No Subject)';
}

export function sanitizeMailBody(raw: string): string {
	return raw.replace(CONTROL_CHARS_RE, '').trim().slice(0, MAX_MAIL_BODY);
}

export function sanitizeSharedNoteTitle(raw: string): string {
	return raw
		.replace(CONTROL_CHARS_RE, '')
		.replace(/\r?\n/g, ' ')
		.trim()
		.slice(0, MAX_SHARED_NOTE_TITLE);
}

export function sanitizeSharedNoteContent(raw: string): string {
	return raw.replace(CONTROL_CHARS_RE, '').slice(0, MAX_SHARED_NOTE_CONTENT);
}

/** Sort shared notes with pinned first, then most recently updated. */
export function sortSharedNotes(notes: readonly SharedNoteRecord[]): SharedNoteRecord[] {
	return [...notes].sort((a, b) => {
		if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
		return b.updatedAt.localeCompare(a.updatedAt);
	});
}

/** Validate public Supabase config from environment variables. */
export function getCloudConfig(
	url: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
	anonKey: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
): CloudConfig | null {
	const cleanUrl = (url ?? '').trim().replace(/\/+$/, '');
	const cleanKey = (anonKey ?? '').trim();
	if (!cleanUrl || !cleanKey) return null;
	try {
		const parsed = new URL(cleanUrl);
		const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
		if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
			return null;
		}
		return { url: cleanUrl, anonKey: cleanKey };
	} catch {
		return null;
	}
}

const DEVICE_TOKEN_SALT = 'ilmi:passcode:v1:';

/** Generate a 256-bit cryptographically random secret and hash it via SHA-256. */
export function generateTokenHash(): string {
	let entropy = '';
	if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
		const bytes = new Uint8Array(32);
		crypto.getRandomValues(bytes);
		entropy = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
	} else {
		entropy = `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
	}
	return sha256Hex(`${DEVICE_TOKEN_SALT}cloud-device:${entropy}`);
}

const TOKEN_HASH_RE = /^[0-9a-f]{64}$/;

export function isValidCloudIdentity(value: unknown): value is CloudIdentity {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	const record = value as Record<string, unknown>;
	return (
		typeof record.handle === 'string' &&
		isValidHandle(record.handle) &&
		typeof record.tokenHash === 'string' &&
		TOKEN_HASH_RE.test(record.tokenHash)
	);
}

export type CloudIdentityLoadResult =
	| { status: 'ok'; identity: CloudIdentity }
	| { status: 'absent'; identity: null }
	| { status: 'invalid'; identity: null }
	| { status: 'unavailable'; identity: null };

export function loadCloudIdentityResult(): CloudIdentityLoadResult {
	if (typeof window === 'undefined') {
		return { status: 'unavailable', identity: null };
	}

	let raw: string | null;
	try {
		const storage = window.localStorage;
		if (!storage) {
			return { status: 'unavailable', identity: null };
		}
		raw = storage.getItem(CLOUD_IDENTITY_STORAGE_KEY);
	} catch {
		return { status: 'unavailable', identity: null };
	}

	if (raw === null) {
		return { status: 'absent', identity: null };
	}

	try {
		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
			return { status: 'invalid', identity: null };
		}
		const envelope = parsed as { version?: unknown; data?: unknown };
		if (envelope.version !== 1 || !isValidCloudIdentity(envelope.data)) {
			return { status: 'invalid', identity: null };
		}
		return { status: 'ok', identity: envelope.data };
	} catch {
		return { status: 'invalid', identity: null };
	}
}

export function loadCloudIdentity(): CloudIdentity | null {
	const result = loadCloudIdentityResult();
	return result.status === 'ok' ? result.identity : null;
}

export function saveCloudIdentity(identity: CloudIdentity): boolean {
	if (!isValidCloudIdentity(identity)) return false;
	return appStorage.save(CLOUD_IDENTITY_STORAGE_KEY, identity);
}

const RECOVERY_KEY_PREFIX = 'ilmi1';

/** Encode a portable cross-device Sync Key (`ilmi1.<handle>.<64-hex>`). */
export function encodeRecoveryKey(identity: CloudIdentity): string {
	if (!isValidCloudIdentity(identity)) return '';
	return `${RECOVERY_KEY_PREFIX}.${identity.handle}.${identity.tokenHash}`;
}

/** Decode and strictly validate a Sync Key pasted by the user. */
export function decodeRecoveryKey(raw: string): CloudIdentity | null {
	const cleaned = raw.trim().replace(/\s+/g, '');
	if (!cleaned.startsWith(`${RECOVERY_KEY_PREFIX}.`)) return null;
	const firstDot = cleaned.indexOf('.');
	const lastDot = cleaned.lastIndexOf('.');
	if (firstDot <= 0 || lastDot <= firstDot) return null;
	const handle = cleaned.slice(firstDot + 1, lastDot).toLowerCase();
	const tokenHash = cleaned.slice(lastDot + 1).toLowerCase();
	const candidate: CloudIdentity = { handle, tokenHash };
	return isValidCloudIdentity(candidate) ? candidate : null;
}

export const MAX_FLAPPY_SCORE = 999;

export interface GameLeaderboardEntry {
	gameId: string;
	ownerHandle: string;
	ownerName: string;
	bestScore: number;
	plays: number;
	updatedAt: string;
}

export function isPlausibleFlappyScore(score: number, durationMs: number): boolean {
	if (!Number.isInteger(score) || score < 1 || score > MAX_FLAPPY_SCORE) return false;
	if (!Number.isFinite(durationMs) || durationMs < 0) return false;
	if (score >= 3 && durationMs < score * 650) return false;
	return true;
}

export function sortLeaderboardEntries(
	entries: readonly GameLeaderboardEntry[]
): GameLeaderboardEntry[] {
	return [...entries].sort((a, b) => {
		if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
		return a.updatedAt.localeCompare(b.updatedAt);
	});
}

/** Sliding-window client-side rate limiter to prevent accidental spam bursts. */
export class ClientRateLimiter {
	private readonly timestamps: number[] = [];

	constructor(
		private readonly maxRequests: number,
		private readonly windowMs: number
	) {}

	tryConsume(now: number = Date.now()): boolean {
		const cutoff = now - this.windowMs;
		while (this.timestamps.length > 0 && (this.timestamps[0] ?? 0) <= cutoff) {
			this.timestamps.shift();
		}
		if (this.timestamps.length >= this.maxRequests) {
			return false;
		}
		this.timestamps.push(now);
		return true;
	}
}
