import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
	ClientRateLimiter,
	fuzzMapCoord,
	getCloudConfig,
	isPlausibleFlappyScore,
	isSafeAvatarDataUrl,
	isSafeSharedPhotoDataUrl,
	isTapbackKind,
	parseSharePlaySession,
	sanitizeCityLabel,
	sanitizeMailBody,
	sanitizeMailSubject,
	sanitizeMapPinNote,
	sanitizeMessageBody,
	sanitizePhotoCaption,
	sanitizeSharedNoteContent,
	sanitizeSharedNoteTitle,
	type CloudDirectoryProfile,
	type CloudIdentity,
	type CloudMailRecord,
	type CloudMessageRecord,
	type GameLeaderboardEntry,
	type LoungeMessageRecord,
	type MessageReaction,
	type OnlinePeer,
	type SharePlaySession,
	type SharedNoteRecord,
	type SharedPhotoRecord,
	type TapbackKind,
	type VisitorMapPin,
} from './protocol';

let clientPromise: Promise<SupabaseClient | null> | null = null;
const messageRateLimiter = new ClientRateLimiter(20, 60_000);
const loungeRateLimiter = new ClientRateLimiter(18, 60_000);
const mailRateLimiter = new ClientRateLimiter(10, 60_000);
const reactionRateLimiter = new ClientRateLimiter(30, 60_000);
const sharedNoteCreateRateLimiter = new ClientRateLimiter(10, 60_000);
const sharedNoteUpdateRateLimiter = new ClientRateLimiter(40, 60_000);
const sharedPhotoRateLimiter = new ClientRateLimiter(5, 60_000);
const gameScoreRateLimiter = new ClientRateLimiter(12, 60_000);

async function getSupabaseClient(): Promise<SupabaseClient | null> {
	const config = getCloudConfig();
	if (!config) return null;
	if (!clientPromise) {
		clientPromise = import('@supabase/supabase-js')
			.then(({ createClient }) =>
				createClient(config.url, config.anonKey, {
					auth: { persistSession: false, autoRefreshToken: false },
					realtime: { params: { eventsPerSecond: 5 } },
				})
			)
			.catch(() => {
				clientPromise = null;
				return null;
			});
	}
	return clientPromise;
}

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

export async function claimCloudHandle(
	identity: CloudIdentity,
	displayName: string
): Promise<{ ok: boolean; taken?: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };
	const { data, error } = await client.rpc('ilmi_claim_handle', {
		p_handle: identity.handle,
		p_display_name: displayName.trim().slice(0, 40) || identity.handle,
		p_token_hash: identity.tokenHash,
	});
	if (error) {
		return { ok: false, error: error.message };
	}
	if (data !== true) {
		return { ok: false, taken: true, error: `@${identity.handle} is already claimed by another user.` };
	}
	return { ok: true };
}

export async function verifyCloudAccount(
	identity: CloudIdentity
): Promise<{ ok: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };
	const { data, error } = await client.rpc('ilmi_verify_account', {
		p_handle: identity.handle,
		p_token_hash: identity.tokenHash,
	});
	if (error) return { ok: false, error: error.message };
	if (data !== true) {
		return { ok: false, error: 'Invalid Sync Key or account does not exist.' };
	}
	return { ok: true };
}

export async function fetchCloudProfile(
	handle: string
): Promise<{ displayName: string; avatarUrl: string } | null> {
	const client = await getSupabaseClient();
	if (!client) return null;
	const { data, error } = await client
		.from('ilmi_profiles')
		.select('display_name, avatar_url')
		.eq('handle', handle)
		.maybeSingle();
	if (error || !data || typeof data !== 'object') return null;
	const r = data as Record<string, unknown>;
	const displayName = typeof r.display_name === 'string' ? r.display_name.trim() : '';
	const avatarUrl = isSafeAvatarDataUrl(r.avatar_url) ? r.avatar_url : '';
	return { displayName: displayName || handle, avatarUrl };
}

export async function updateCloudProfileRpc(
	identity: CloudIdentity,
	displayName: string,
	avatarUrl: string
): Promise<{ ok: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };
	const safeAvatar = isSafeAvatarDataUrl(avatarUrl) ? avatarUrl : '';
	const { data, error } = await client.rpc('ilmi_update_profile', {
		p_handle: identity.handle,
		p_token_hash: identity.tokenHash,
		p_display_name: displayName.trim().slice(0, 40) || identity.handle,
		p_avatar_url: safeAvatar,
	});
	if (error || data !== true) {
		return { ok: false, error: error?.message ?? 'Could not update cloud profile.' };
	}
	return { ok: true };
}

export async function fetchCloudContacts(identity: CloudIdentity): Promise<unknown> {
	const client = await getSupabaseClient();
	if (!client) return null;
	const { data, error } = await client.rpc('ilmi_fetch_contacts', {
		p_handle: identity.handle,
		p_token_hash: identity.tokenHash,
	});
	if (error) return null;
	return data ?? null;
}

export async function saveCloudContactsRpc(
	identity: CloudIdentity,
	contacts: readonly unknown[]
): Promise<{ ok: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };
	const { data, error } = await client.rpc('ilmi_save_contacts', {
		p_handle: identity.handle,
		p_token_hash: identity.tokenHash,
		p_contacts: contacts,
	});
	if (error || data !== true) {
		return { ok: false, error: error?.message ?? 'Could not sync contacts to cloud.' };
	}
	return { ok: true };
}

export async function fetchCloudMessages(
	identity: CloudIdentity,
	since?: string
): Promise<CloudMessageRecord[]> {
	const client = await getSupabaseClient();
	if (!client) return [];
	const { data, error } = await client.rpc('ilmi_fetch_messages', {
		p_handle: identity.handle,
		p_token_hash: identity.tokenHash,
		p_since: since ?? null,
	});
	if (error || !Array.isArray(data)) return [];
	return data
		.map(item =>
			item && typeof item === 'object' ? mapMessageRow(item as Record<string, unknown>) : null
		)
		.filter((item): item is CloudMessageRecord => item !== null);
}

export async function fetchCloudMails(
	identity: CloudIdentity,
	since?: string
): Promise<CloudMailRecord[]> {
	const client = await getSupabaseClient();
	if (!client) return [];
	const { data, error } = await client.rpc('ilmi_fetch_mails', {
		p_handle: identity.handle,
		p_token_hash: identity.tokenHash,
		p_since: since ?? null,
	});
	if (error || !Array.isArray(data)) return [];
	return data
		.map(item =>
			item && typeof item === 'object' ? mapMailRow(item as Record<string, unknown>) : null
		)
		.filter((item): item is CloudMailRecord => item !== null);
}

async function pingRecipientInbox(
	client: SupabaseClient,
	toHandle: string,
	event: 'new_message' | 'new_mail' | 'dm_typing' | 'reaction_ping',
	payload: Record<string, unknown> = { ts: Date.now() }
): Promise<void> {
	const channel = client.channel(`ilmi:inbox:${toHandle}`);
	try {
		await new Promise<void>(resolve => {
			const timeout = setTimeout(resolve, 1500);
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
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };

	const { data, error } = await client.rpc('ilmi_send_message', {
		p_from_handle: identity.handle,
		p_token_hash: identity.tokenHash,
		p_to_handle: toHandle,
		p_body: body,
	});
	if (error || !data || typeof data !== 'object') {
		return { ok: false, error: error?.message ?? 'Could not deliver message.' };
	}
	const record = mapMessageRow(data as Record<string, unknown>);
	if (!record) return { ok: false, error: 'Invalid server response.' };

	void pingRecipientInbox(client, toHandle, 'new_message');
	return { ok: true, record };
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
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };

	const { data, error } = await client.rpc('ilmi_send_mail', {
		p_from_handle: identity.handle,
		p_from_name: fromName.trim().slice(0, 40) || identity.handle,
		p_token_hash: identity.tokenHash,
		p_to_handle: toHandle,
		p_subject: subject,
		p_body: body,
	});
	if (error || !data || typeof data !== 'object') {
		return { ok: false, error: error?.message ?? 'Could not deliver email.' };
	}
	const record = mapMailRow(data as Record<string, unknown>);
	if (!record) return { ok: false, error: 'Invalid server response.' };

	void pingRecipientInbox(client, toHandle, 'new_mail');
	return { ok: true, record };
}

export interface CloudSubscriptionHandle {
	disconnect: () => void;
	broadcastLobby: (event: string, payload: Record<string, unknown>) => void;
	updatePresence: (displayName: string) => void;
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

export async function fetchCloudDirectory(): Promise<CloudDirectoryProfile[]> {
	const client = await getSupabaseClient();
	if (!client) return [];
	const { data, error } = await client
		.from('ilmi_profiles')
		.select('handle, display_name, last_seen_at, avatar_url')
		.order('last_seen_at', { ascending: false })
		.limit(40);
	if (error || !Array.isArray(data)) return [];
	const profiles: CloudDirectoryProfile[] = [];
	for (const row of data) {
		if (!row || typeof row !== 'object') continue;
		const r = row as Record<string, unknown>;
		if (
			typeof r.handle === 'string' &&
			typeof r.display_name === 'string' &&
			typeof r.last_seen_at === 'string'
		) {
			const avatarUrl = isSafeAvatarDataUrl(r.avatar_url) && r.avatar_url ? r.avatar_url : undefined;
			profiles.push({
				handle: r.handle,
				displayName: r.display_name,
				lastSeenAt: r.last_seen_at,
				avatarUrl,
			});
		}
	}
	return profiles;
}

export async function fetchCloudLoungeMessages(limit = 80): Promise<LoungeMessageRecord[]> {
	const client = await getSupabaseClient();
	if (!client) return [];
	const { data, error } = await client
		.from('ilmi_lounge_messages')
		.select('id, from_handle, from_name, body, created_at')
		.order('created_at', { ascending: false })
		.limit(limit);
	if (error || !Array.isArray(data)) return [];
	return data
		.map(item =>
			item && typeof item === 'object' ? mapLoungeRow(item as Record<string, unknown>) : null
		)
		.filter((item): item is LoungeMessageRecord => item !== null)
		.reverse();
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
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };

	const { data, error } = await client.rpc('ilmi_send_lounge_message', {
		p_from_handle: identity.handle,
		p_from_name: fromName.trim().slice(0, 40) || identity.handle,
		p_token_hash: identity.tokenHash,
		p_body: body,
	});
	if (error || !data || typeof data !== 'object') {
		return { ok: false, error: error?.message ?? 'Could not post to iLmi Lounge.' };
	}
	const record = mapLoungeRow(data as Record<string, unknown>);
	if (!record) return { ok: false, error: 'Invalid server response.' };
	return { ok: true, record };
}

export async function fetchCloudReactions(
	messageIds: readonly string[]
): Promise<MessageReaction[]> {
	if (messageIds.length === 0) return [];
	const client = await getSupabaseClient();
	if (!client) return [];
	const uniqueIds = Array.from(new Set(messageIds)).slice(0, 150);
	const { data, error } = await client
		.from('ilmi_reactions')
		.select('message_id, from_handle, reaction')
		.in('message_id', uniqueIds);
	if (error || !Array.isArray(data)) return [];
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
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };

	const { error } = await client.rpc('ilmi_toggle_reaction', {
		p_from_handle: identity.handle,
		p_token_hash: identity.tokenHash,
		p_message_id: messageId,
		p_reaction: reaction,
	});
	if (error) {
		return { ok: false, error: error.message };
	}
	if (targetPeerHandle) {
		void pingRecipientInbox(client, targetPeerHandle, 'reaction_ping', { messageId });
	}
	return { ok: true };
}

function mapSharedNoteRow(row: Record<string, unknown>): SharedNoteRecord | null {
	if (
		typeof row.id !== 'string' ||
		typeof row.title !== 'string' ||
		typeof row.content !== 'string' ||
		typeof row.owner_handle !== 'string' ||
		typeof row.updated_by_handle !== 'string' ||
		typeof row.updated_by_name !== 'string' ||
		typeof row.is_pinned !== 'boolean' ||
		typeof row.created_at !== 'string' ||
		typeof row.updated_at !== 'string'
	) {
		return null;
	}
	return {
		id: row.id,
		title: row.title,
		content: row.content,
		ownerHandle: row.owner_handle,
		updatedByHandle: row.updated_by_handle,
		updatedByName: row.updated_by_name,
		isPinned: row.is_pinned,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

export async function fetchCloudSharedNotes(limit = 40): Promise<SharedNoteRecord[]> {
	const client = await getSupabaseClient();
	if (!client) return [];
	const { data, error } = await client
		.from('ilmi_shared_notes')
		.select(
			'id, title, content, owner_handle, updated_by_handle, updated_by_name, is_pinned, created_at, updated_at'
		)
		.order('is_pinned', { ascending: false })
		.order('updated_at', { ascending: false })
		.limit(limit);
	if (error || !Array.isArray(data)) return [];
	return data
		.map(item =>
			item && typeof item === 'object' ? mapSharedNoteRow(item as Record<string, unknown>) : null
		)
		.filter((item): item is SharedNoteRecord => item !== null);
}

export async function createCloudSharedNoteRpc(
	identity: CloudIdentity,
	displayName: string,
	rawTitle: string,
	rawContent: string
): Promise<{ ok: boolean; record?: SharedNoteRecord; error?: string }> {
	if (!sharedNoteCreateRateLimiter.tryConsume()) {
		return { ok: false, error: 'Creating notes too fast — wait a few seconds.' };
	}
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };

	const { data, error } = await client.rpc('ilmi_create_shared_note', {
		p_handle: identity.handle,
		p_name: displayName.trim().slice(0, 40) || identity.handle,
		p_token_hash: identity.tokenHash,
		p_title: sanitizeSharedNoteTitle(rawTitle),
		p_content: sanitizeSharedNoteContent(rawContent),
	});
	if (error || !data || typeof data !== 'object') {
		return { ok: false, error: error?.message ?? 'Could not create shared note.' };
	}
	const record = mapSharedNoteRow(data as Record<string, unknown>);
	if (!record) return { ok: false, error: 'Invalid server response.' };
	return { ok: true, record };
}

export async function updateCloudSharedNoteRpc(
	identity: CloudIdentity,
	displayName: string,
	id: string,
	rawTitle: string,
	rawContent: string
): Promise<{ ok: boolean; record?: SharedNoteRecord; error?: string }> {
	if (!sharedNoteUpdateRateLimiter.tryConsume()) {
		return { ok: false, error: 'Saving too fast — wait a moment.' };
	}
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };

	const { data, error } = await client.rpc('ilmi_update_shared_note', {
		p_id: id,
		p_handle: identity.handle,
		p_name: displayName.trim().slice(0, 40) || identity.handle,
		p_token_hash: identity.tokenHash,
		p_title: sanitizeSharedNoteTitle(rawTitle),
		p_content: sanitizeSharedNoteContent(rawContent),
	});
	if (error || !data || typeof data !== 'object') {
		return { ok: false, error: error?.message ?? 'Could not save shared note.' };
	}
	const record = mapSharedNoteRow(data as Record<string, unknown>);
	if (!record) return { ok: false, error: 'Invalid server response.' };
	return { ok: true, record };
}

export async function deleteCloudSharedNoteRpc(
	identity: CloudIdentity,
	id: string
): Promise<{ ok: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };

	const { data, error } = await client.rpc('ilmi_delete_shared_note', {
		p_id: id,
		p_handle: identity.handle,
		p_token_hash: identity.tokenHash,
	});
	if (error) return { ok: false, error: error.message };
	if (data !== true) {
		return { ok: false, error: 'Only the note owner can delete an unpinned shared note.' };
	}
	return { ok: true };
}

function mapSharedPhotoRow(
	row: Record<string, unknown>,
	likesByPhoto: Map<string, string[]>
): SharedPhotoRecord | null {
	if (
		typeof row.id !== 'string' ||
		typeof row.owner_handle !== 'string' ||
		typeof row.owner_name !== 'string' ||
		!isSafeSharedPhotoDataUrl(row.image_data) ||
		typeof row.caption !== 'string' ||
		typeof row.created_at !== 'string'
	) {
		return null;
	}
	return {
		id: row.id,
		ownerHandle: row.owner_handle,
		ownerName: row.owner_name,
		imageData: row.image_data,
		caption: row.caption,
		createdAt: row.created_at,
		likes: likesByPhoto.get(row.id) ?? [],
	};
}

export async function fetchCloudSharedPhotos(limit = 30): Promise<SharedPhotoRecord[]> {
	const client = await getSupabaseClient();
	if (!client) return [];
	const { data, error } = await client
		.from('ilmi_shared_photos')
		.select('id, owner_handle, owner_name, image_data, caption, created_at')
		.order('created_at', { ascending: false })
		.limit(limit);
	if (error || !Array.isArray(data) || data.length === 0) return [];

	const photoIds = data
		.map(r => (r && typeof r === 'object' ? (r as Record<string, unknown>).id : null))
		.filter((id): id is string => typeof id === 'string');

	const likesByPhoto = new Map<string, string[]>();
	if (photoIds.length > 0) {
		const { data: likeRows } = await client
			.from('ilmi_shared_photo_likes')
			.select('photo_id, from_handle')
			.in('photo_id', photoIds);
		if (Array.isArray(likeRows)) {
			for (const lr of likeRows) {
				if (!lr || typeof lr !== 'object') continue;
				const rec = lr as Record<string, unknown>;
				if (typeof rec.photo_id === 'string' && typeof rec.from_handle === 'string') {
					const arr = likesByPhoto.get(rec.photo_id) ?? [];
					arr.push(rec.from_handle);
					likesByPhoto.set(rec.photo_id, arr);
				}
			}
		}
	}

	return data
		.map(item =>
			item && typeof item === 'object'
				? mapSharedPhotoRow(item as Record<string, unknown>, likesByPhoto)
				: null
		)
		.filter((item): item is SharedPhotoRecord => item !== null);
}

export async function publishCloudSharedPhotoRpc(
	identity: CloudIdentity,
	displayName: string,
	imageData: string,
	rawCaption: string
): Promise<{ ok: boolean; record?: SharedPhotoRecord; error?: string }> {
	if (!isSafeSharedPhotoDataUrl(imageData)) {
		return { ok: false, error: 'Photo is too large or unsupported format.' };
	}
	if (!sharedPhotoRateLimiter.tryConsume()) {
		return { ok: false, error: 'Posting too fast — wait a few seconds.' };
	}
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };

	const { data, error } = await client.rpc('ilmi_publish_shared_photo', {
		p_handle: identity.handle,
		p_name: displayName.trim().slice(0, 40) || identity.handle,
		p_token_hash: identity.tokenHash,
		p_image_data: imageData,
		p_caption: sanitizePhotoCaption(rawCaption),
	});
	if (error || !data || typeof data !== 'object') {
		return { ok: false, error: error?.message ?? 'Could not share photo.' };
	}
	const record = mapSharedPhotoRow(data as Record<string, unknown>, new Map());
	if (!record) return { ok: false, error: 'Invalid server response.' };
	return { ok: true, record };
}

export async function toggleCloudSharedPhotoLikeRpc(
	identity: CloudIdentity,
	photoId: string
): Promise<{ ok: boolean; liked?: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };
	const { data, error } = await client.rpc('ilmi_toggle_shared_photo_like', {
		p_handle: identity.handle,
		p_token_hash: identity.tokenHash,
		p_photo_id: photoId,
	});
	if (error) return { ok: false, error: error.message };
	return { ok: true, liked: data === true };
}

export async function deleteCloudSharedPhotoRpc(
	identity: CloudIdentity,
	photoId: string
): Promise<{ ok: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };
	const { data, error } = await client.rpc('ilmi_delete_shared_photo', {
		p_handle: identity.handle,
		p_token_hash: identity.tokenHash,
		p_photo_id: photoId,
	});
	if (error) return { ok: false, error: error.message };
	if (data !== true) return { ok: false, error: 'Only the photo owner can delete it.' };
	return { ok: true };
}

function mapVisitorPinRow(row: Record<string, unknown>): VisitorMapPin | null {
	if (
		typeof row.owner_handle !== 'string' ||
		typeof row.owner_name !== 'string' ||
		typeof row.city_label !== 'string' ||
		typeof row.note !== 'string' ||
		typeof row.lat !== 'number' ||
		!Number.isFinite(row.lat) ||
		typeof row.lon !== 'number' ||
		!Number.isFinite(row.lon) ||
		typeof row.updated_at !== 'string'
	) {
		return null;
	}
	return {
		ownerHandle: row.owner_handle,
		ownerName: row.owner_name,
		cityLabel: row.city_label,
		note: row.note,
		lat: row.lat,
		lon: row.lon,
		updatedAt: row.updated_at,
	};
}

export async function fetchCloudMapPins(limit = 60): Promise<VisitorMapPin[]> {
	const client = await getSupabaseClient();
	if (!client) return [];
	const { data, error } = await client
		.from('ilmi_map_pins')
		.select('owner_handle, owner_name, city_label, note, lat, lon, updated_at')
		.order('updated_at', { ascending: false })
		.limit(limit);
	if (error || !Array.isArray(data)) return [];
	return data
		.map(item =>
			item && typeof item === 'object' ? mapVisitorPinRow(item as Record<string, unknown>) : null
		)
		.filter((item): item is VisitorMapPin => item !== null);
}

export async function upsertCloudMapPinRpc(
	identity: CloudIdentity,
	displayName: string,
	cityLabel: string,
	note: string,
	lat: number,
	lon: number
): Promise<{ ok: boolean; pin?: VisitorMapPin; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };
	const safeLat = fuzzMapCoord(Math.max(-85, Math.min(85, lat)));
	const safeLon = fuzzMapCoord(Math.max(-180, Math.min(180, lon)));

	const { data, error } = await client.rpc('ilmi_upsert_map_pin', {
		p_handle: identity.handle,
		p_name: displayName.trim().slice(0, 40) || identity.handle,
		p_token_hash: identity.tokenHash,
		p_city_label: sanitizeCityLabel(cityLabel),
		p_note: sanitizeMapPinNote(note),
		p_lat: safeLat,
		p_lon: safeLon,
	});
	if (error || !data || typeof data !== 'object') {
		return { ok: false, error: error?.message ?? 'Could not save check-in pin.' };
	}
	const pin = mapVisitorPinRow(data as Record<string, unknown>);
	if (!pin) return { ok: false, error: 'Invalid server response.' };
	return { ok: true, pin };
}

export async function deleteCloudMapPinRpc(
	identity: CloudIdentity
): Promise<{ ok: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };
	const { error } = await client.rpc('ilmi_delete_map_pin', {
		p_handle: identity.handle,
		p_token_hash: identity.tokenHash,
	});
	if (error) return { ok: false, error: error.message };
	return { ok: true };
}

function mapLeaderboardRow(row: Record<string, unknown>): GameLeaderboardEntry | null {
	if (
		typeof row.game_id !== 'string' ||
		typeof row.owner_handle !== 'string' ||
		typeof row.owner_name !== 'string' ||
		typeof row.best_score !== 'number' ||
		!Number.isFinite(row.best_score) ||
		typeof row.plays !== 'number' ||
		!Number.isFinite(row.plays) ||
		typeof row.updated_at !== 'string'
	) {
		return null;
	}
	return {
		gameId: row.game_id,
		ownerHandle: row.owner_handle,
		ownerName: row.owner_name,
		bestScore: row.best_score,
		plays: row.plays,
		updatedAt: row.updated_at,
	};
}

export async function fetchCloudLeaderboard(
	gameId: 'flappy' = 'flappy',
	limit = 25
): Promise<GameLeaderboardEntry[]> {
	const client = await getSupabaseClient();
	if (!client) return [];
	const { data, error } = await client
		.from('ilmi_game_scores')
		.select('game_id, owner_handle, owner_name, best_score, plays, updated_at')
		.eq('game_id', gameId)
		.order('best_score', { ascending: false })
		.order('updated_at', { ascending: true })
		.limit(limit);
	if (error || !Array.isArray(data)) return [];
	return data
		.map(item =>
			item && typeof item === 'object' ? mapLeaderboardRow(item as Record<string, unknown>) : null
		)
		.filter((item): item is GameLeaderboardEntry => item !== null);
}

export async function submitCloudGameScoreRpc(
	identity: CloudIdentity,
	displayName: string,
	gameId: 'flappy',
	score: number,
	durationMs: number
): Promise<{ ok: boolean; entry?: GameLeaderboardEntry; error?: string }> {
	const cleanScore = Math.floor(score);
	const cleanDuration = Math.floor(durationMs);
	if (!isPlausibleFlappyScore(cleanScore, cleanDuration)) {
		return { ok: false, error: 'Score did not pass validation.' };
	}
	if (!gameScoreRateLimiter.tryConsume()) {
		return { ok: false, error: 'Submitting too fast — wait a moment.' };
	}
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: 'Cloud relay is not configured.' };

	const { data, error } = await client.rpc('ilmi_submit_game_score', {
		p_handle: identity.handle,
		p_name: displayName.trim().slice(0, 40) || identity.handle,
		p_token_hash: identity.tokenHash,
		p_game_id: gameId,
		p_score: cleanScore,
		p_duration_ms: cleanDuration,
	});
	if (error || !data || typeof data !== 'object') {
		return { ok: false, error: error?.message ?? 'Could not save score.' };
	}
	const entry = mapLeaderboardRow(data as Record<string, unknown>);
	if (!entry) return { ok: false, error: 'Invalid server response.' };
	return { ok: true, entry };
}

export async function sendDmTypingPing(toHandle: string, fromHandle: string): Promise<void> {
	const client = await getSupabaseClient();
	if (!client) return;
	void pingRecipientInbox(client, toHandle, 'dm_typing', { fromHandle });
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
		},
		broadcastLobby: (event, payload) => {
			void lobby.send({ type: 'broadcast', event, payload });
		},
		updatePresence: displayName => {
			void lobby.track({
				handle: options.handle,
				displayName: displayName.trim().slice(0, 40) || options.handle,
				onlineAt: new Date().toISOString(),
			});
		},
	};
}
