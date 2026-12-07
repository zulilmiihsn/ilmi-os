import { generateId } from '../../../utils/id';
import {
	formatIlmiAddress,
	parseIlmiAddress,
	type CloudMessageRecord,
} from '../../../utils/ilmiCloud/protocol';

export interface ChatMessage {
	id: string;
	fromMe: boolean;
	text: string;
	sentAt: string; // ISO timestamp
}

export interface Conversation {
	id: string;
	name: string;
	messages: ChatMessage[];
	read: boolean;
}

export const MESSAGES_KEY = 'ilmi_messages_v1';

const msg = (fromMe: boolean, text: string, sentAt: string): ChatMessage => ({
	id: generateId('msg'),
	fromMe,
	text,
	sentAt,
});

export const SEED_CONVERSATIONS: Conversation[] = [
	{
		id: 'ilham',
		name: 'Ilham',
		read: false,
		messages: [
			msg(false, 'Bro, jadi nongkrong sabtu?', '2026-09-22T09:12:00.000Z'),
			msg(false, 'Di kopi kenangan aja gimana', '2026-09-22T09:13:00.000Z'),
			msg(true, 'Jadi. Jam 4 ya', '2026-09-22T09:20:00.000Z'),
		],
	},
	{
		id: 'samarinda-fam',
		name: 'Keluarga Samarinda',
		read: true,
		messages: [
			msg(false, 'Jangan lupa bawa oleh-oleh amplang', '2026-09-20T18:02:00.000Z'),
			msg(true, 'Siap, sudah masuk list', '2026-09-20T18:15:00.000Z'),
		],
	},
	{
		id: 'kurir',
		name: 'Kurir Paket',
		read: true,
		messages: [msg(false, 'Paket sudah sampai di pos satpam ya pak', '2026-09-18T11:05:00.000Z')],
	},
];

export function isValidConversations(data: unknown): data is Conversation[] {
	return (
		Array.isArray(data) &&
		data.every(
			c =>
				typeof c === 'object' &&
				c !== null &&
				typeof (c as { id?: unknown }).id === 'string' &&
				typeof (c as { name?: unknown }).name === 'string' &&
				typeof (c as { read?: unknown }).read === 'boolean' &&
				Array.isArray((c as { messages?: unknown }).messages) &&
				((c as { messages?: unknown }).messages as unknown[]).every(
					m =>
						typeof m === 'object' &&
						m !== null &&
						typeof (m as { id?: unknown }).id === 'string' &&
						typeof (m as { fromMe?: unknown }).fromMe === 'boolean' &&
						typeof (m as { text?: unknown }).text === 'string' &&
						typeof (m as { sentAt?: unknown }).sentAt === 'string'
				)
		)
	);
}

export interface LoadConversationsResult {
	conversations: Conversation[];
	corrupted: boolean;
}

/** Invalid payloads render seeds without touching storage and flag corruption. */
export function loadConversationsResult(): LoadConversationsResult {
	if (typeof window === 'undefined') {
		return { conversations: SEED_CONVERSATIONS, corrupted: false };
	}
	let raw: string | null;
	try {
		raw = window.localStorage.getItem(MESSAGES_KEY);
	} catch (error) {
		console.warn('[Messages] failed to access storage, using seeds', error);
		return { conversations: SEED_CONVERSATIONS, corrupted: false };
	}
	if (raw === null) return { conversations: SEED_CONVERSATIONS, corrupted: false };
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!isValidConversations(parsed)) {
			console.warn('[Messages] stored data failed validation, using seeds');
			return { conversations: SEED_CONVERSATIONS, corrupted: true };
		}
		return { conversations: parsed, corrupted: false };
	} catch (error) {
		console.warn('[Messages] failed to load conversations, using seeds', error);
		return { conversations: SEED_CONVERSATIONS, corrupted: true };
	}
}

/** Invalid payloads render seeds without touching storage. */
export function loadConversations(): Conversation[] {
	return loadConversationsResult().conversations;
}

/** Returns true when the conversations were actually persisted. */
export function saveConversations(convos: Conversation[]): boolean {
	if (typeof window === 'undefined') return false;
	try {
		window.localStorage.setItem(MESSAGES_KEY, JSON.stringify(convos));
		return true;
	} catch (error) {
		console.warn('[Messages] failed to save conversations', error);
		return false;
	}
}

/** Appends a message I sent (marks the thread read). Pure and testable. */
export function addMessage(
	convos: Conversation[],
	convoId: string,
	text: string,
	sentAt = new Date().toISOString()
): Conversation[] {
	const body = text.trim();
	if (!body) return convos;
	return convos.map(c =>
		c.id === convoId
			? {
					...c,
					read: true,
					messages: [...c.messages, { id: generateId('msg'), fromMe: true, text: body, sentAt }],
				}
			: c
	);
}

/** Appends a reply from the contact. Pure and testable. */
export function addIncomingMessage(
	convos: Conversation[],
	convoId: string,
	text: string,
	sentAt = new Date().toISOString()
): Conversation[] {
	const body = text.trim();
	if (!body) return convos;
	return convos.map(c =>
		c.id === convoId
			? {
					...c,
					messages: [...c.messages, { id: generateId('msg'), fromMe: false, text: body, sentAt }],
				}
			: c
	);
}

/** Picks a short, contextual reply for simulator liveliness. Pure and testable. */
export function pickAutoReply(contactName: string, userMessage: string): string {
	const lower = userMessage.toLowerCase();
	if (/\b(hi|hello|halo|hai|hey|pagi|siang|sore|malam)\b/.test(lower)) {
		return `Halo! Ada yang bisa dibantu?`;
	}
	if (/\b(otw|way|jalan|datang|sampai|jam)\b/.test(lower)) {
		return 'Siap, kabari kalau sudah dekat ya!';
	}
	if (/\?/.test(lower)) {
		return 'Boleh banget, nanti aku cek dulu ya.';
	}
	if (contactName.toLowerCase().includes('kurir')) {
		return 'Baik pak, terima kasih konfirmasinya.';
	}
	return 'Oke siap, noted!';
}

/** Starts a thread with the first message. Pure and testable. */
export function createConversation(
	convos: Conversation[],
	name: string,
	text: string
): Conversation[] {
	const target = name.trim();
	const body = text.trim();
	if (!target || !body) return convos;
	const now = new Date().toISOString();
	return [
		{
			id: generateId('convo'),
			name: target,
			read: true,
			messages: [{ id: generateId('msg'), fromMe: true, text: body, sentAt: now }],
		},
		...convos,
	];
}

/** Marks a thread read. Pure and testable. */
export function markRead(convos: Conversation[], convoId: string): Conversation[] {
	return convos.map(c => (c.id === convoId ? { ...c, read: true } : c));
}

/** Removes threads whose ids are in the set. Pure and testable. */
export function deleteConversations(
	convos: Conversation[],
	ids: ReadonlySet<string>
): Conversation[] {
	if (ids.size === 0) return convos;
	return convos.filter(c => !ids.has(c.id));
}

/** Latest message of a thread, if any. */
export function lastMessage(convo: Conversation): ChatMessage | null {
	return convo.messages.length > 0 ? (convo.messages[convo.messages.length - 1] ?? null) : null;
}

/** Filters threads by contact name or message text. Pure and testable. */
export function filterConversations(convos: Conversation[], query: string): Conversation[] {
	const q = query.trim().toLowerCase();
	if (!q) return convos;
	return convos.filter(
		c => c.name.toLowerCase().includes(q) || c.messages.some(m => m.text.toLowerCase().includes(q))
	);
}

/** "9:41 AM" today, "Yesterday", else M/D/YY (compact like native Apple Messages). Never NaN. */
export function formatMessageTime(iso: string, now = new Date()): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	const dayKey = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
	if (dayKey(d) === dayKey(now)) {
		return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
	}
	const yesterday = new Date(now);
	yesterday.setDate(now.getDate() - 1);
	if (dayKey(d) === dayKey(yesterday)) return 'Yesterday';
	return d.toLocaleDateString([], { month: 'numeric', day: 'numeric', year: '2-digit' });
}

/** Day divider label: "Today", "Yesterday", else "Sep 22, 2026". */
export function formatDayLabel(iso: string, now = new Date()): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	const dayKey = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
	if (dayKey(d) === dayKey(now)) return 'Today';
	const yesterday = new Date(now);
	yesterday.setDate(now.getDate() - 1);
	if (dayKey(d) === dayKey(yesterday)) return 'Yesterday';
	return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Initials for the contact avatar circle. */
export function initials(name: string): string {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) return '?';
	if (parts.length === 1) return (parts[0]?.charAt(0) ?? '?').toUpperCase();
	return `${parts[0]?.charAt(0) ?? ''}${parts[parts.length - 1]?.charAt(0) ?? ''}`.toUpperCase();
}

const AVATAR_GRADIENTS = [
	'from-[#5ac8fa] to-[#007aff]',
	'from-[#64d2ff] to-[#5e5ce6]',
	'from-[#34c759] to-[#30b0c7]',
	'from-[#ff9f0a] to-[#ff6b35]',
	'from-[#8e8e93] to-[#636366]',
] as const;

/** Deterministic Apple-style gradient class for monogram avatars. */
export function avatarGradient(name: string): string {
	let hash = 0;
	for (let i = 0; i < name.length; i += 1) {
		hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
	}
	return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length] ?? AVATAR_GRADIENTS[0];
}

export interface MergeCloudMessagesResult {
	conversations: Conversation[];
	newIncoming: CloudMessageRecord[];
	changed: boolean;
}

/**
 * Merge live @ilmi.os cloud records into local conversations idempotently.
 * Deduplicates by `cloud:<id>`, creates threads keyed by `cloud:<peer>`, and
 * reports newly received messages from peers for OS notifications.
 */
export function mergeCloudMessages(
	convos: Conversation[],
	records: readonly CloudMessageRecord[],
	myHandle: string
): MergeCloudMessagesResult {
	const me = myHandle.trim().toLowerCase();
	if (!me || records.length === 0) {
		return { conversations: convos, newIncoming: [], changed: false };
	}

	const byPeer = new Map<string, CloudMessageRecord[]>();
	for (const rec of records) {
		const from = rec.fromHandle.trim().toLowerCase();
		const to = rec.toHandle.trim().toLowerCase();
		const peer = from === me ? to : from;
		if (!peer) continue;
		const bucket = byPeer.get(peer);
		if (bucket) bucket.push(rec);
		else byPeer.set(peer, [rec]);
	}

	let changed = false;
	const newIncoming: CloudMessageRecord[] = [];
	const updated = convos.map(c => ({ ...c, messages: [...c.messages] }));
	const touchedIds = new Set<string>();

	for (const [peer, peerRecords] of byPeer.entries()) {
		const sorted = [...peerRecords].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
		const cloudId = `cloud:${peer}`;
		let thread = updated.find(c => c.id === cloudId || parseIlmiAddress(c.name) === peer);
		let createdThread = false;
		if (!thread) {
			thread = {
				id: cloudId,
				name: formatIlmiAddress(peer) || `${peer}@ilmi.os`,
				read: true,
				messages: [],
			};
			createdThread = true;
		}

		const seenMsgIds = new Set(thread.messages.map(m => m.id));
		let threadChanged = false;
		for (const rec of sorted) {
			const msgId = `cloud:${rec.id}`;
			if (seenMsgIds.has(msgId)) continue;
			seenMsgIds.add(msgId);
			const fromMe = rec.fromHandle.trim().toLowerCase() === me;
			thread.messages.push({
				id: msgId,
				fromMe,
				text: rec.body,
				sentAt: rec.createdAt,
			});
			threadChanged = true;
			if (!fromMe) {
				thread.read = false;
				newIncoming.push(rec);
			}
		}

		if (threadChanged) {
			thread.messages.sort((a, b) => a.sentAt.localeCompare(b.sentAt));
			if (createdThread) {
				updated.unshift(thread);
			}
			touchedIds.add(thread.id);
			changed = true;
		}
	}

	if (!changed) {
		return { conversations: convos, newIncoming: [], changed: false };
	}

	// Float newly updated threads to the top while preserving order of untouched ones
	const touched = updated.filter(c => touchedIds.has(c.id));
	const rest = updated.filter(c => !touchedIds.has(c.id));
	return {
		conversations: [...touched, ...rest],
		newIncoming,
		changed: true,
	};
}
