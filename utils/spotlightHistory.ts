/**
 * Spotlight usage ranking & recent search persistence.
 *
 * Follows AGENTS.md §2 data-integrity rules:
 * - Distinguishes absent, valid (including empty), corrupted, and unavailable storage.
 * - Never overwrites corrupted payloads (write-lock preserves raw data for recovery).
 * - Pure helpers, zero React dependencies.
 */

export const SPOTLIGHT_USAGE_KEY = 'ilmi:spotlight-usage:v1';
export const MAX_RECENT_QUERIES = 6;

export interface SpotlightUsage {
	appCounts: Record<string, number>;
	recentQueries: string[];
}

export type SpotlightUsageLoadStatus = 'absent' | 'valid' | 'corrupted' | 'unavailable';

export interface LoadSpotlightUsageResult {
	status: SpotlightUsageLoadStatus;
	data: SpotlightUsage;
}

export interface SpotlightMutationResult {
	usage: SpotlightUsage;
	saved: boolean;
}

export interface RankableApp {
	id: string;
	name: string;
	macosName?: string;
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function createEmptySpotlightUsage(): SpotlightUsage {
	return { appCounts: {}, recentQueries: [] };
}

function getStorage(): Storage | null {
	if (typeof window === 'undefined') return null;
	try {
		const storage = window.localStorage;
		if (!storage) return null;
		return storage;
	} catch {
		return null;
	}
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isValidSpotlightUsage(value: unknown): value is SpotlightUsage {
	if (!isPlainObject(value)) return false;
	if (!isPlainObject(value.appCounts)) return false;
	if (!Array.isArray(value.recentQueries)) return false;

	for (const [key, count] of Object.entries(value.appCounts)) {
		if (key.trim().length === 0 || UNSAFE_KEYS.has(key)) return false;
		if (
			typeof count !== 'number' ||
			!Number.isFinite(count) ||
			!Number.isInteger(count) ||
			count < 0
		) {
			return false;
		}
	}

	for (const query of value.recentQueries) {
		if (typeof query !== 'string' || query.trim().length === 0) {
			return false;
		}
	}

	return true;
}

function normalizeUsage(usage: SpotlightUsage): SpotlightUsage {
	const appCounts: Record<string, number> = {};
	for (const [key, count] of Object.entries(usage.appCounts)) {
		if (key.trim().length > 0 && !UNSAFE_KEYS.has(key) && Number.isInteger(count) && count >= 0) {
			appCounts[key] = count;
		}
	}

	const seen = new Set<string>();
	const recentQueries: string[] = [];
	for (const raw of usage.recentQueries) {
		const trimmed = raw.trim();
		if (!trimmed) continue;
		const key = trimmed.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		recentQueries.push(trimmed);
		if (recentQueries.length >= MAX_RECENT_QUERIES) break;
	}

	return { appCounts, recentQueries };
}

export function loadSpotlightUsageResult(): LoadSpotlightUsageResult {
	const storage = getStorage();
	if (!storage) {
		return { status: 'unavailable', data: createEmptySpotlightUsage() };
	}

	try {
		const raw = storage.getItem(SPOTLIGHT_USAGE_KEY);
		if (raw === null) {
			return { status: 'absent', data: createEmptySpotlightUsage() };
		}
		const parsed: unknown = JSON.parse(raw);
		if (!isValidSpotlightUsage(parsed)) {
			console.warn('[spotlight] stored usage failed validation, using in-memory defaults');
			return { status: 'corrupted', data: createEmptySpotlightUsage() };
		}
		return { status: 'valid', data: normalizeUsage(parsed) };
	} catch (error) {
		if (error instanceof SyntaxError) {
			console.warn('[spotlight] corrupted usage payload, using in-memory defaults');
			return { status: 'corrupted', data: createEmptySpotlightUsage() };
		}
		console.warn('[spotlight] storage unavailable while reading usage', error);
		return { status: 'unavailable', data: createEmptySpotlightUsage() };
	}
}

export function saveSpotlightUsage(usage: SpotlightUsage): boolean {
	const inspected = loadSpotlightUsageResult();
	if (inspected.status === 'corrupted') {
		console.warn('[spotlight] refusing to overwrite corrupted stored usage');
		return false;
	}
	if (inspected.status === 'unavailable') {
		return false;
	}

	const storage = getStorage();
	if (!storage) return false;

	try {
		const normalized = normalizeUsage(usage);
		storage.setItem(SPOTLIGHT_USAGE_KEY, JSON.stringify(normalized));
		return true;
	} catch (error) {
		console.warn('[spotlight] failed to persist usage', error);
		return false;
	}
}

export function recordAppLaunch(
	appId: string,
	fallbackCurrent?: SpotlightUsage
): SpotlightMutationResult {
	const trimmedId = appId.trim();
	const loaded = loadSpotlightUsageResult();
	const base = loaded.status === 'valid' ? loaded.data : (fallbackCurrent ?? loaded.data);

	if (!trimmedId || UNSAFE_KEYS.has(trimmedId)) {
		return { usage: base, saved: false };
	}

	const next: SpotlightUsage = {
		appCounts: {
			...base.appCounts,
			[trimmedId]: (base.appCounts[trimmedId] ?? 0) + 1,
		},
		recentQueries: [...base.recentQueries],
	};

	if (loaded.status === 'corrupted' || loaded.status === 'unavailable') {
		return { usage: next, saved: false };
	}

	const saved = saveSpotlightUsage(next);
	return { usage: next, saved };
}

export function recordSpotlightQuery(
	query: string,
	fallbackCurrent?: SpotlightUsage
): SpotlightMutationResult {
	const trimmed = query.trim();
	const loaded = loadSpotlightUsageResult();
	const base = loaded.status === 'valid' ? loaded.data : (fallbackCurrent ?? loaded.data);

	if (!trimmed) {
		return { usage: base, saved: false };
	}

	const lower = trimmed.toLowerCase();
	const deduped = base.recentQueries.filter(existing => existing.toLowerCase() !== lower);
	const next: SpotlightUsage = {
		appCounts: { ...base.appCounts },
		recentQueries: [trimmed, ...deduped].slice(0, MAX_RECENT_QUERIES),
	};

	if (loaded.status === 'corrupted' || loaded.status === 'unavailable') {
		return { usage: next, saved: false };
	}

	const saved = saveSpotlightUsage(next);
	return { usage: next, saved };
}

export function clearSpotlightRecentQueries(
	fallbackCurrent?: SpotlightUsage
): SpotlightMutationResult {
	const loaded = loadSpotlightUsageResult();
	const base = loaded.status === 'valid' ? loaded.data : (fallbackCurrent ?? loaded.data);

	const next: SpotlightUsage = {
		appCounts: { ...base.appCounts },
		recentQueries: [],
	};

	if (loaded.status === 'corrupted' || loaded.status === 'unavailable') {
		return { usage: next, saved: false };
	}

	const saved = saveSpotlightUsage(next);
	return { usage: next, saved };
}

function isPrefixMatch(app: RankableApp, normalizedQuery: string): boolean {
	if (!normalizedQuery) return false;
	const displayName = app.macosName ?? app.name;
	return (
		displayName.toLowerCase().startsWith(normalizedQuery) ||
		app.name.toLowerCase().startsWith(normalizedQuery) ||
		app.id.toLowerCase().startsWith(normalizedQuery)
	);
}

/**
 * Rank apps by prefix match first (when a query is provided), then by higher usage count,
 * preserving original order on ties.
 */
export function rankAppsByUsage<T extends RankableApp>(
	apps: readonly T[],
	appCounts: Readonly<Record<string, number>>,
	query?: string
): T[] {
	const normalizedQuery = query ? query.trim().toLowerCase() : '';

	return [...apps].sort((a, b) => {
		if (normalizedQuery) {
			const aPrefix = isPrefixMatch(a, normalizedQuery) ? 1 : 0;
			const bPrefix = isPrefixMatch(b, normalizedQuery) ? 1 : 0;
			if (aPrefix !== bPrefix) return bPrefix - aPrefix;
		}
		const aCount = appCounts[a.id] ?? 0;
		const bCount = appCounts[b.id] ?? 0;
		return bCount - aCount;
	});
}
