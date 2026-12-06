import { APPLICATIONS_FOLDER_ID, TRASH_FOLDER_ID, type FileItem } from '../../../utils/fileSystem';

export const TEXTEDIT_OPEN_EVENT = 'ilmi:textedit-open';
export const OPEN_APP_EVENT = 'ilmi:open-app';
export const TEXTEDIT_APP_ID = 'textedit';

let pendingFileId: string | null = null;

/**
 * Queue a file ID to open in TextEdit and notify both an already-open
 * TextEdit instance (`ilmi:textedit-open`) and the OS app launcher
 * (`ilmi:open-app` with detail `'textedit'`).
 */
export function requestOpenFileInTextEdit(fileId: string): void {
	const normalized = fileId.trim();
	if (!normalized) return;

	pendingFileId = normalized;

	if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') {
		return;
	}

	window.dispatchEvent(new CustomEvent<string>(TEXTEDIT_OPEN_EVENT, { detail: normalized }));
	window.dispatchEvent(new CustomEvent<string>(OPEN_APP_EVENT, { detail: TEXTEDIT_APP_ID }));
}

/**
 * Return and clear the most recently requested file ID for TextEdit.
 * Safe to call on mount or after handling an open event.
 */
export function consumePendingTextEditFile(): string | null {
	const next = pendingFileId;
	pendingFileId = null;
	return next;
}

/**
 * Subscribe to live file-open requests dispatched via `requestOpenFileInTextEdit`.
 * Returns a cleanup function; safe without a DOM (SSR).
 */
export function subscribeTextEditOpen(listener: (fileId: string) => void): () => void {
	if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
		return () => {};
	}

	const onOpen = (event: Event) => {
		const detail = (event as CustomEvent<unknown>).detail;
		if (typeof detail === 'string' && detail.trim().length > 0) {
			listener(detail.trim());
		}
	};

	window.addEventListener(TEXTEDIT_OPEN_EVENT, onOpen);
	return () => {
		window.removeEventListener(TEXTEDIT_OPEN_EVENT, onOpen);
	};
}

export interface DocumentStats {
	words: number;
	characters: number;
	lines: number;
}

/**
 * Compute live word, character, and line counts for a text document.
 */
export function getDocumentStats(text: string): DocumentStats {
	const characters = text.length;
	const trimmed = text.trim();
	const words = trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
	const lines = characters === 0 ? 0 : text.split(/\r\n|\r|\n/).length;

	return { words, characters, lines };
}

const BINARY_EXTENSIONS = new Set([
	'png',
	'jpg',
	'jpeg',
	'gif',
	'webp',
	'bmp',
	'ico',
	'avif',
	'heic',
	'mp3',
	'wav',
	'm4a',
	'ogg',
	'flac',
	'mp4',
	'mov',
	'webm',
	'avi',
	'pdf',
	'zip',
	'tar',
	'gz',
	'dmg',
	'pkg',
	'app',
	'exe',
	'wasm',
]);

const TEXT_EXTENSIONS = new Set([
	'txt',
	'md',
	'markdown',
	'rtf',
	'json',
	'js',
	'jsx',
	'ts',
	'tsx',
	'mjs',
	'cjs',
	'css',
	'scss',
	'html',
	'htm',
	'xml',
	'svg',
	'yaml',
	'yml',
	'toml',
	'ini',
	'cfg',
	'conf',
	'env',
	'csv',
	'log',
	'sh',
	'bash',
	'zsh',
	'py',
	'rb',
	'go',
	'rs',
	'java',
	'c',
	'h',
	'cpp',
	'sql',
]);

function getExtension(filename: string): string | null {
	const lastDot = filename.lastIndexOf('.');
	if (lastDot <= 0 || lastDot === filename.length - 1) return null;
	return filename.slice(lastDot + 1).toLowerCase();
}

function isInsideSpecialFolder(
	item: FileItem,
	itemsById: ReadonlyMap<string, FileItem>,
	specialFolderId: string
): boolean {
	const visited = new Set<string>();
	let currentParent = item.parentId;
	while (currentParent) {
		if (currentParent === specialFolderId) return true;
		if (visited.has(currentParent)) return false;
		visited.add(currentParent);
		currentParent = itemsById.get(currentParent)?.parentId ?? null;
	}
	return false;
}

/**
 * Determine whether a FileItem is an editable text document (excluding folders,
 * app aliases, binary extensions, and anything inside Trash or Applications).
 */
export function isEditableTextFile(
	item: FileItem,
	allItems: readonly FileItem[] = []
): boolean {
	if (item.type !== 'file') return false;
	if (item.aliasAppId) return false;
	if (item.parentId === TRASH_FOLDER_ID || item.parentId === APPLICATIONS_FOLDER_ID) {
		return false;
	}

	if (allItems.length > 0) {
		const itemsById = new Map<string, FileItem>();
		for (const candidate of allItems) {
			itemsById.set(candidate.id, candidate);
		}
		if (
			isInsideSpecialFolder(item, itemsById, TRASH_FOLDER_ID) ||
			isInsideSpecialFolder(item, itemsById, APPLICATIONS_FOLDER_ID)
		) {
			return false;
		}
	}

	const ext = getExtension(item.name);
	if (ext && BINARY_EXTENSIONS.has(ext)) return false;
	if (typeof item.content === 'string') return true;
	return ext !== null && TEXT_EXTENSIONS.has(ext);
}

/**
 * Return all non-trashed editable text files sorted by most recently modified,
 * with a deterministic alphabetical tie-breaker.
 */
export function getEditableTextFiles(items: readonly FileItem[]): FileItem[] {
	return items
		.filter(item => isEditableTextFile(item, items))
		.sort((a, b) => {
			const modifiedCompare = b.modified.localeCompare(a.modified);
			if (modifiedCompare !== 0) return modifiedCompare;
			return a.name.localeCompare(b.name);
		});
}

/**
 * Sanitize a user-entered document name and default extensionless names to `.txt`.
 * Returns `null` if no usable filename characters remain.
 */
export function normalizeDocumentFilename(rawName: string): string | null {
	const cleaned = rawName
		.replace(/[\u0000-\u001f\u007f/\\]/g, '')
		.trim()
		.replace(/^\.+/, '')
		.trim();
	if (!cleaned) return null;

	const ext = getExtension(cleaned);
	if (ext === null) {
		return `${cleaned.replace(/\.+$/, '')}.txt`;
	}
	return cleaned;
}

/**
 * Ensure a new filename does not collide with existing names in the target folder.
 */
export function makeUniqueFilename(
	baseFilename: string,
	existingNames: Iterable<string>
): string {
	const existing = new Set<string>();
	for (const name of existingNames) {
		existing.add(name.toLowerCase());
	}

	if (!existing.has(baseFilename.toLowerCase())) {
		return baseFilename;
	}

	const lastDot = baseFilename.lastIndexOf('.');
	const hasExt = lastDot > 0 && lastDot < baseFilename.length - 1;
	const stem = hasExt ? baseFilename.slice(0, lastDot) : baseFilename;
	const ext = hasExt ? baseFilename.slice(lastDot) : '';

	let suffix = 2;
	let candidate = `${stem} ${suffix}${ext}`;
	while (existing.has(candidate.toLowerCase())) {
		suffix += 1;
		candidate = `${stem} ${suffix}${ext}`;
	}
	return candidate;
}
