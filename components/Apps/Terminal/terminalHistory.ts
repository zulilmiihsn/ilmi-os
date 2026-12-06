export const TERMINAL_HISTORY_KEY = 'ilmi:terminal-history:v1';
export const MAX_TERMINAL_HISTORY = 100;

export interface TerminalHistoryLoadResult {
	data: string[];
	corrupted: boolean;
}

/**
 * Converts a display name into a lowercase alphanumeric shell username.
 * Defaults to `'user'` when empty, `'User'`, or containing no alphanumeric characters.
 */
export function toShellUsername(displayName: string): string {
	const trimmed = displayName.trim();
	if (!trimmed) return 'user';
	const slug = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '');
	if (!slug || slug === 'user') return 'user';
	return slug.slice(0, 32);
}

/** Validates an unknown payload into a capped list of non-empty command strings. */
export function decodeTerminalHistory(payload: unknown): string[] | null {
	if (!Array.isArray(payload)) return null;
	const commands: string[] = [];
	for (const entry of payload) {
		if (typeof entry !== 'string' || entry.trim().length === 0) return null;
		commands.push(entry);
	}
	return commands.slice(-MAX_TERMINAL_HISTORY);
}

/** Appends a trimmed non-empty command, capped to the latest MAX_TERMINAL_HISTORY entries. */
export function appendTerminalHistory(history: string[], command: string): string[] {
	const trimmed = command.trim();
	if (!trimmed) return history;
	return [...history, trimmed].slice(-MAX_TERMINAL_HISTORY);
}

/**
 * Loads persisted terminal command history.
 * - Absent or unavailable storage: `{ data: [], corrupted: false }`
 * - Valid-empty `[]`: `{ data: [], corrupted: false }`
 * - Invalid/corrupted payload: `{ data: [], corrupted: true }` (stored value left untouched)
 */
export function loadTerminalHistoryResult(): TerminalHistoryLoadResult {
	if (typeof window === 'undefined') return { data: [], corrupted: false };
	let raw: string | null;
	try {
		raw = window.localStorage.getItem(TERMINAL_HISTORY_KEY);
	} catch (error) {
		console.warn('[Terminal] failed to access storage for history', error);
		return { data: [], corrupted: false };
	}
	if (raw === null) return { data: [], corrupted: false };
	try {
		const parsed: unknown = JSON.parse(raw);
		const decoded = decodeTerminalHistory(parsed);
		if (decoded === null) {
			console.warn('[Terminal] stored command history failed validation, using empty list');
			return { data: [], corrupted: true };
		}
		return { data: decoded, corrupted: false };
	} catch (error) {
		console.warn('[Terminal] failed to parse command history, using empty list', error);
		return { data: [], corrupted: true };
	}
}

/** Persists terminal command history (capped to MAX_TERMINAL_HISTORY). Returns true on success. */
export function saveTerminalHistory(commands: string[]): boolean {
	if (typeof window === 'undefined') return false;
	const sanitized = commands
		.map(cmd => cmd.trim())
		.filter(cmd => cmd.length > 0)
		.slice(-MAX_TERMINAL_HISTORY);
	try {
		window.localStorage.setItem(TERMINAL_HISTORY_KEY, JSON.stringify(sanitized));
		return true;
	} catch (error) {
		console.warn('[Terminal] failed to save command history', error);
		return false;
	}
}
