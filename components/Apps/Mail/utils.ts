import { Email, Mailbox } from './types';
import { formatIlmiAddress, type CloudMailRecord } from '../../../utils/ilmiCloud/protocol';

export const STORAGE_KEY = 'ilmi_mail_data_v1';

export const SEED_EMAILS: Email[] = [
	{
		id: 'welcome-ilmi',
		from: 'Zulilmi',
		subject: 'halo bro, selamat datang di iLmi OS',
		preview:
			'halo bro, makasih ya udah mampir ke iLmi OS. ini workspace simulasi macOS sama iOS yang kubuat sendiri. santai aja, coba buka-buka appnya kayak Maps, Music, Photos, Camera, sampai Terminal. kalau mau kirim mail beneran ke user lain juga bisa pakai alamat @handle@ilmi.os. enjoy bro!',
		date: 'Today',
		read: false,
		mailbox: 'inbox',
		isVip: true,
	},
];

export const MOCK_MAILBOXES_STATIC: Mailbox[] = [
	{ id: 'all_inboxes', name: 'All Inboxes', icon: 'layer-group', type: 'smart' },
	{ id: 'icloud', name: 'iCloud', icon: 'cloud', type: 'account' },
	{ id: 'gmail', name: 'Gmail', icon: 'google', type: 'account' },
	{ id: 'yahoo', name: 'Yahoo!', icon: 'yahoo', type: 'account' },
	{ id: 'vip', name: 'VIP', icon: 'star', type: 'smart' },
	{ id: 'flagged', name: 'Flagged', icon: 'flag', type: 'smart' },
	{ id: 'drafts', name: 'Drafts', icon: 'file-alt', type: 'folder' },
	{ id: 'sent', name: 'Sent', icon: 'paper-plane', type: 'folder' },
	{ id: 'junk', name: 'Junk', icon: 'times-circle', type: 'folder' },
	{ id: 'trash', name: 'Trash', icon: 'trash-alt', type: 'folder' },
	{ id: 'archive', name: 'Archive', icon: 'archive', type: 'folder' },
];

export const ACCOUNT_FOLDERS: Mailbox[] = [
	{ id: 'inbox', name: 'Inbox', icon: 'inbox', type: 'folder' },
	{ id: 'drafts', name: 'Drafts', icon: 'file', type: 'folder' },
	{ id: 'sent', name: 'Sent', icon: 'paper-plane', type: 'folder' },
	{ id: 'junk', name: 'Junk', icon: 'times-circle', type: 'folder' },
	{ id: 'trash', name: 'Trash', icon: 'trash-alt', type: 'folder' },
	{ id: 'archive', name: 'Archive', icon: 'archive', type: 'folder' },
];

function isValidEmail(record: unknown): record is Email {
	if (typeof record !== 'object' || record === null) return false;
	const item = record as Record<string, unknown>;
	return (
		typeof item.id === 'string' &&
		typeof item.from === 'string' &&
		typeof item.subject === 'string' &&
		typeof item.preview === 'string' &&
		typeof item.date === 'string' &&
		typeof item.read === 'boolean' &&
		typeof item.mailbox === 'string'
	);
}

/** Decode stored emails. Malformed payloads fall back to seeds without crashing. */
export function decodeEmails(payload: unknown): Email[] | null {
	if (!Array.isArray(payload)) return null;
	const emails: Email[] = [];
	for (const record of payload) {
		if (!isValidEmail(record)) return null;
		emails.push(record);
	}
	return emails;
}

export type MailLoadStatus = 'ok' | 'absent' | 'invalid' | 'unavailable';

export interface MailLoadResult {
	emails: Email[];
	status: MailLoadStatus;
}

export const loadEmailsResult = (): MailLoadResult => {
	if (typeof window === 'undefined') return { emails: SEED_EMAILS, status: 'unavailable' };
	let stored: string | null;
	try {
		stored = window.localStorage.getItem(STORAGE_KEY);
	} catch (e) {
		console.warn('[Mail] storage unavailable, using seeds', e);
		return { emails: SEED_EMAILS, status: 'unavailable' };
	}
	if (stored === null) return { emails: SEED_EMAILS, status: 'absent' };
	try {
		const decoded = decodeEmails(JSON.parse(stored));
		if (!decoded) {
			console.warn('[Mail] stored data failed validation, using seeds');
			return { emails: SEED_EMAILS, status: 'invalid' };
		}
		return { emails: decoded, status: 'ok' };
	} catch (e) {
		console.warn('[Mail] failed to load emails, using seeds', e);
		return { emails: SEED_EMAILS, status: 'invalid' };
	}
};

export const loadEmails = (): Email[] => loadEmailsResult().emails;

/** Returns true when the emails were actually persisted. */
export const saveEmails = (emails: Email[]): boolean => {
	if (typeof window === 'undefined') return false;
	try {
		window.localStorage.setItem(STORAGE_KEY, JSON.stringify(emails));
		return true;
	} catch (e) {
		console.warn('[Mail] failed to save emails', e);
		return false;
	}
};

function formatCloudMailDate(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return 'Now';
	return d.toLocaleDateString('en-US', {
		month: 'numeric',
		day: 'numeric',
		year: '2-digit',
	});
}

export interface MergeCloudMailsResult {
	emails: Email[];
	newIncoming: CloudMailRecord[];
	changed: boolean;
}

/**
 * Merge live incoming @ilmi.os mail records into local emails idempotently.
 * Deduplicates by `cloud-mail:<id>` and prepends new unread messages to Inbox.
 */
export function mergeCloudMails(
	emails: Email[],
	records: readonly CloudMailRecord[]
): MergeCloudMailsResult {
	if (records.length === 0) {
		return { emails, newIncoming: [], changed: false };
	}

	const existingIds = new Set(emails.map(e => e.id));
	const added: Email[] = [];
	const newIncoming: CloudMailRecord[] = [];

	// Process oldest -> newest so newest ends up at index 0
	const sorted = [...records].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
	for (const rec of sorted) {
		const id = `cloud-mail:${rec.id}`;
		if (existingIds.has(id)) continue;
		existingIds.add(id);
		const fromAddr = formatIlmiAddress(rec.fromHandle) || `${rec.fromHandle}@ilmi.os`;
		const toAddr = formatIlmiAddress(rec.toHandle) || `${rec.toHandle}@ilmi.os`;
		const cleanName = rec.fromName.trim();
		const fromDisplay =
			cleanName && cleanName.toLowerCase() !== rec.fromHandle.toLowerCase()
				? `${cleanName} <${fromAddr}>`
				: fromAddr;
		added.unshift({
			id,
			from: fromDisplay,
			to: toAddr,
			subject: rec.subject,
			preview: rec.body,
			date: formatCloudMailDate(rec.createdAt),
			read: false,
			mailbox: 'inbox',
		});
		newIncoming.push(rec);
	}

	if (added.length === 0) {
		return { emails, newIncoming: [], changed: false };
	}
	return {
		emails: [...added, ...emails],
		newIncoming,
		changed: true,
	};
}
