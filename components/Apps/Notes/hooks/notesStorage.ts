import type { Note } from '../types';

export const NOTES_STORAGE_KEY = 'ilmi:notes:v1';
export const LEGACY_NOTES_STORAGE_KEY = 'notes';

function toValidDate(value: unknown): Date | null {
	const date = value instanceof Date ? value : new Date(value as string);
	return isNaN(date.getTime()) ? null : date;
}

/**
 * Format a note timestamp for list rows:
 * - Today: HH:MM (24-hour time)
 * - Earlier this year: MMM d (e.g. Nov 24)
 * - Previous years: dd/MM/yy
 */
export function formatNoteTimestamp(date: Date | string, now: Date = new Date()): string {
	const d = date instanceof Date ? date : new Date(date);
	if (Number.isNaN(d.getTime())) return '';
	const isSameYear = d.getFullYear() === now.getFullYear();
	const isToday =
		isSameYear && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
	if (isToday) {
		const hours = String(d.getHours()).padStart(2, '0');
		const minutes = String(d.getMinutes()).padStart(2, '0');
		return `${hours}:${minutes}`;
	}
	if (isSameYear) {
		return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	}
	return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

function normalizeNote(record: unknown): Note | null {
	if (typeof record !== 'object' || record === null) return null;
	const item = record as Record<string, unknown>;
	if (typeof item.id !== 'string') return null;
	const date = toValidDate(item.date);
	if (!date) return null;
	return {
		id: item.id,
		title: typeof item.title === 'string' ? item.title : '',
		content: typeof item.content === 'string' ? item.content : '',
		date,
		folder: typeof item.folder === 'string' ? item.folder : 'Notes',
		hasImage: typeof item.hasImage === 'boolean' ? item.hasImage : undefined,
		imageSrc: typeof item.imageSrc === 'string' ? item.imageSrc : undefined,
		tags: Array.isArray(item.tags)
			? item.tags.filter((t): t is string => typeof t === 'string')
			: undefined,
		selected: false,
	};
}

/** Decode any unknown payload into notes. Empty arrays are valid; anything else is null. */
export function decodeNotes(payload: unknown): Note[] | null {
	if (!Array.isArray(payload)) return null;
	const notes: Note[] = [];
	for (const record of payload) {
		const note = normalizeNote(record);
		if (!note) return null;
		notes.push(note);
	}
	return notes;
}

/** Read the pre-v1 raw-array format without touching the new destination key. */
export function readLegacyNotes(): Note[] | null {
	if (typeof window === 'undefined') return null;
	try {
		const raw = window.localStorage.getItem(LEGACY_NOTES_STORAGE_KEY);
		if (!raw) return null;
		return decodeNotes(JSON.parse(raw));
	} catch {
		return null;
	}
}

const DEFAULT_NOTES: Note[] = [
	{
		id: 'welcome-note-1',
		title: 'Welcome to iLmi Notes',
		content:
			'This is a full-featured macOS/iOS Notes simulator. You can create, edit, search, and delete notes.',
		date: new Date(),
		folder: 'Notes',
	},
	{
		id: 'welcome-note-2',
		title: 'Features List',
		content:
			'- Automatic localStorage synchronization\n- Search filtering by title and content\n- Selection mode for batch deletion\n- Format toolbar',
		date: new Date(),
		folder: 'Work',
	},
];

export interface NotesLoadInput {
	/** Raw destination payload (`appStorage.load` result, null when absent/unreadable). */
	stored: unknown;
	/** Whether the destination key exists, even if its content is invalid. */
	destinationPresent: boolean;
	/** Read the pre-v1 format; invoked lazily, only when migration is an option. */
	readLegacy: () => Note[] | null;
	/** Persist to the destination; result is verified by a re-read. */
	save: (notes: Note[]) => boolean;
	/** Re-read the destination after a migration write. May throw. */
	loadVerify: () => unknown;
}

export interface NotesLoadResult {
	/** Notes to render. Falls back to defaults without touching stored payloads. */
	notes: Note[];
	/** Skip the first autosave so fallback content never overwrites recoverable data. */
	skipInitialSave: boolean;
	/** The legacy source migrated cleanly and may be removed. */
	removeLegacy: boolean;
	/** True when the destination key existed on load but held invalid/corrupted data. */
	storageCorrupted: boolean;
}

/**
 * Pure mount-load decision for Notes (Tahap 2 acceptance without React):
 * valid destination (including `[]`) wins; invalid-but-present destination is
 * preserved while defaults render; legacy migrates only after a verified
 * write, otherwise the source is kept and the first autosave skipped.
 */
export function resolveInitialNotes(input: NotesLoadInput): NotesLoadResult {
	const decoded = input.stored === null ? null : decodeNotes(input.stored);
	if (decoded) {
		return { notes: decoded, skipInitialSave: false, removeLegacy: false, storageCorrupted: false };
	}
	if (input.destinationPresent) {
		return {
			notes: DEFAULT_NOTES,
			skipInitialSave: true,
			removeLegacy: false,
			storageCorrupted: true,
		};
	}
	const legacy = input.readLegacy();
	if (!legacy) {
		return {
			notes: DEFAULT_NOTES,
			skipInitialSave: false,
			removeLegacy: false,
			storageCorrupted: false,
		};
	}
	input.save(legacy);
	let verified = false;
	try {
		verified = input.loadVerify() !== null;
	} catch {
		verified = false;
	}
	if (verified) {
		return { notes: legacy, skipInitialSave: false, removeLegacy: true, storageCorrupted: false };
	}
	return { notes: legacy, skipInitialSave: true, removeLegacy: false, storageCorrupted: false };
}
