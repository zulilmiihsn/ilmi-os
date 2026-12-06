import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
	APPLICATIONS_FOLDER_ID,
	TRASH_FOLDER_ID,
	formatFileSize,
	formatDate,
	getBreadcrumbs,
	loadFileSystem,
	createFolder,
	createFile,
	createAppAlias,
	moveItem,
	moveToTrash,
	restoreFromTrash,
	getTrashItems,
	emptyTrash,
	renameItem,
	resetFileSystem,
	deleteItem,
	getItemById,
	getItemsInFolder,
	resolveFolderPath,
	saveFileSystem,
	searchItems,
	updateFileContent,
	type FileItem,
} from './fileSystem';

/** Unwrap nullable creates in tests: persistence is expected to succeed here. */
function mustCreateFolder(name: string, parentId: string | null): FileItem {
	const folder = createFolder(name, parentId);
	expect(folder).not.toBeNull();
	return folder as FileItem;
}

function mustCreateFile(name: string, parentId: string | null, content: string): FileItem {
	const file = createFile(name, parentId, content);
	expect(file).not.toBeNull();
	return file as FileItem;
}

describe('fileSystem utilities', () => {
	beforeEach(() => {
		// Mock localStorage for node environment
		const storage = new Map<string, string>();
		globalThis.localStorage = {
			getItem: (key: string) => storage.get(key) || null,
			setItem: (key: string, value: string) => storage.set(key, value),
			removeItem: (key: string) => storage.delete(key),
			clear: () => storage.clear(),
			key: (index: number) => Array.from(storage.keys())[index] || null,
			length: storage.size,
		} as unknown as Storage;

		// Mock window
		(globalThis as unknown as { window: unknown }).window = globalThis;
	});

	describe('formatFileSize', () => {
		it('formats zero bytes correctly', () => {
			expect(formatFileSize(0)).toBe('0 Bytes');
		});

		it('formats bytes correctly', () => {
			expect(formatFileSize(500)).toBe('500 Bytes');
		});

		it('formats kilobytes correctly', () => {
			expect(formatFileSize(1024)).toBe('1 KB');
			expect(formatFileSize(2048)).toBe('2 KB');
		});

		it('formats megabytes correctly', () => {
			expect(formatFileSize(1024 * 1024)).toBe('1 MB');
		});

		it('formats gigabytes correctly', () => {
			expect(formatFileSize(1024 * 1024 * 1024)).toBe('1 GB');
		});

		it('handles negative, non-finite, fractional, and >= 1 TB sizes safely', () => {
			expect(formatFileSize(-100)).toBe('0 Bytes');
			expect(formatFileSize(Number.NaN)).toBe('0 Bytes');
			expect(formatFileSize(Number.POSITIVE_INFINITY)).toBe('0 Bytes');
			expect(formatFileSize(0.5)).toBe('0.5 Bytes');
			expect(formatFileSize(1024 ** 4)).toBe('1024 GB');
			expect(formatFileSize(1024 ** 4)).not.toContain('undefined');
		});
	});

	describe('formatDate', () => {
		it('formats date to short readable string', () => {
			const formatted = formatDate('2026-01-15T10:30:00.000Z');
			expect(formatted).toBeTruthy();
			expect(typeof formatted).toBe('string');
		});
	});

	describe('file and folder CRUD operations', () => {
		it('initializes default file system if empty', () => {
			const fs = loadFileSystem();
			expect(fs.items.length).toBeGreaterThan(0);
			expect(fs.items.some(item => item.name === 'Desktop')).toBe(true);
		});

		it('creates a new folder and finds it', () => {
			const folder = mustCreateFolder('Projects', null);
			expect(folder.name).toBe('Projects');
			expect(folder.type).toBe('folder');
			expect(folder.parentId).toBeNull();

			const found = getItemById(folder.id);
			expect(found).toBeDefined();
			expect(found?.name).toBe('Projects');
		});

		it('creates a new file within a folder', () => {
			const folder = mustCreateFolder('Work', null);
			const file = mustCreateFile('report.txt', folder.id, 'Quarterly report content');

			expect(file.name).toBe('report.txt');
			expect(file.parentId).toBe(folder.id);
			expect(file.content).toBe('Quarterly report content');

			const itemsInFolder = getItemsInFolder(folder.id);
			expect(itemsInFolder.some(item => item.id === file.id)).toBe(true);
		});

		it('renames an existing item', () => {
			const folder = mustCreateFolder('OldName', null);
			const renamed = renameItem(folder.id, 'NewName');

			expect(renamed).toBe(true);
			const updated = getItemById(folder.id);
			expect(updated?.name).toBe('NewName');
		});

		it('deletes an item and its children recursively', () => {
			const parentFolder = mustCreateFolder('ParentFolder', null);
			const childFile = mustCreateFile('child.txt', parentFolder.id, 'hello');

			expect(getItemById(parentFolder.id)).toBeDefined();
			expect(getItemById(childFile.id)).toBeDefined();

			const deleted = deleteItem(parentFolder.id);
			expect(deleted).toBe(true);

			expect(getItemById(parentFolder.id)).toBeUndefined();
			expect(getItemById(childFile.id)).toBeUndefined();
		});

		it('generates breadcrumbs accurately', () => {
			const rootBreadcrumbs = getBreadcrumbs(null);
			expect(rootBreadcrumbs).toEqual([]);

			const parent = mustCreateFolder('Documents', null);
			const subfolder = mustCreateFolder('Receipts', parent.id);

			const crumbs = getBreadcrumbs(subfolder.id);
			expect(crumbs.length).toBe(2);
			expect(crumbs[0]?.name).toBe('Documents');
			expect(crumbs[1]?.name).toBe('Receipts');
		});
	});

	describe('integrity regressions (Tahap 2)', () => {
		afterEach(() => {
			vi.restoreAllMocks();
		});

		it('keeps an emptied filesystem empty instead of reseeding defaults', () => {
			for (const item of loadFileSystem().items.filter(i => i.parentId === null)) {
				expect(deleteItem(item.id)).toBe(true);
			}
			expect(loadFileSystem().items).toEqual([]);
			// A subsequent read (e.g. after reload) must not resurrect defaults.
			expect(loadFileSystem().items).toEqual([]);
		});

		it('reports failure and keeps old content when writes are rejected', () => {
			const file = loadFileSystem().items.find(i => i.type === 'file');
			expect(file).toBeDefined();
			if (!file) return;
			const originalContent = file.content;
			vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation(() => {
				throw new DOMException('Quota reached', 'QuotaExceededError');
			});
			expect(updateFileContent(file.id, 'unsaved content')).toBe(false);
			expect(createFolder('Lost', null)).toBeNull();
			expect(renameItem(file.id, 'lost.txt')).toBe(false);
			expect(deleteItem(file.id)).toBe(false);
			// saveFileSystem itself reports the outcome instead of swallowing it.
			expect(saveFileSystem(loadFileSystem())).toBe(false);
			expect(getItemById(file.id)?.content).toBe(originalContent);
		});

		it('preserves malformed payloads instead of overwriting them with defaults', () => {
			globalThis.localStorage.setItem('ilmi_file_system', '{broken');
			expect(loadFileSystem().items.length).toBeGreaterThan(0);
			expect(globalThis.localStorage.getItem('ilmi_file_system')).toBe('{broken');
		});

		it('rejects wrong-shaped payloads without overwriting them', () => {
			globalThis.localStorage.setItem(
				'ilmi_file_system',
				JSON.stringify({ items: [{ id: 1, name: null }] })
			);
			expect(loadFileSystem().items.length).toBeGreaterThan(0);
			expect(globalThis.localStorage.getItem('ilmi_file_system')).toContain('"id":1');
		});

		it('distinguishes root from unresolvable paths', () => {
			expect(resolveFolderPath('/')).toBeNull();
			expect(resolveFolderPath('no-such-folder')).toBeUndefined();
		});

		it('refuses writes over corrupted storage until explicitly reset', () => {
			globalThis.localStorage.setItem('ilmi_file_system', '{broken');
			const defaults = loadFileSystem();
			expect(defaults.items.length).toBeGreaterThan(0);

			expect(saveFileSystem(defaults)).toBe(false);
			expect(createFolder('ShouldNotWrite', null)).toBeNull();
			expect(createFile('nope.txt', null, 'x')).toBeNull();
			expect(deleteItem('folder-desktop')).toBe(false);
			expect(renameItem('folder-desktop', 'Renamed')).toBe(false);
			expect(moveItem('folder-desktop', 'folder-documents')).toBe(false);
			expect(updateFileContent('file-welcome', 'mutated')).toBe(false);
			expect(globalThis.localStorage.getItem('ilmi_file_system')).toBe('{broken');

			expect(resetFileSystem()).toBe(true);
			expect(createFolder('Healed', null)).not.toBeNull();
		});
	});

	describe('Trash operations', () => {
		it('moves items to Trash, hides them from normal search, and puts them back to original parent', () => {
			const folder = mustCreateFolder('Drafts', 'folder-documents');
			const file = mustCreateFile('note.txt', folder.id, 'hello');

			expect(getTrashItems()).toHaveLength(0);
			expect(moveToTrash(file.id)).toBe(true);
			expect(getTrashItems().map(i => i.id)).toEqual([file.id]);
			expect(getItemsInFolder(folder.id)).toHaveLength(0);
			expect(searchItems('note.txt')).toHaveLength(0);
			expect(getBreadcrumbs(TRASH_FOLDER_ID).map(c => c.name)).toEqual(['Trash']);

			expect(restoreFromTrash(file.id)).toBe(true);
			expect(getTrashItems()).toHaveLength(0);
			expect(getItemById(file.id)?.parentId).toBe(folder.id);
		});

		it('falls back to Home root when restoring an item whose original folder was deleted', () => {
			const folder = mustCreateFolder('Temp', null);
			const file = mustCreateFile('orphan.txt', folder.id, 'x');
			expect(moveToTrash(file.id)).toBe(true);
			expect(deleteItem(folder.id)).toBe(true);

			expect(restoreFromTrash(file.id)).toBe(true);
			expect(getItemById(file.id)?.parentId).toBeNull();
		});

		it('empties Trash including nested children of trashed folders', () => {
			const folder = mustCreateFolder('OldProject', null);
			const nested = mustCreateFile('index.ts', folder.id, 'export {}');
			expect(moveToTrash(folder.id)).toBe(true);
			expect(getTrashItems().map(i => i.id)).toEqual([folder.id]);

			expect(emptyTrash()).toBe(true);
			expect(getTrashItems()).toHaveLength(0);
			expect(getItemById(folder.id)).toBeUndefined();
			expect(getItemById(nested.id)).toBeUndefined();
		});
	});

	describe('App Alias operations', () => {
		it('creates deduplicated macOS app aliases on Desktop and supports Applications breadcrumb', () => {
			expect(getBreadcrumbs(APPLICATIONS_FOLDER_ID).map(c => c.name)).toEqual(['Applications']);

			const first = createAppAlias('calculator', 'Calculator', '/media/Calculator.svg');
			const second = createAppAlias('calculator', 'Calculator', '/media/Calculator.svg');
			expect(first).not.toBeNull();
			expect(second).not.toBeNull();
			expect(first?.name).toBe('Calculator');
			expect(first?.aliasAppId).toBe('calculator');
			expect(first?.parentId).toBe('folder-desktop');
			expect(second?.name).toBe('Calculator alias');

			if (first) {
				expect(moveToTrash(first.id)).toBe(true);
				expect(getTrashItems().map(i => i.id)).toContain(first.id);
				expect(restoreFromTrash(first.id)).toBe(true);
				expect(getItemById(first.id)?.parentId).toBe('folder-desktop');
			}
		});
	});
});
