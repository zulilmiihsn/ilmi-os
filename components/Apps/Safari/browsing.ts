import { generateId } from '@/utils/id';

export interface BrowserTab {
	id: string;
	history: string[];
	hi: number; // index into history
}

export interface Bookmark {
	url: string;
	addedAt: string;
}

export interface HistoryEntry {
	url: string;
	at: string; // ISO timestamp
}

export const BOOKMARKS_KEY = 'ilmi_safari_bookmarks_v1';
export const HISTORY_KEY = 'ilmi_safari_history_v1';
const MAX_HISTORY = 50;

/** Bare words become a search; hostnames get https. Pure and testable. */
export function normalizeUrl(input: string): string | null {
	const raw = input.trim();
	if (!raw) return null;
	if (/^https?:\/\//i.test(raw)) return raw;
	if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/.test(raw)) return `https://${raw}`;
	return `https://duckduckgo.com/?q=${encodeURIComponent(raw)}`;
}

/** Host for the address pill and tab cards. Never throws. */
export function displayHost(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, '');
	} catch {
		return url;
	}
}

export function currentUrl(tab: BrowserTab): string | null {
	return tab.history[tab.hi] ?? null;
}

/** Pushes a URL, dropping forward history. Pure and testable. */
export function navigateTab(tab: BrowserTab, url: string): BrowserTab {
	return { ...tab, history: [...tab.history.slice(0, tab.hi + 1), url], hi: tab.hi + 1 };
}

export function newTab(): BrowserTab {
	return { id: generateId('tab'), history: [], hi: -1 };
}

/** Records a visit, newest first, deduped consecutively, capped. */
export function recordVisit(
	history: HistoryEntry[],
	url: string,
	at = new Date().toISOString()
): HistoryEntry[] {
	if (history[0]?.url === url) return history;
	return [{ url, at }, ...history].slice(0, MAX_HISTORY);
}

export interface LoadStorageResult<T> {
	data: T;
	corrupted: boolean;
}

function isValidHttpUrl(value: unknown): value is string {
	if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return false;
	try {
		const { protocol } = new URL(value);
		return protocol === 'http:' || protocol === 'https:';
	} catch {
		return false;
	}
}

function isValidHistoryEntry(entry: unknown): entry is HistoryEntry {
	if (typeof entry !== 'object' || entry === null) return false;
	const url: unknown = Reflect.get(entry, 'url');
	const at: unknown = Reflect.get(entry, 'at');
	return isValidHttpUrl(url) && typeof at === 'string';
}

function loadListResult(key: string): LoadStorageResult<string[]> {
	if (typeof window === 'undefined') return { data: [], corrupted: false };
	let raw: string | null;
	try {
		raw = window.localStorage.getItem(key);
	} catch (error) {
		console.warn(`[Safari] failed to access storage for list: ${key}`, error);
		return { data: [], corrupted: false };
	}
	if (raw === null) return { data: [], corrupted: false };
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed) || !parsed.every(isValidHttpUrl)) {
			console.warn(`[Safari] stored list failed validation: ${key}`);
			return { data: [], corrupted: true };
		}
		return { data: parsed, corrupted: false };
	} catch (error) {
		console.warn(`[Safari] failed to load list: ${key}`, error);
		return { data: [], corrupted: true };
	}
}

function saveList(key: string, urls: string[]): boolean {
	if (typeof window === 'undefined') return false;
	try {
		window.localStorage.setItem(key, JSON.stringify(urls));
		return true;
	} catch (error) {
		console.warn(`[Safari] failed to save list: ${key}`, error);
		return false;
	}
}

export function loadBookmarksResult(): LoadStorageResult<string[]> {
	return loadListResult(BOOKMARKS_KEY);
}

export function loadBookmarks(): string[] {
	return loadBookmarksResult().data;
}

export function saveBookmarks(urls: string[]): boolean {
	return saveList(BOOKMARKS_KEY, urls);
}

export function toggleBookmark(urls: string[], url: string): string[] {
	return urls.includes(url) ? urls.filter(u => u !== url) : [...urls, url];
}

export function loadHistoryResult(): LoadStorageResult<HistoryEntry[]> {
	if (typeof window === 'undefined') return { data: [], corrupted: false };
	let raw: string | null;
	try {
		raw = window.localStorage.getItem(HISTORY_KEY);
	} catch (error) {
		console.warn('[Safari] failed to access storage for history', error);
		return { data: [], corrupted: false };
	}
	if (raw === null) return { data: [], corrupted: false };
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed) || !parsed.every(isValidHistoryEntry)) {
			console.warn('[Safari] stored history failed validation, showing empty');
			return { data: [], corrupted: true };
		}
		return { data: parsed, corrupted: false };
	} catch (error) {
		console.warn('[Safari] failed to load history, showing empty', error);
		return { data: [], corrupted: true };
	}
}

export function loadHistory(): HistoryEntry[] {
	return loadHistoryResult().data;
}

export function saveHistory(entries: HistoryEntry[]): boolean {
	if (typeof window === 'undefined') return false;
	try {
		window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
		return true;
	} catch (error) {
		console.warn('[Safari] failed to save history', error);
		return false;
	}
}

/** Seed favorites shown above saved ones (embed-friendly sites that work inside Safari). */
export const DEFAULT_FAVORITES = [
	'https://id.wikipedia.org',
	'https://en.wikipedia.org',
	'https://www.openstreetmap.org/export/embed.html?bbox=117.05,-0.56,117.24,-0.44&layer=mapnik',
	'https://archive.org',
];

export interface WikiSearchResult {
	pageId: number;
	title: string;
	snippet: string;
	url: string;
}

const FRAME_BLOCKED_HOSTS = [
	'apple.com',
	'github.com',
	'google.com',
	'youtube.com',
	'youtu.be',
	'x.com',
	'twitter.com',
	'instagram.com',
	'facebook.com',
	'tiktok.com',
	'linkedin.com',
	'reddit.com',
	'whatsapp.com',
	'discord.com',
	'netflix.com',
	'spotify.com',
	'vercel.com',
	'openai.com',
	'chatgpt.com',
	'notion.so',
];

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/** Converts official YouTube watch/short/share URLs into YouTube's sanctioned embed URL. */
export function resolveEmbeddableUrl(url: string): string | null {
	try {
		const parsed = new URL(url);
		const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
		let videoId: string | null = null;
		if (host === 'youtu.be') {
			videoId = parsed.pathname.split('/').filter(Boolean)[0] ?? null;
		} else if (host === 'youtube.com' || host === 'm.youtube.com') {
			if (parsed.pathname === '/watch') {
				videoId = parsed.searchParams.get('v');
			} else if (parsed.pathname.startsWith('/shorts/') || parsed.pathname.startsWith('/embed/')) {
				videoId = parsed.pathname.split('/').filter(Boolean)[1] ?? null;
			}
		}
		if (videoId && YOUTUBE_ID_RE.test(videoId)) {
			return `https://www.youtube.com/embed/${videoId}`;
		}
		return null;
	} catch {
		return null;
	}
}

/** Extracts the search query when a URL is a DuckDuckGo search created by normalizeUrl. */
export function extractSearchQuery(url: string): string | null {
	try {
		const parsed = new URL(url);
		const host = parsed.hostname.replace(/^www\./, '');
		if (host !== 'duckduckgo.com') return null;
		const q = parsed.searchParams.get('q')?.trim();
		return q ? q : null;
	} catch {
		return null;
	}
}

/** True for popular domains known to send X-Frame-Options / frame-ancestors headers. */
export function isLikelyFrameBlocked(url: string): boolean {
	if (resolveEmbeddableUrl(url)) return false;
	try {
		const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
		return FRAME_BLOCKED_HOSTS.some(h => host === h || host.endsWith(`.${h}`));
	} catch {
		return false;
	}
}

/** Parses Wikipedia query/search JSON into clean, HTML-free result items. Pure and testable. */
export function parseWikiSearchResults(payload: unknown): WikiSearchResult[] {
	if (typeof payload !== 'object' || payload === null) return [];
	const query = (payload as { query?: unknown }).query;
	if (typeof query !== 'object' || query === null) return [];
	const search = (query as { search?: unknown }).search;
	if (!Array.isArray(search)) return [];

	const results: WikiSearchResult[] = [];
	for (const entry of search) {
		if (typeof entry !== 'object' || entry === null) continue;
		const r = entry as Record<string, unknown>;
		const pageId = typeof r.pageid === 'number' ? r.pageid : 0;
		const title = typeof r.title === 'string' ? r.title.trim() : '';
		const rawSnippet = typeof r.snippet === 'string' ? r.snippet : '';
		if (!pageId || !title) continue;
		const snippet = rawSnippet
			.replace(/<[^>]*>/g, '')
			.replace(/&quot;/g, '"')
			.replace(/&amp;/g, '&');
		results.push({
			pageId,
			title,
			snippet,
			url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`,
		});
	}
	return results;
}

/**
 * Measures the OS native unstyled scrollbar gutter width (0px on macOS/iOS overlay scrollbars,
 * ~15–17px on Windows/Linux classic scrollbars) using the `[data-scrollbar-probe]` exemption.
 */
export function measureNativeScrollbarWidth(): number {
	if (typeof document === 'undefined' || !document.body) return 0;
	const probe = document.createElement('div');
	probe.setAttribute('data-scrollbar-probe', 'true');
	probe.style.position = 'fixed';
	probe.style.top = '-9999px';
	probe.style.left = '-9999px';
	probe.style.width = '100px';
	probe.style.height = '100px';
	probe.style.overflow = 'scroll';
	probe.style.visibility = 'hidden';
	probe.style.pointerEvents = 'none';
	document.body.appendChild(probe);
	const width = Math.max(0, Math.min(24, probe.offsetWidth - probe.clientWidth));
	probe.remove();
	return width;
}
