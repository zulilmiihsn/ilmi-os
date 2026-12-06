export const TRASH_FOLDER_ID = '__trash__';
export const APPLICATIONS_FOLDER_ID = '__applications__';

export interface FileItem {
	id: string;
	name: string;
	type: 'file' | 'folder';
	parentId: string | null; // null for root items, TRASH_FOLDER_ID for trashed items
	size?: number; // in bytes
	modified: string; // ISO date string
	created: string; // ISO date string
	icon?: string;
	content?: string; // for text files
	aliasAppId?: string; // macOS app alias target id (e.g. 'calculator')
	trashedFrom?: string | null; // original parentId before moving to Trash
	trashedAt?: string; // ISO timestamp when moved to Trash
}

export interface FileSystemData {
	items: FileItem[];
	lastModified: string;
}
