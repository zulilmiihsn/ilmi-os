/**
 * File System Utilities using localStorage
 * Manages file and folder structure in browser storage
 */

export { APPLICATIONS_FOLDER_ID, TRASH_FOLDER_ID } from './fileSystem/types';
export type { FileItem, FileSystemData } from './fileSystem/types';
export {
	FILE_SYSTEM_CHANGED_EVENT,
	subscribeFileSystemChanged,
	isValidFileSystemData,
	loadFileSystem,
	saveFileSystem,
	resetFileSystem,
} from './fileSystem/storage';
export {
	getItemsInFolder,
	getItemById,
	createFolder,
	createUniqueFolder,
	createFile,
	createAppAlias,
	deleteItem,
	renameItem,
	moveItem,
	getItemCount,
	searchItems,
	updateFileContent,
	getTrashItems,
	moveToTrash,
	restoreFromTrash,
	emptyTrash,
} from './fileSystem/operations';
export { formatFileSize, formatDate, getBreadcrumbs, resolveFolderPath } from './fileSystem/paths';
