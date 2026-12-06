import { generateId } from '../id';
import { loadFileSystem, saveFileSystem } from './storage';
import { TRASH_FOLDER_ID, type FileItem } from './types';

function isItemInsideTrash(items: FileItem[], item: FileItem): boolean {
	const visited = new Set<string>();
	let currentParent = item.parentId;
	while (currentParent) {
		if (currentParent === TRASH_FOLDER_ID) return true;
		if (visited.has(currentParent)) return false;
		visited.add(currentParent);
		const parent = items.find(i => i.id === currentParent);
		currentParent = parent?.parentId ?? null;
	}
	return false;
}

/**
 * Get items in a specific folder
 */
export function getItemsInFolder(parentId: string | null): FileItem[] {
	const fs = loadFileSystem();
	return fs.items.filter(item => item.parentId === parentId);
}

/**
 * Get item by ID
 */
export function getItemById(id: string): FileItem | undefined {
	const fs = loadFileSystem();
	return fs.items.find(item => item.id === id);
}

/**
 * Create a new folder. Returns null when the change could not be persisted.
 */
export function createFolder(name: string, parentId: string | null): FileItem | null {
	const fs = loadFileSystem();
	const now = new Date().toISOString();

	const newFolder: FileItem = {
		id: generateId('folder'),
		name,
		type: 'folder',
		parentId,
		modified: now,
		created: now,
	};

	fs.items.push(newFolder);
	if (!saveFileSystem(fs)) {
		return null;
	}

	return newFolder;
}

/**
 * Create a new folder with a unique suffix ("Untitled Folder", "Untitled Folder 2", ...)
 * inside parentId. Returns null when the change could not be persisted.
 */
export function createUniqueFolder(baseName: string, parentId: string | null): FileItem | null {
	const existing = new Set(getItemsInFolder(parentId).map(item => item.name));
	let name = baseName;
	let suffix = 2;
	while (existing.has(name)) {
		name = `${baseName} ${suffix}`;
		suffix += 1;
	}
	return createFolder(name, parentId);
}

/**
 * Create a new file
 */
export function createFile(
	name: string,
	parentId: string | null,
	content: string = '',
	size?: number
): FileItem | null {
	const fs = loadFileSystem();
	const now = new Date().toISOString();

	const newFile: FileItem = {
		id: generateId('file'),
		name,
		type: 'file',
		parentId,
		size: size || new Blob([content]).size,
		modified: now,
		created: now,
		content,
	};

	fs.items.push(newFile);
	if (!saveFileSystem(fs)) {
		return null;
	}

	return newFile;
}

/**
 * Create a macOS app alias file (defaulting to ~/Desktop).
 * Returns null when storage cannot be persisted.
 */
export function createAppAlias(
	appId: string,
	displayName: string,
	icon: string,
	parentId: string | null = 'folder-desktop'
): FileItem | null {
	const fs = loadFileSystem();
	const now = new Date().toISOString();

	const existingNames = new Set(
		fs.items.filter(item => item.parentId === parentId).map(item => item.name)
	);
	let name = displayName;
	if (existingNames.has(name)) {
		name = `${displayName} alias`;
		let suffix = 2;
		while (existingNames.has(name)) {
			name = `${displayName} alias ${suffix}`;
			suffix += 1;
		}
	}

	const aliasItem: FileItem = {
		id: generateId('alias'),
		name,
		type: 'file',
		parentId,
		size: 4096,
		modified: now,
		created: now,
		icon,
		aliasAppId: appId,
	};

	fs.items.push(aliasItem);
	if (!saveFileSystem(fs)) {
		return null;
	}

	return aliasItem;
}

/**
 * Delete an item (and all its children if it's a folder)
 */
export function deleteItem(id: string): boolean {
	const fs = loadFileSystem();
	const item = fs.items.find(i => i.id === id);

	if (!item) return false;

	const idsToDelete = new Set<string>([id]);
	if (item.type === 'folder') {
		const visited = new Set<string>([id]);
		const collectChildren = (parentId: string) => {
			fs.items
				.filter(i => i.parentId === parentId)
				.forEach(child => {
					if (visited.has(child.id)) return;
					visited.add(child.id);
					idsToDelete.add(child.id);
					if (child.type === 'folder') {
						collectChildren(child.id);
					}
				});
		};
		collectChildren(id);
	}

	fs.items = fs.items.filter(i => !idsToDelete.has(i.id));
	return saveFileSystem(fs);
}

/**
 * Rename an item
 */
export function renameItem(id: string, newName: string): boolean {
	const fs = loadFileSystem();
	const item = fs.items.find(i => i.id === id);

	if (!item) return false;

	item.name = newName;
	item.modified = new Date().toISOString();
	return saveFileSystem(fs);
}

/**
 * Move an item to a different folder
 */
export function moveItem(id: string, newParentId: string | null): boolean {
	const fs = loadFileSystem();
	const item = fs.items.find(i => i.id === id);

	if (!item) return false;

	// Prevent moving a folder into itself or its children
	if (item.type === 'folder') {
		const visited = new Set<string>();
		let currentParent = newParentId;
		while (currentParent) {
			if (currentParent === id) return false;
			if (visited.has(currentParent)) return false;
			visited.add(currentParent);
			const parent = fs.items.find(i => i.id === currentParent);
			currentParent = parent?.parentId || null;
		}
	}

	item.parentId = newParentId;
	item.modified = new Date().toISOString();
	return saveFileSystem(fs);
}

/**
 * Get item count in a folder (direct children only)
 */
export function getItemCount(folderId: string): number {
	const fs = loadFileSystem();
	return fs.items.filter(item => item.parentId === folderId).length;
}

/**
 * Search items by name (excludes trashed items)
 */
export function searchItems(query: string): FileItem[] {
	const fs = loadFileSystem();
	const lowerQuery = query.toLowerCase();

	return fs.items.filter(
		item => !isItemInsideTrash(fs.items, item) && item.name.toLowerCase().includes(lowerQuery)
	);
}

/**
 * Get items currently sitting directly in Trash
 */
export function getTrashItems(): FileItem[] {
	const fs = loadFileSystem();
	return fs.items.filter(item => item.parentId === TRASH_FOLDER_ID);
}

/**
 * Move an item into Trash, remembering its previous parent for Put Back
 */
export function moveToTrash(id: string): boolean {
	const fs = loadFileSystem();
	const item = fs.items.find(i => i.id === id);

	if (!item || item.parentId === TRASH_FOLDER_ID) return false;

	const now = new Date().toISOString();
	item.trashedFrom = item.parentId;
	item.parentId = TRASH_FOLDER_ID;
	item.trashedAt = now;
	item.modified = now;
	return saveFileSystem(fs);
}

/**
 * Restore a trashed item back to its original parent (or Home root if parent is gone)
 */
export function restoreFromTrash(id: string): boolean {
	const fs = loadFileSystem();
	const item = fs.items.find(i => i.id === id);

	if (!item || item.parentId !== TRASH_FOLDER_ID) return false;

	const originalParentId = item.trashedFrom ?? null;
	const originalParent = originalParentId
		? fs.items.find(
				candidate =>
					candidate.id === originalParentId &&
					candidate.type === 'folder' &&
					!isItemInsideTrash(fs.items, candidate)
			)
		: null;

	item.parentId = originalParent ? originalParent.id : null;
	delete item.trashedFrom;
	delete item.trashedAt;
	item.modified = new Date().toISOString();
	return saveFileSystem(fs);
}

/**
 * Permanently delete all items inside Trash (including nested descendants of trashed folders)
 */
export function emptyTrash(): boolean {
	const fs = loadFileSystem();
	const trashedRoots = fs.items.filter(item => item.parentId === TRASH_FOLDER_ID);
	if (trashedRoots.length === 0) return true;

	const idsToDelete = new Set<string>();
	const visited = new Set<string>();

	const collect = (id: string) => {
		if (visited.has(id)) return;
		visited.add(id);
		idsToDelete.add(id);
		const item = fs.items.find(i => i.id === id);
		if (item?.type === 'folder') {
			fs.items
				.filter(child => child.parentId === id)
				.forEach(child => collect(child.id));
		}
	};

	trashedRoots.forEach(root => collect(root.id));
	fs.items = fs.items.filter(item => !idsToDelete.has(item.id));
	return saveFileSystem(fs);
}

/**
 * Update file text content
 */
export function updateFileContent(id: string, content: string): boolean {
	const fs = loadFileSystem();
	const item = fs.items.find(i => i.id === id);
	if (!item || item.type !== 'file') return false;

	item.content = content;
	item.size = new Blob([content]).size;
	item.modified = new Date().toISOString();
	return saveFileSystem(fs);
}
