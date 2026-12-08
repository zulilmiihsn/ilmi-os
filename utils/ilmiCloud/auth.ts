import { isSafeAvatarDataUrl, type CloudDirectoryProfile, type CloudIdentity } from './protocol';
import { CLOUD_UNCONFIGURED_ERROR, getSupabaseClient, normalizeDisplayName } from './supabase';

export async function claimCloudHandle(
	identity: CloudIdentity,
	displayName: string
): Promise<{ ok: boolean; taken?: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };
	try {
		const { data, error } = await client.rpc('ilmi_claim_handle', {
			p_handle: identity.handle,
			p_display_name: normalizeDisplayName(displayName, identity.handle),
			p_token_hash: identity.tokenHash,
		});
		if (error) {
			console.warn('[ilmiCloud] claimCloudHandle failed', error);
			return { ok: false, error: 'Could not claim handle right now. Please try again.' };
		}
		if (data !== true) {
			return {
				ok: false,
				taken: true,
				error: `@${identity.handle} is already claimed by another user.`,
			};
		}
		return { ok: true };
	} catch (error) {
		console.warn('[ilmiCloud] claimCloudHandle threw', error);
		return { ok: false, error: 'Could not reach cloud service. Please try again.' };
	}
}

export async function verifyCloudAccount(
	identity: CloudIdentity
): Promise<{ ok: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };
	try {
		const { data, error } = await client.rpc('ilmi_verify_account', {
			p_handle: identity.handle,
			p_token_hash: identity.tokenHash,
		});
		if (error) {
			console.warn('[ilmiCloud] verifyCloudAccount failed', error);
			return { ok: false, error: 'Could not verify Sync Key right now. Please try again.' };
		}
		if (data !== true) {
			return { ok: false, error: 'Invalid Sync Key or account does not exist.' };
		}
		return { ok: true };
	} catch (error) {
		console.warn('[ilmiCloud] verifyCloudAccount threw', error);
		return { ok: false, error: 'Could not reach cloud service. Please try again.' };
	}
}

export async function fetchCloudProfile(
	handle: string
): Promise<{ displayName: string; avatarUrl: string } | null> {
	const client = await getSupabaseClient();
	if (!client) return null;
	try {
		const { data, error } = await client
			.from('ilmi_profiles')
			.select('display_name, avatar_url')
			.eq('handle', handle)
			.maybeSingle();
		if (error) {
			console.warn('[ilmiCloud] fetchCloudProfile failed', error);
			return null;
		}
		if (!data || typeof data !== 'object') return null;
		const r = data as Record<string, unknown>;
		const displayName = typeof r.display_name === 'string' ? r.display_name.trim() : '';
		const avatarUrl = isSafeAvatarDataUrl(r.avatar_url) ? r.avatar_url : '';
		return { displayName: displayName || handle, avatarUrl };
	} catch (error) {
		console.warn('[ilmiCloud] fetchCloudProfile threw', error);
		return null;
	}
}

export async function updateCloudProfileRpc(
	identity: CloudIdentity,
	displayName: string,
	avatarUrl: string
): Promise<{ ok: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };
	const safeAvatar = isSafeAvatarDataUrl(avatarUrl) ? avatarUrl : '';
	try {
		const { data, error } = await client.rpc('ilmi_update_profile', {
			p_handle: identity.handle,
			p_token_hash: identity.tokenHash,
			p_display_name: normalizeDisplayName(displayName, identity.handle),
			p_avatar_url: safeAvatar,
		});
		if (error || data !== true) {
			if (error) console.warn('[ilmiCloud] updateCloudProfileRpc failed', error);
			return { ok: false, error: 'Could not update cloud profile.' };
		}
		return { ok: true };
	} catch (error) {
		console.warn('[ilmiCloud] updateCloudProfileRpc threw', error);
		return { ok: false, error: 'Could not update cloud profile.' };
	}
}

export async function fetchCloudContacts(identity: CloudIdentity): Promise<unknown> {
	const client = await getSupabaseClient();
	if (!client) return null;
	try {
		const { data, error } = await client.rpc('ilmi_fetch_contacts', {
			p_handle: identity.handle,
			p_token_hash: identity.tokenHash,
		});
		if (error) {
			console.warn('[ilmiCloud] fetchCloudContacts failed', error);
			return null;
		}
		return data ?? null;
	} catch (error) {
		console.warn('[ilmiCloud] fetchCloudContacts threw', error);
		return null;
	}
}

export async function saveCloudContactsRpc(
	identity: CloudIdentity,
	contacts: readonly unknown[]
): Promise<{ ok: boolean; error?: string }> {
	const client = await getSupabaseClient();
	if (!client) return { ok: false, error: CLOUD_UNCONFIGURED_ERROR };
	try {
		const { data, error } = await client.rpc('ilmi_save_contacts', {
			p_handle: identity.handle,
			p_token_hash: identity.tokenHash,
			p_contacts: contacts,
		});
		if (error || data !== true) {
			if (error) console.warn('[ilmiCloud] saveCloudContactsRpc failed', error);
			return { ok: false, error: 'Could not sync contacts to cloud.' };
		}
		return { ok: true };
	} catch (error) {
		console.warn('[ilmiCloud] saveCloudContactsRpc threw', error);
		return { ok: false, error: 'Could not sync contacts to cloud.' };
	}
}

export async function fetchCloudDirectory(): Promise<CloudDirectoryProfile[]> {
	const client = await getSupabaseClient();
	if (!client) return [];
	try {
		const { data, error } = await client
			.from('ilmi_profiles')
			.select('handle, display_name, last_seen_at, avatar_url')
			.order('last_seen_at', { ascending: false })
			.limit(40);
		if (error) {
			console.warn('[ilmiCloud] fetchCloudDirectory failed', error);
			return [];
		}
		if (!Array.isArray(data)) return [];
		const profiles: CloudDirectoryProfile[] = [];
		for (const row of data) {
			if (!row || typeof row !== 'object') continue;
			const r = row as Record<string, unknown>;
			if (
				typeof r.handle === 'string' &&
				typeof r.display_name === 'string' &&
				typeof r.last_seen_at === 'string'
			) {
				const avatarUrl =
					isSafeAvatarDataUrl(r.avatar_url) && r.avatar_url ? r.avatar_url : undefined;
				profiles.push({
					handle: r.handle,
					displayName: r.display_name,
					lastSeenAt: r.last_seen_at,
					avatarUrl,
				});
			}
		}
		return profiles;
	} catch (error) {
		console.warn('[ilmiCloud] fetchCloudDirectory threw', error);
		return [];
	}
}
