import {
	ClientRateLimiter,
	isTapbackKind,
	sanitizeMailBody,
	sanitizeMailSubject,
	sanitizeMessageBody,
	type CloudIdentity,
	type CloudMailRecord,
	type CloudMessageRecord,
	type LoungeMessageRecord,
	type MessageReaction,
	type TapbackKind,
} from './protocol';
import { pingRecipientInbox } from './realtime';
import { CLOUD_UNCONFIGURED_ERROR, getSupabaseClient, normalizeDisplayName } from './supabase';

const messageRateLimiter = new ClientRateLimiter(20, 60_000);
const loungeRateLimiter = new ClientRateLimiter(18, 60_000);
const mailRateLimiter = new ClientRateLimiter(10, 60_000);
const reactionRateLimiter = new ClientRateLimiter(30, 60_000);

function mapMessageRow(row: Record<string, unknown>): CloudMessageRecord | null {
	if (
		typeof row.id !== 'string' ||
		typeof row.from_handle !== 'string' ||
		typeof row.to_handle !== 'string' ||
		typeof row.body !== 'string' ||
		typeof row.created_at !== 'string'
	) {
		return null;
	}
	return {
		id: row.id,
		fromHandle: row.from_handle,
		toHandle: row.to_handle,
		body: row.body,
		createdAt: row.created_at,
	};
}

function mapMailRow(row: Record<string, unknown>): CloudMailRecord | null {
	if (
		typeof row.id !== 'string' ||
		typeof row.from_handle !== 'string' ||
		typeof row.from_name !== 'string' ||
		typeof row.to_handle !== 'string' ||
		typeof row.subject !== 'string' ||
		typeof row.body !== 'string' ||
		typeof row.created_at !== 'string'
	) {
		return null;
	}
	return {
		id: row.id,
		fromHandle: row.from_handle,
		fromName: row.from_name,
		toHandle: row.to_handle,
		subject: row.subject,
		body: row.body,
		createdAt: row.created_at,
	};
}

function mapLoungeRow(row: Record<string, unknown>): LoungeMessageRecord | null {
	if (
		typeof row.id !== 'string' ||
		typeof row.from_handle !== 'string' ||
		typeof row.from_name !== 'string' ||
		typeof row.body !== 'string' ||
		typeof row.created_at !== 'string'
	) {
		return null;
	}
	return {
		id: row.id,
		fromHandle: row.from_handle,
		fromName: row.from_name,
		body: row.body,
		createdAt: row.created_at,
	};
}

export async function fetchCloudMessages(
	identity: CloudIdentity,
	since?: string
): Promise<CloudMessageRecord[]> {
	const client = await getSupabaseClient();
	if (!client) return [];
	try {
		const { data, error } = await client.rpc('ilmi_fetch_messages', {
			p_handle: identity.handle,
			p_token_hash: identity.tokenHash,
			p_since: since ?? null,
		});
		if (error) {
			console.warn('[ilmiCloud] fetchCloudMessages failed', error);
			return [];
		}
		if (!Array.isArray(data)) return [];
		return data
			.map(item =>
				item && typeof item === 'object' ? mapMessageRow(item as Record<string, unknown>) : null
			)
			.filter((item): item is CloudMessageRecord => item !== null);
	} catch (error) {
		console.warn('[ilmiCloud] fetchCloudMessages threw', error);
		return [];
	}
}

export async function fetchCloudMails(
	identity: CloudIdentity,
	since?: string
): Promise<CloudMailRecord[]> {
	const client = await getSupabaseClient();
	if (!client) return [];
	try {
		const { data, error } = await client.rpc('ilmi_fetch_mails', {
			p_handle: identity.handle,
			p_token_hash: identity.tokenHash,
			p_since: since ?? null,
		});
		if (error) {
			console.warn('[ilmiCloud] fetchCloudMails failed', error);
			return [];
		}
		if (!Array.isArray(data)) return [];
		return data
			.map(item =>
				item && typeof item === 'object' ? mapMailRow(item as Record<string, unknown>) : null
			)
			.filter((item): item is CloudMailRecord => item !== null);
	} catch (error) {
		console.warn('[ilmiCloud] fetchCloudMails threw', error);
		return [];
	}
}

export async function sendCloudMessageRpc(
	identity: CloudIdentity,
	toHandle: string,
	rawBody: string
): Promise<{ ok: boolean; record?: CloudMessageRecord; error?: string }> {
	const body = sanitizeMessageBody(rawBody);
	if (!body) return { ok: false, error: 'Message cannot be empty.' };
	if (!messageRateLimiter.tryConsume()) {
		return { ok: false, error: 'Sending too fast — wait a few seconds and try again.' };
	}
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };

	try {
		const { data, error } = await client.rpc('ilmi_send_message', {
			p_from_handle: identity.handle,
			p_token_hash: identity.tokenHash,
			p_to_handle: toHandle,
			p_body: body,
		});
		if (error || !data || typeof data !== 'object') {
			if (error) console.warn('[ilmiCloud] sendCloudMessageRpc failed', error);
			return { ok: false, error: 'Could not deliver message.' };
		}
		const record = mapMessageRow(data as Record<string, unknown>);
		if (!record) return { ok: false, error: 'Invalid server response.' };

		void pingRecipientInbox(client, toHandle, 'new_message');
		return { ok: true, record };
	} catch (error) {
		console.warn('[ilmiCloud] sendCloudMessageRpc threw', error);
		return { ok: false, error: 'Could not deliver message.' };
	}
}

export async function sendCloudMailRpc(
	identity: CloudIdentity,
	fromName: string,
	toHandle: string,
	rawSubject: string,
	rawBody: string
): Promise<{ ok: boolean; record?: CloudMailRecord; error?: string }> {
	const subject = sanitizeMailSubject(rawSubject);
	const body = sanitizeMailBody(rawBody);
	if (!body) return { ok: false, error: 'Email body cannot be empty.' };
	if (!mailRateLimiter.tryConsume()) {
		return { ok: false, error: 'Sending too fast — wait a few seconds and try again.' };
	}
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };

	try {
		const { data, error } = await client.rpc('ilmi_send_mail', {
			p_from_handle: identity.handle,
			p_from_name: normalizeDisplayName(fromName, identity.handle),
			p_token_hash: identity.tokenHash,
			p_to_handle: toHandle,
			p_subject: subject,
			p_body: body,
		});
		if (error || !data || typeof data !== 'object') {
			if (error) console.warn('[ilmiCloud] sendCloudMailRpc failed', error);
			return { ok: false, error: 'Could not deliver email.' };
		}
		const record = mapMailRow(data as Record<string, unknown>);
		if (!record) return { ok: false, error: 'Invalid server response.' };

		void pingRecipientInbox(client, toHandle, 'new_mail');
		return { ok: true, record };
	} catch (error) {
		console.warn('[ilmiCloud] sendCloudMailRpc threw', error);
		return { ok: false, error: 'Could not deliver email.' };
	}
}

export async function fetchCloudLoungeMessages(limit = 80): Promise<LoungeMessageRecord[]> {
	const client = await getSupabaseClient();
	if (!client) return [];
	try {
		const { data, error } = await client
			.from('ilmi_lounge_messages')
			.select('id, from_handle, from_name, body, created_at')
			.order('created_at', { ascending: false })
			.limit(limit);
		if (error) {
			console.warn('[ilmiCloud] fetchCloudLoungeMessages failed', error);
			return [];
		}
		if (!Array.isArray(data)) return [];
		return data
			.map(item =>
				item && typeof item === 'object' ? mapLoungeRow(item as Record<string, unknown>) : null
			)
			.filter((item): item is LoungeMessageRecord => item !== null)
			.reverse();
	} catch (error) {
		console.warn('[ilmiCloud] fetchCloudLoungeMessages threw', error);
		return [];
	}
}

export async function sendCloudLoungeMessageRpc(
	identity: CloudIdentity,
	fromName: string,
	rawBody: string
): Promise<{ ok: boolean; record?: LoungeMessageRecord; error?: string }> {
	const body = sanitizeMessageBody(rawBody);
	if (!body) return { ok: false, error: 'Message cannot be empty.' };
	if (!loungeRateLimiter.tryConsume()) {
		return { ok: false, error: 'Sending too fast — wait a few seconds and try again.' };
	}
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };

	try {
		const { data, error } = await client.rpc('ilmi_send_lounge_message', {
			p_from_handle: identity.handle,
			p_from_name: normalizeDisplayName(fromName, identity.handle),
			p_token_hash: identity.tokenHash,
			p_body: body,
		});
		if (error || !data || typeof data !== 'object') {
			if (error) console.warn('[ilmiCloud] sendCloudLoungeMessageRpc failed', error);
			return { ok: false, error: 'Could not post to iLmi Lounge.' };
		}
		const record = mapLoungeRow(data as Record<string, unknown>);
		if (!record) return { ok: false, error: 'Invalid server response.' };
		return { ok: true, record };
	} catch (error) {
		console.warn('[ilmiCloud] sendCloudLoungeMessageRpc threw', error);
		return { ok: false, error: 'Could not post to iLmi Lounge.' };
	}
}

export async function fetchCloudReactions(
	messageIds: readonly string[]
): Promise<MessageReaction[]> {
	if (messageIds.length === 0) return [];
	const client = await getSupabaseClient();
	if (!client) return [];
	const uniqueIds = Array.from(new Set(messageIds)).slice(0, 150);
	try {
		const { data, error } = await client
			.from('ilmi_reactions')
			.select('message_id, from_handle, reaction')
			.in('message_id', uniqueIds);
		if (error) {
			console.warn('[ilmiCloud] fetchCloudReactions failed', error);
			return [];
		}
		if (!Array.isArray(data)) return [];
		const result: MessageReaction[] = [];
		for (const row of data) {
			if (!row || typeof row !== 'object') continue;
			const r = row as Record<string, unknown>;
			if (
				typeof r.message_id === 'string' &&
				typeof r.from_handle === 'string' &&
				isTapbackKind(r.reaction)
			) {
				result.push({
					messageId: r.message_id,
					fromHandle: r.from_handle,
					reaction: r.reaction,
				});
			}
		}
		return result;
	} catch (error) {
		console.warn('[ilmiCloud] fetchCloudReactions threw', error);
		return [];
	}
}

export async function toggleCloudReactionRpc(
	identity: CloudIdentity,
	messageId: string,
	reaction: TapbackKind,
	targetPeerHandle?: string
): Promise<{ ok: boolean; error?: string }> {
	if (!reactionRateLimiter.tryConsume()) {
		return { ok: false, error: 'Reacting too fast — wait a moment.' };
	}
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };

	try {
		const { error } = await client.rpc('ilmi_toggle_reaction', {
			p_from_handle: identity.handle,
			p_token_hash: identity.tokenHash,
			p_message_id: messageId,
			p_reaction: reaction,
		});
		if (error) {
			console.warn('[ilmiCloud] toggleCloudReactionRpc failed', error);
			return { ok: false, error: 'Could not update reaction.' };
		}
		if (targetPeerHandle) {
			void pingRecipientInbox(client, targetPeerHandle, 'reaction_ping', { messageId });
		}
		return { ok: true };
	} catch (error) {
		console.warn('[ilmiCloud] toggleCloudReactionRpc threw', error);
		return { ok: false, error: 'Could not update reaction.' };
	}
}
