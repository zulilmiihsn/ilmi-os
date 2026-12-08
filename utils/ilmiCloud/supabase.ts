import type { SupabaseClient } from '@supabase/supabase-js';
import { getCloudConfig } from './protocol';

export const CLOUD_UNCONFIGURED_ERROR = 'Cloud relay is not configured.';

let clientPromise: Promise<SupabaseClient | null> | null = null;

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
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

export function normalizeDisplayName(displayName: string, fallbackHandle: string): string {
	return displayName.trim().slice(0, 40) || fallbackHandle;
}
