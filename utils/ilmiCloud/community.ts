import {
	ClientRateLimiter,
	fuzzMapCoord,
	isPlausibleFlappyScore,
	isSafeSharedPhotoDataUrl,
	sanitizeCityLabel,
	sanitizeMapPinNote,
	sanitizePhotoCaption,
	sanitizeSharedNoteContent,
	sanitizeSharedNoteTitle,
	type CloudIdentity,
	type GameLeaderboardEntry,
	type SharedNoteRecord,
	type SharedPhotoRecord,
	type VisitorMapPin,
} from './protocol';
import { CLOUD_UNCONFIGURED_ERROR, getSupabaseClient, normalizeDisplayName } from './supabase';

const sharedNoteCreateRateLimiter = new ClientRateLimiter(10, 60_000);
const sharedNoteUpdateRateLimiter = new ClientRateLimiter(40, 60_000);
const sharedPhotoRateLimiter = new ClientRateLimiter(5, 60_000);
const gameScoreRateLimiter = new ClientRateLimiter(12, 60_000);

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
	try {
		const { data, error } = await client
			.from('ilmi_shared_notes')
			.select(
				'id, title, content, owner_handle, updated_by_handle, updated_by_name, is_pinned, created_at, updated_at'
			)
			.order('is_pinned', { ascending: false })
			.order('updated_at', { ascending: false })
			.limit(limit);
		if (error) {
			console.warn('[ilmiCloud] fetchCloudSharedNotes failed', error);
			return [];
		}
		if (!Array.isArray(data)) return [];
		return data
			.map(item =>
				item && typeof item === 'object' ? mapSharedNoteRow(item as Record<string, unknown>) : null
			)
			.filter((item): item is SharedNoteRecord => item !== null);
	} catch (error) {
		console.warn('[ilmiCloud] fetchCloudSharedNotes threw', error);
		return [];
	}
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
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };

	try {
		const { data, error } = await client.rpc('ilmi_create_shared_note', {
			p_handle: identity.handle,
			p_name: normalizeDisplayName(displayName, identity.handle),
			p_token_hash: identity.tokenHash,
			p_title: sanitizeSharedNoteTitle(rawTitle),
			p_content: sanitizeSharedNoteContent(rawContent),
		});
		if (error || !data || typeof data !== 'object') {
			if (error) console.warn('[ilmiCloud] createCloudSharedNoteRpc failed', error);
			return { ok: false, error: 'Could not create shared note.' };
		}
		const record = mapSharedNoteRow(data as Record<string, unknown>);
		if (!record) return { ok: false, error: 'Invalid server response.' };
		return { ok: true, record };
	} catch (error) {
		console.warn('[ilmiCloud] createCloudSharedNoteRpc threw', error);
		return { ok: false, error: 'Could not create shared note.' };
	}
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
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };

	try {
		const { data, error } = await client.rpc('ilmi_update_shared_note', {
			p_id: id,
			p_handle: identity.handle,
			p_name: normalizeDisplayName(displayName, identity.handle),
			p_token_hash: identity.tokenHash,
			p_title: sanitizeSharedNoteTitle(rawTitle),
			p_content: sanitizeSharedNoteContent(rawContent),
		});
		if (error || !data || typeof data !== 'object') {
			if (error) console.warn('[ilmiCloud] updateCloudSharedNoteRpc failed', error);
			return { ok: false, error: 'Could not save shared note.' };
		}
		const record = mapSharedNoteRow(data as Record<string, unknown>);
		if (!record) return { ok: false, error: 'Invalid server response.' };
		return { ok: true, record };
	} catch (error) {
		console.warn('[ilmiCloud] updateCloudSharedNoteRpc threw', error);
		return { ok: false, error: 'Could not save shared note.' };
	}
}

export async function deleteCloudSharedNoteRpc(
	identity: CloudIdentity,
	id: string
): Promise<{ ok: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };

	try {
		const { data, error } = await client.rpc('ilmi_delete_shared_note', {
			p_id: id,
			p_handle: identity.handle,
			p_token_hash: identity.tokenHash,
		});
		if (error) {
			console.warn('[ilmiCloud] deleteCloudSharedNoteRpc failed', error);
			return { ok: false, error: 'Could not delete shared note.' };
		}
		if (data !== true) {
			return { ok: false, error: 'Only the note owner can delete an unpinned shared note.' };
		}
		return { ok: true };
	} catch (error) {
		console.warn('[ilmiCloud] deleteCloudSharedNoteRpc threw', error);
		return { ok: false, error: 'Could not delete shared note.' };
	}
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
	try {
		const { data, error } = await client
			.from('ilmi_shared_photos')
			.select('id, owner_handle, owner_name, image_data, caption, created_at')
			.order('created_at', { ascending: false })
			.limit(limit);
		if (error) {
			console.warn('[ilmiCloud] fetchCloudSharedPhotos failed', error);
			return [];
		}
		if (!Array.isArray(data) || data.length === 0) return [];

		const photoIds = data
			.map(r => (r && typeof r === 'object' ? (r as Record<string, unknown>).id : null))
			.filter((id): id is string => typeof id === 'string');

		const likesByPhoto = new Map<string, string[]>();
		if (photoIds.length > 0) {
			const { data: likeRows, error: likeError } = await client
				.from('ilmi_shared_photo_likes')
				.select('photo_id, from_handle')
				.in('photo_id', photoIds);
			if (likeError) {
				console.warn('[ilmiCloud] fetchCloudSharedPhotos likes query failed', likeError);
			}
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
	} catch (error) {
		console.warn('[ilmiCloud] fetchCloudSharedPhotos threw', error);
		return [];
	}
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
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };

	try {
		const { data, error } = await client.rpc('ilmi_publish_shared_photo', {
			p_handle: identity.handle,
			p_name: normalizeDisplayName(displayName, identity.handle),
			p_token_hash: identity.tokenHash,
			p_image_data: imageData,
			p_caption: sanitizePhotoCaption(rawCaption),
		});
		if (error || !data || typeof data !== 'object') {
			if (error) console.warn('[ilmiCloud] publishCloudSharedPhotoRpc failed', error);
			return { ok: false, error: 'Could not share photo.' };
		}
		const record = mapSharedPhotoRow(data as Record<string, unknown>, new Map());
		if (!record) return { ok: false, error: 'Invalid server response.' };
		return { ok: true, record };
	} catch (error) {
		console.warn('[ilmiCloud] publishCloudSharedPhotoRpc threw', error);
		return { ok: false, error: 'Could not share photo.' };
	}
}

export async function toggleCloudSharedPhotoLikeRpc(
	identity: CloudIdentity,
	photoId: string
): Promise<{ ok: boolean; liked?: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };
	try {
		const { data, error } = await client.rpc('ilmi_toggle_shared_photo_like', {
			p_handle: identity.handle,
			p_token_hash: identity.tokenHash,
			p_photo_id: photoId,
		});
		if (error) {
			console.warn('[ilmiCloud] toggleCloudSharedPhotoLikeRpc failed', error);
			return { ok: false, error: 'Could not update photo like.' };
		}
		return { ok: true, liked: data === true };
	} catch (error) {
		console.warn('[ilmiCloud] toggleCloudSharedPhotoLikeRpc threw', error);
		return { ok: false, error: 'Could not update photo like.' };
	}
}

export async function deleteCloudSharedPhotoRpc(
	identity: CloudIdentity,
	photoId: string
): Promise<{ ok: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };
	try {
		const { data, error } = await client.rpc('ilmi_delete_shared_photo', {
			p_handle: identity.handle,
			p_token_hash: identity.tokenHash,
			p_photo_id: photoId,
		});
		if (error) {
			console.warn('[ilmiCloud] deleteCloudSharedPhotoRpc failed', error);
			return { ok: false, error: 'Could not delete shared photo.' };
		}
		if (data !== true) return { ok: false, error: 'Only the photo owner can delete it.' };
		return { ok: true };
	} catch (error) {
		console.warn('[ilmiCloud] deleteCloudSharedPhotoRpc threw', error);
		return { ok: false, error: 'Could not delete shared photo.' };
	}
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
	try {
		const { data, error } = await client
			.from('ilmi_map_pins')
			.select('owner_handle, owner_name, city_label, note, lat, lon, updated_at')
			.order('updated_at', { ascending: false })
			.limit(limit);
		if (error) {
			console.warn('[ilmiCloud] fetchCloudMapPins failed', error);
			return [];
		}
		if (!Array.isArray(data)) return [];
		return data
			.map(item =>
				item && typeof item === 'object' ? mapVisitorPinRow(item as Record<string, unknown>) : null
			)
			.filter((item): item is VisitorMapPin => item !== null);
	} catch (error) {
		console.warn('[ilmiCloud] fetchCloudMapPins threw', error);
		return [];
	}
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
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };
	const safeLat = fuzzMapCoord(Math.max(-85, Math.min(85, lat)));
	const safeLon = fuzzMapCoord(Math.max(-180, Math.min(180, lon)));

	try {
		const { data, error } = await client.rpc('ilmi_upsert_map_pin', {
			p_handle: identity.handle,
			p_name: normalizeDisplayName(displayName, identity.handle),
			p_token_hash: identity.tokenHash,
			p_city_label: sanitizeCityLabel(cityLabel),
			p_note: sanitizeMapPinNote(note),
			p_lat: safeLat,
			p_lon: safeLon,
		});
		if (error || !data || typeof data !== 'object') {
			if (error) console.warn('[ilmiCloud] upsertCloudMapPinRpc failed', error);
			return { ok: false, error: 'Could not save check-in pin.' };
		}
		const pin = mapVisitorPinRow(data as Record<string, unknown>);
		if (!pin) return { ok: false, error: 'Invalid server response.' };
		return { ok: true, pin };
	} catch (error) {
		console.warn('[ilmiCloud] upsertCloudMapPinRpc threw', error);
		return { ok: false, error: 'Could not save check-in pin.' };
	}
}

export async function deleteCloudMapPinRpc(
	identity: CloudIdentity
): Promise<{ ok: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };
	try {
		const { error } = await client.rpc('ilmi_delete_map_pin', {
			p_handle: identity.handle,
			p_token_hash: identity.tokenHash,
		});
		if (error) {
			console.warn('[ilmiCloud] deleteCloudMapPinRpc failed', error);
			return { ok: false, error: 'Could not remove check-in pin.' };
		}
		return { ok: true };
	} catch (error) {
		console.warn('[ilmiCloud] deleteCloudMapPinRpc threw', error);
		return { ok: false, error: 'Could not remove check-in pin.' };
	}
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
	try {
		const { data, error } = await client
			.from('ilmi_game_scores')
			.select('game_id, owner_handle, owner_name, best_score, plays, updated_at')
			.eq('game_id', gameId)
			.order('best_score', { ascending: false })
			.order('updated_at', { ascending: true })
			.limit(limit);
		if (error) {
			console.warn('[ilmiCloud] fetchCloudLeaderboard failed', error);
			return [];
		}
		if (!Array.isArray(data)) return [];
		return data
			.map(item =>
				item && typeof item === 'object' ? mapLeaderboardRow(item as Record<string, unknown>) : null
			)
			.filter((item): item is GameLeaderboardEntry => item !== null);
	} catch (error) {
		console.warn('[ilmiCloud] fetchCloudLeaderboard threw', error);
		return [];
	}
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
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };

	try {
		const { data, error } = await client.rpc('ilmi_submit_game_score', {
			p_handle: identity.handle,
			p_name: normalizeDisplayName(displayName, identity.handle),
			p_token_hash: identity.tokenHash,
			p_game_id: gameId,
			p_score: cleanScore,
			p_duration_ms: cleanDuration,
		});
		if (error || !data || typeof data !== 'object') {
			if (error) console.warn('[ilmiCloud] submitCloudGameScoreRpc failed', error);
			return { ok: false, error: 'Could not save score.' };
		}
		const entry = mapLeaderboardRow(data as Record<string, unknown>);
		if (!entry) return { ok: false, error: 'Invalid server response.' };
		return { ok: true, entry };
	} catch (error) {
		console.warn('[ilmiCloud] submitCloudGameScoreRpc threw', error);
		return { ok: false, error: 'Could not save score.' };
	}
}
